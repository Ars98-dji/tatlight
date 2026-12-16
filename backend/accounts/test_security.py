from unittest import mock

from django.conf import settings
from django.core import mail
from django.core.cache import cache
from django.core.mail import EmailMultiAlternatives
from django.test import TestCase, override_settings
from rest_framework.test import APITestCase

from accounts.models import User


class LoginSecurityTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(email='client@example.com', password='Bon-mot-de-passe-1', first_name='A', last_name='B')
        self.user.is_verified = True
        self.user.save()

    def login(self, password):
        return self.client.post('/api/auth/login/', {'email': 'Client@Example.com', 'password': password}, format='json')

    def test_account_locks_after_repeated_failures(self):
        for i in range(settings.LOGIN_MAX_ATTEMPTS):
            self.assertEqual(self.login(f'faux-{i}').status_code, 401)
        # Even the right password is refused while locked.
        res = self.login('Bon-mot-de-passe-1')
        self.assertEqual(res.status_code, 429)
        self.assertNotIn('tokens', res.json())

    def test_success_clears_the_failure_count(self):
        for i in range(settings.LOGIN_MAX_ATTEMPTS - 1):
            self.login(f'faux-{i}')
        self.assertEqual(self.login('Bon-mot-de-passe-1').status_code, 200)
        self.assertEqual(self.login('faux').status_code, 401)

    def test_no_public_demo_account_by_default(self):
        self.assertFalse(settings.DEMO_ENABLED)
        res = self.client.post('/api/auth/login/', {'email': settings.DEMO_ADMIN_EMAIL, 'password': 'demo2026'}, format='json')
        self.assertEqual(res.status_code, 401)

    def test_unverified_account_cannot_log_in(self):
        self.user.is_verified = False
        self.user.save()
        self.assertEqual(self.login('Bon-mot-de-passe-1').status_code, 403)


class AdminSiteTests(TestCase):
    def test_django_admin_requires_staff(self):
        res = self.client.get('/' + settings.ADMIN_URL)
        self.assertEqual(res.status_code, 302)
        self.assertIn('login', res['Location'])

        User.objects.create_user(email='c@example.com', password='Bon-mot-de-passe-1', first_name='C', last_name='D')
        self.client.login(email='c@example.com', password='Bon-mot-de-passe-1')
        self.assertEqual(self.client.get('/' + settings.ADMIN_URL).status_code, 302)

    def test_admin_api_rejects_customers(self):
        User.objects.create_user(email='c@example.com', password='Bon-mot-de-passe-1', first_name='C', last_name='D', is_verified=True)
        res = self.client.post('/api/auth/login/', {'email': 'c@example.com', 'password': 'Bon-mot-de-passe-1'}, content_type='application/json')
        token = res.json()['tokens']['access']
        self.assertEqual(self.client.get('/api/auth/admin/users/', HTTP_AUTHORIZATION=f'Bearer {token}').status_code, 403)


@override_settings(EMAIL_BACKEND='tatlight.mail.BrevoEmailBackend', BREVO_API_KEY='xkeysib-test', DEFAULT_FROM_EMAIL='TatLight <shop@example.com>')
class BrevoBackendTests(TestCase):
    def test_sends_html_and_text_through_the_api(self):
        with mock.patch('tatlight.mail.requests.post') as post:
            post.return_value.raise_for_status.return_value = None
            msg = EmailMultiAlternatives('Sujet', 'Texte', to=['Jean <jean@example.com>'])
            msg.attach_alternative('<p>HTML</p>', 'text/html')
            self.assertEqual(msg.send(), 1)
        payload = post.call_args.kwargs['json']
        self.assertEqual(post.call_args.kwargs['headers']['api-key'], 'xkeysib-test')
        self.assertEqual(payload['sender'], {'email': 'shop@example.com', 'name': 'TatLight'})
        self.assertEqual(payload['to'], [{'email': 'jean@example.com', 'name': 'Jean'}])
        self.assertEqual((payload['textContent'], payload['htmlContent']), ('Texte', '<p>HTML</p>'))

    def test_api_error_is_raised_unless_silent(self):
        import requests
        with mock.patch('tatlight.mail.requests.post') as post:
            post.return_value.raise_for_status.side_effect = requests.HTTPError('401')
            with self.assertRaises(requests.HTTPError):
                mail.send_mail('S', 'T', None, ['a@example.com'])
            self.assertEqual(mail.send_mail('S', 'T', None, ['a@example.com'], fail_silently=True), 0)
