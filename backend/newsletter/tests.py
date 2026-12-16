from django.urls import reverse

from rest_framework.test import APITestCase
from rest_framework import status

from accounts.models import User
from .models import NewsletterSubscriber


class NewsletterSubscribeTests(APITestCase):
    def test_subscribe_creates_subscriber(self):
        url = reverse('newsletter:subscribe')
        response = self.client.post(url, {'email': 'News@Example.com'}, format='json')
        self.assertIn(response.status_code, [status.HTTP_201_CREATED, status.HTTP_200_OK])
        self.assertTrue(NewsletterSubscriber.objects.filter(email='news@example.com').exists())

    def test_subscribe_is_idempotent(self):
        url = reverse('newsletter:subscribe')
        self.client.post(url, {'email': 'a@example.com'}, format='json')
        response = self.client.post(url, {'email': 'a@example.com'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(NewsletterSubscriber.objects.filter(email='a@example.com').count(), 1)

    def test_subscribe_rejects_invalid_email(self):
        url = reverse('newsletter:subscribe')
        response = self.client.post(url, {'email': 'pas-un-email'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class AdminNewsletterTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='admin@tatlight.com', password='StrongPass123!', is_staff=True, is_superuser=True
        )
        self.user = User.objects.create_user(
            email='client@tatlight.com', password='StrongPass123!', is_verified=True
        )
        self.subscriber = NewsletterSubscriber.objects.create(email='abonne@example.com')
        NewsletterSubscriber.objects.create(email='autre@example.com', is_active=False)

    def test_list_requires_staff(self):
        self.client.force_authenticate(user=self.user)
        url = reverse('newsletter:admin-subscriber-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_list_subscribers(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('newsletter:admin-subscriber-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['count'], 2)

    def test_toggle_subscriber_active(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('newsletter:admin-subscriber-detail', args=[self.subscriber.pk])
        response = self.client.patch(url, {'is_active': False}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.subscriber.refresh_from_db()
        self.assertFalse(self.subscriber.is_active)

    def test_delete_subscriber(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('newsletter:admin-subscriber-detail', args=[self.subscriber.pk])
        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(NewsletterSubscriber.objects.filter(pk=self.subscriber.pk).exists())

    def test_export_csv(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('newsletter:admin-subscriber-export')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response['Content-Type'].split(';')[0], 'text/csv')
        self.assertIn('abonne@example.com', response.content.decode('utf-8'))
