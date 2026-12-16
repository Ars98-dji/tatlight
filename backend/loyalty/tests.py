from django.urls import reverse

from rest_framework.test import APITestCase
from rest_framework import status

from accounts.models import User
from .models import LoyaltyReward, LoyaltyTransaction, LoyaltyRedemption


class AdminLoyaltyTests(APITestCase):
    def setUp(self):
        self.admin = User.objects.create_user(
            email='admin@tatlight.com', password='StrongPass123!', is_staff=True, is_superuser=True
        )
        self.user = User.objects.create_user(
            email='client@tatlight.com', password='StrongPass123!', is_verified=True
        )
        self.reward = LoyaltyReward.objects.create(
            name='Goodie Tatlight', description='Un goodie.', points_required=100, stock=5
        )
        LoyaltyTransaction.objects.create(
            user=self.user, points=50, transaction_type='earned',
            description='Points test', reference='REF'
        )
        LoyaltyRedemption.objects.create(user=self.user, reward=self.reward, points_spent=100)

    def test_rewards_list_requires_staff(self):
        self.client.force_authenticate(user=self.user)
        url = reverse('loyalty:admin-reward-list')
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_reward_create(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('loyalty:admin-reward-list')
        response = self.client.post(url, {
            'name': 'Réduction 10%', 'points_required': 500, 'stock': 10
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(LoyaltyReward.objects.filter(name='Réduction 10%').exists())

    def test_reward_update_and_delete(self):
        self.client.force_authenticate(user=self.admin)
        url = reverse('loyalty:admin-reward-detail', args=[self.reward.pk])
        response = self.client.patch(url, {'points_required': 150}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.reward.refresh_from_db()
        self.assertEqual(self.reward.points_required, 150)

        response = self.client.delete(url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(LoyaltyReward.objects.filter(pk=self.reward.pk).exists())

    def test_transactions_and_redemptions_list(self):
        self.client.force_authenticate(user=self.admin)
        transactions_url = reverse('loyalty:admin-transaction-list')
        response = self.client.get(transactions_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['results'][0]['user_email'], self.user.email)

        redemptions_url = reverse('loyalty:admin-redemption-list')
        response = self.client.get(redemptions_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['results'][0]['reward_name'], self.reward.name)


class TransactionLanguageTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='lang@tatlight.com', password='StrongPass123!', is_verified=True
        )
        LoyaltyTransaction.objects.create(
            user=self.user, points=80, transaction_type='earned',
            description='Points pour la commande TAT-1', reference='TAT-1'
        )
        self.client.force_authenticate(user=self.user)

    def descriptions(self, locale):
        response = self.client.get(reverse('loyalty:loyalty-summary'), HTTP_X_LOCALE=locale)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return [t['description'] for t in response.data['recent_transactions']]

    def test_english_reader_gets_translated_description(self):
        self.assertEqual(self.descriptions('en'), ['Points for order TAT-1'])

    def test_french_reader_gets_stored_description(self):
        self.assertEqual(self.descriptions('fr'), ['Points pour la commande TAT-1'])
