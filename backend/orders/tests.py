from datetime import timedelta
from unittest.mock import patch

from django.core.files.uploadedfile import SimpleUploadedFile
from django.urls import reverse
from django.utils import timezone

from rest_framework.test import APITestCase
from rest_framework import status

from accounts.models import User
from products.models import Category, Product
from .models import Order, OrderItem, Coupon
from .views import complete_order


class CompleteOrderTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='buyer@tatlight.com', password='StrongPass123!', is_verified=True
        )
        self.category = Category.objects.create(name='Ebooks', slug='ebooks')
        self.product = Product.objects.create(
            category=self.category,
            type='ebook',
            title='Guide Tatlight',
            slug='guide-tatlight',
            description='Un super guide.',
            short_description='Guide',
            price='20.00',
        )
        self.coupon = Coupon.objects.create(
            code='TEST10',
            discount_type='percent',
            discount_percent=10,
            valid_from=timezone.now() - timedelta(days=1),
            valid_to=timezone.now() + timedelta(days=30),
        )

    def _make_pending_order(self):
        order = Order.objects.create(
            user=self.user,
            total_amount='20.00',
            coupon=self.coupon,
        )
        OrderItem.objects.create(
            order=order,
            product=self.product,
            product_title=self.product.title,
            product_price=self.product.price,
            quantity=1,
        )
        return order

    def test_complete_order_applies_effects_once(self):
        order = self._make_pending_order()
        self.assertEqual(order.status, 'pending')

        self.assertTrue(complete_order(order))
        self.assertFalse(complete_order(order))

        order.refresh_from_db()
        self.assertEqual(order.status, 'completed')
        self.product.refresh_from_db()
        self.assertEqual(self.product.sales_count, 1)
        self.coupon.refresh_from_db()
        self.assertEqual(self.coupon.used_count, 1)
        self.user.refresh_from_db()
        self.assertEqual(self.user.loyalty_points, 200)

    def test_complete_order_idempotent_on_paid_order(self):
        order = self._make_pending_order()
        complete_order(order)
        order.refresh_from_db()
        sales_before = Product.objects.get(pk=self.product.pk).sales_count
        coupon_uses_before = Coupon.objects.get(pk=self.coupon.pk).used_count

        result = complete_order(order)
        self.assertFalse(result)
        self.product.refresh_from_db()
        self.coupon.refresh_from_db()
        self.assertEqual(self.product.sales_count, sales_before)
        self.assertEqual(self.coupon.used_count, coupon_uses_before)


class ProductDownloadTests(APITestCase):
    def setUp(self):
        self.buyer = User.objects.create_user(
            email='buyer@tatlight.com', password='StrongPass123!', is_verified=True
        )
        self.other = User.objects.create_user(
            email='other@tatlight.com', password='StrongPass123!', is_verified=True
        )
        self.category = Category.objects.create(name='Ebooks', slug='ebooks')
        self.file = SimpleUploadedFile(
            'ebook.pdf', b'%PDF-1.4 fake content', content_type='application/pdf'
        )
        self.product = Product.objects.create(
            category=self.category,
            type='ebook',
            title='Ebook Payant',
            slug='ebook-payant',
            description='Contenu protégé.',
            price='15.00',
            file=self.file,
            is_digital=True,
        )

        self.order = Order.objects.create(user=self.buyer, total_amount='15.00')
        OrderItem.objects.create(
            order=self.order,
            product=self.product,
            product_title=self.product.title,
            product_price=self.product.price,
        )
        complete_order(self.order)

    def test_download_requires_auth(self):
        url = reverse('orders:product-download', args=[self.product.pk])
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_download_forbidden_for_non_buyer(self):
        self.client.force_authenticate(user=self.other)
        url = reverse('orders:product-download', args=[self.product.pk])
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_download_allowed_for_buyer(self):
        self.client.force_authenticate(user=self.buyer)
        url = reverse('orders:product-download', args=[self.product.pk])
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response['Content-Disposition'].split(';')[0], 'attachment')

    def test_library_title_follows_language(self):
        self.product.title_en = 'Paid Ebook'
        self.product.save(update_fields=['title_en'])
        self.client.force_authenticate(user=self.buyer)
        url = reverse('orders:user-purchases')
        titles = lambda locale: [p['product_title'] for p in self.client.get(url, HTTP_X_LOCALE=locale).data['purchases']]
        self.assertEqual(titles('en'), ['Paid Ebook'])
        self.assertEqual(titles('fr'), ['Ebook Payant'])


class AdminOrderManagementTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='admin@tatlight.com', password='StrongPass123!', is_staff=True, is_superuser=True
        )
        self.user = User.objects.create_user(
            email='client@tatlight.com', password='StrongPass123!', is_verified=True
        )
        self.category = Category.objects.create(name='Ebooks', slug='ebooks')
        self.product = Product.objects.create(
            category=self.category,
            type='ebook',
            title='Guide Admin',
            slug='guide-admin',
            description='Contenu.',
            price='20.00',
        )
        self.order = Order.objects.create(user=self.user, total_amount='20.00')
        OrderItem.objects.create(
            order=self.order,
            product=self.product,
            product_title=self.product.title,
            product_price=self.product.price,
            quantity=1,
        )

    def test_admin_can_retrieve_order_detail(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('orders:admin-order-detail', args=[self.order.pk])
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['order_number'], self.order.order_number)
        self.assertEqual(len(response.data['items']), 1)

    def test_admin_can_update_order_status_to_completed(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('orders:admin-order-detail', args=[self.order.pk])
        response = self.client.patch(url, {'status': 'completed'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.order.refresh_from_db()
        self.assertEqual(self.order.status, 'completed')
        self.product.refresh_from_db()
        self.assertEqual(self.product.sales_count, 1)

    def test_admin_update_requires_staff(self):
        self.client.force_authenticate(user=self.user)
        url = reverse('orders:admin-order-detail', args=[self.order.pk])
        response = self.client.patch(url, {'status': 'completed'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)


class FedaPayInitializeTests(APITestCase):
    """Régression : l'init FedaPay exige un email et refuse les modes inconnus."""

    def setUp(self):
        self.category = Category.objects.create(name='Ebooks', slug='ebooks')
        self.product = Product.objects.create(
            category=self.category,
            type='ebook',
            title='Guide FedaPay',
            slug='guide-fedapay',
            description='Contenu.',
            price='20.00',
        )
        self.user = User.objects.create_user(
            email='payer@tatlight.com', password='StrongPass123!', is_verified=True
        )
        self.url = reverse('orders:fedapay-initialize')

    def _payload(self, **overrides):
        payload = {
            'items': [{'product': str(self.product.pk), 'quantity': 1}],
            'payment_mode': 'mtn_open',
            'billing_email': 'guest@example.com',
        }
        payload.update(overrides)
        return payload

    def test_guest_without_email_rejected_without_creating_order(self):
        before = Order.objects.count()
        response = self.client.post(self.url, self._payload(billing_email=''), format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', response.data['error'].lower())
        self.assertEqual(Order.objects.count(), before)

    def test_authenticated_user_falls_back_to_profile_email(self):
        self.client.force_authenticate(user=self.user)
        with patch('orders.fedapay.create_transaction') as mock_create:
            mock_create.return_value = (201, {'id': 1, 'payment_url': 'https://pay.example/x'})
            response = self.client.post(self.url, self._payload(billing_email=''), format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        _, kwargs = mock_create.call_args
        self.assertEqual(kwargs['customer_email'], self.user.email)
        self.assertEqual(kwargs['mode'], 'mtn_open')

    def test_invalid_mode_rejected_without_creating_order(self):
        before = Order.objects.count()
        response = self.client.post(self.url, self._payload(payment_mode='hacker'), format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Order.objects.count(), before)

    def test_guest_with_email_initializes_payment(self):
        with patch('orders.fedapay.create_transaction') as mock_create:
            mock_create.return_value = (201, {'id': 42, 'payment_url': 'https://pay.example/42'})
            response = self.client.post(self.url, self._payload(), format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['transaction_id'], 42)
        order = Order.objects.get(order_number=response.data['order']['order_number'])
        self.assertEqual(order.billing_email, 'guest@example.com')
        self.assertEqual(order.payment_method, 'fedapay')
