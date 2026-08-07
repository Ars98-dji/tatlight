from django.contrib.auth.tokens import default_token_generator
from django.urls import reverse
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from rest_framework.test import APITestCase
from rest_framework import status

from .models import User


class RegisterTests(APITestCase):
    def test_register_success(self):
        data = {
            'email': 'new@tatlight.com',
            'password': 'StrongPass123!',
            'password_confirm': 'StrongPass123!',
            'first_name': 'Test',
            'last_name': 'User',
        }
        response = self.client.post(reverse('accounts:register'), data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        user = User.objects.get(email='new@tatlight.com')
        self.assertFalse(user.is_verified)
        self.assertTrue(user.check_password('StrongPass123!'))

    def test_register_duplicate_email_rejected(self):
        User.objects.create_user(email='dup@tatlight.com', password='StrongPass123!')
        data = {
            'email': 'dup@tatlight.com',
            'password': 'StrongPass123!',
            'password_confirm': 'StrongPass123!',
        }
        response = self.client.post(reverse('accounts:register'), data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_password_mismatch_rejected(self):
        data = {
            'email': 'mismatch@tatlight.com',
            'password': 'StrongPass123!',
            'password_confirm': 'DifferentPass123!',
        }
        response = self.client.post(reverse('accounts:register'), data, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class LoginTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='login@tatlight.com', password='StrongPass123!'
        )

    def test_login_unverified_forbidden(self):
        response = self.client.post(
            reverse('accounts:login'),
            {'email': 'login@tatlight.com', 'password': 'StrongPass123!'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_login_wrong_password(self):
        self.user.is_verified = True
        self.user.save(update_fields=['is_verified'])
        response = self.client.post(
            reverse('accounts:login'),
            {'email': 'login@tatlight.com', 'password': 'WrongPass123!'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_verified_returns_tokens(self):
        self.user.is_verified = True
        self.user.save(update_fields=['is_verified'])
        response = self.client.post(
            reverse('accounts:login'),
            {'email': 'login@tatlight.com', 'password': 'StrongPass123!'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('access', response.data['tokens'])
        self.assertIn('refresh', response.data['tokens'])


class VerifyEmailTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email='verify@tatlight.com', password='StrongPass123!'
        )

    def _verification_url(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        token = default_token_generator.make_token(self.user)
        return reverse('accounts:verify-email', args=[uid, token])

    def test_verify_email_success(self):
        response = self.client.get(self._verification_url())
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.is_verified)
        self.assertIn('tokens', response.data)
        self.assertIn('access', response.data['tokens'])
        self.assertIn('refresh', response.data['tokens'])
        self.assertIn('user', response.data)

    def test_verify_email_already_verified_returns_tokens(self):
        self.user.is_verified = True
        self.user.save(update_fields=['is_verified'])
        response = self.client.get(self._verification_url())
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('tokens', response.data)
        self.assertIn('access', response.data['tokens'])

    def test_verify_email_invalid_token(self):
        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        url = reverse('accounts:verify-email', args=[uid, 'invalid-token'])
        response = self.client.get(url)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.user.refresh_from_db()
        self.assertFalse(self.user.is_verified)


class ProfileTests(APITestCase):
    def test_profile_requires_auth(self):
        response = self.client.get(reverse('accounts:user-profile'))
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profile_authenticated(self):
        user = User.objects.create_user(
            email='profile@tatlight.com', password='StrongPass123!',
            is_verified=True,
        )
        self.client.force_authenticate(user=user)
        response = self.client.get(reverse('accounts:user-profile'))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['email'], 'profile@tatlight.com')
