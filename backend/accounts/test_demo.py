from django.conf import settings
from django.test import override_settings
from django.core import mail
from rest_framework.test import APITestCase

from accounts.models import User
from orders.models import Order
from products.models import Product


@override_settings(DEMO_ENABLED=True)  # off by default: the live site has no public accounts
class DemoAccountTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        from products.demo.seed import seed_catalogue, seed_people_and_activity
        seed_catalogue()
        seed_people_and_activity()

    def login(self, email):
        res = self.client.post('/api/auth/login/', {'email': email, 'password': settings.DEMO_PASSWORD}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.json()['tokens']['access']}")

    def test_seed_builds_a_full_catalogue_with_purchases(self):
        self.assertEqual(Product.objects.filter(is_active=True).count(), 12)
        client = User.objects.get(email=settings.DEMO_CLIENT_EMAIL)
        self.assertEqual(Order.objects.filter(user=client, status='completed').count(), 3)
        self.assertGreater(client.loyalty_points, 0)

    def test_demo_client_can_download_purchases_but_not_change_credentials(self):
        self.login(settings.DEMO_CLIENT_EMAIL)
        product = Product.objects.get(slug='kit-notion-entreprise')

        res = self.client.get(f'/api/orders/purchases/{product.id}/download/')
        self.assertEqual(res.status_code, 200)
        self.assertTrue(b''.join(res.streaming_content).startswith(b'%PDF'))

        res = self.client.post('/api/auth/password/change/', {'old_password': 'demo2026', 'new_password': 'x'}, format='json')
        self.assertEqual(res.status_code, 403)

    def test_demo_admin_reads_but_cannot_write(self):
        self.login(settings.DEMO_ADMIN_EMAIL)
        self.assertEqual(self.client.get('/api/orders/admin/orders/').status_code, 200)

        product = Product.objects.get(slug='factures-devis')
        res = self.client.delete(f'/api/products/admin/products/{product.slug}/', HTTP_X_LOCALE='en')
        self.assertEqual(res.status_code, 403)
        self.assertTrue(Product.objects.filter(pk=product.pk).exists())

    def test_demo_addresses_never_receive_email(self):
        self.client.post('/api/auth/password/reset/', {'email': settings.DEMO_CLIENT_EMAIL}, format='json')
        self.assertEqual(len(mail.outbox), 0)
