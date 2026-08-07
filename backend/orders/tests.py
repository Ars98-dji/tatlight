from datetime import timedelta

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
