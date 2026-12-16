"""E-mail backend for Brevo's HTTP API (https://developers.brevo.com/reference/sendtransacemail).

Free hosts such as PythonAnywhere restrict outgoing SMTP, while HTTPS calls to
Brevo are allowed, so mail goes out as a JSON request instead of over SMTP.
"""
import logging
from email.utils import parseaddr

import requests
from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend

log = logging.getLogger(__name__)
API_URL = 'https://api.brevo.com/v3/smtp/email'


def _person(address: str) -> dict:
    name, email = parseaddr(address)
    return {'email': email, 'name': name} if name else {'email': email}


class BrevoEmailBackend(BaseEmailBackend):
    def send_messages(self, email_messages):
        sent = 0
        for message in email_messages or []:
            html = next((content for content, mimetype in getattr(message, 'alternatives', []) if mimetype == 'text/html'), None)
            if message.content_subtype == 'html':
                html, text = message.body, None
            else:
                text = message.body
            payload = {
                'sender': _person(message.from_email or settings.DEFAULT_FROM_EMAIL),
                'to': [_person(a) for a in message.to],
                'subject': message.subject,
            }
            if message.cc:
                payload['cc'] = [_person(a) for a in message.cc]
            if message.bcc:
                payload['bcc'] = [_person(a) for a in message.bcc]
            if message.reply_to:
                payload['replyTo'] = _person(message.reply_to[0])
            if html:
                payload['htmlContent'] = html
            if text:
                payload['textContent'] = text
            try:
                response = requests.post(API_URL, json=payload, timeout=20, headers={
                    'api-key': settings.BREVO_API_KEY, 'accept': 'application/json',
                })
                response.raise_for_status()
                sent += 1
            except requests.RequestException as exc:
                body = getattr(getattr(exc, 'response', None), 'text', '')
                log.error('Brevo send failed: %s %s', exc, body[:300])
                if not self.fail_silently:
                    raise
        return sent
