"""Rules for the public demo accounts shown on the login page."""
import logging
import time
from pathlib import Path

from django.conf import settings
from django.utils.translation import gettext as _
from rest_framework.exceptions import PermissionDenied

log = logging.getLogger(__name__)

DEMO_DOMAIN = 'demo.tatlight.app'
RESET_EVERY = 24 * 3600

# Writes a visitor must not make with a shared account: they would break the
# demo for the next person (credentials, identity) or change the catalogue.
_CLIENT_BLOCKED = (
    '/api/auth/profile/update/', '/api/auth/profile/avatar/', '/api/auth/password/change/',
    '/api/auth/email/change/', '/api/auth/delete/',
)
_SAFE = ('GET', 'HEAD', 'OPTIONS')
_ADMIN_ALLOWED = ('/api/auth/logout/', '/api/auth/token/refresh/')


def is_demo_email(email: str) -> bool:
    return bool(email) and email.lower().endswith(DEMO_DOMAIN)


def is_demo(user) -> bool:
    return bool(getattr(settings, 'DEMO_ENABLED', False)) and is_demo_email(getattr(user, 'email', ''))


def guard(request, user):
    """Raises 403 when a demo account tries a write that would spoil the demo."""
    if not is_demo(user) or request.method in _SAFE:
        return
    path = request.path
    if user.is_staff:
        if path not in _ADMIN_ALLOWED:
            raise PermissionDenied(_('The demo back office is read-only.'))
    elif path in _CLIENT_BLOCKED or path.startswith('/api/auth/delete'):
        raise PermissionDenied(_('This action is disabled on the demo account.'))


def _marker() -> Path:
    return Path(settings.PRIVATE_MEDIA_ROOT) / '.demo-reset'


def reset_if_stale(force: bool = False) -> bool:
    """Restores the demo data at most once a day; no cron job needed."""
    marker = _marker()
    if not force and marker.exists() and time.time() - marker.stat().st_mtime < RESET_EVERY:
        return False
    from products.demo.seed import seed_all  # heavy import, only when resetting
    try:
        seed_all()
    except Exception:  # never block a login because of the demo data
        log.exception('Demo reset failed')
        return False
    marker.parent.mkdir(parents=True, exist_ok=True)
    marker.touch()
    return True
