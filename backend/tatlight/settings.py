#tatlight/settings.py
"""
Django settings for Tatlight project.
"""

from pathlib import Path
from datetime import timedelta
import os
from decouple import config
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = config('SECRET_KEY', default='django-insecure-dev-key-change-in-production')
DEBUG = config('DEBUG', default=True, cast=bool)
ALLOWED_HOSTS = config('ALLOWED_HOSTS', default='localhost,127.0.0.1').split(',')
CSRF_TRUSTED_ORIGINS = config(
    'CSRF_TRUSTED_ORIGINS',
    default='http://localhost:5173,http://127.0.0.1:5173',
).split(',')

# En production, refuser de démarrer avec la clé par défaut
if not DEBUG and SECRET_KEY == 'django-insecure-dev-key-change-in-production':
    raise ImproperlyConfigured(
        'SECRET_KEY doit être définie dans .env en production. '
        'Générez-la avec : python -c "from django.core.management.utils '
        'import get_random_secret_key; print(get_random_secret_key())"'
    )

# Application definition
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
    # Third party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',
    'phonenumber_field',
    
    # Local apps
    'accounts',
    'products',
    'orders',
    'loyalty',
    'newsletter',
    'contact',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'tatlight.middleware.ApiLocaleMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'tatlight.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [os.path.join(BASE_DIR, 'tatlight', 'templates')],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'tatlight.wsgi.application'

# Database
# SQLite par défaut (suffit pour la démo, y compris sur PythonAnywhere).
# Sinon DATABASE_URL=mysql://user:mdp@hote/base ou postgres://...
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / 'db.sqlite3',
    }
}

if config('DATABASE_URL', default=''):
    import dj_database_url
    DATABASES['default'] = dj_database_url.parse(config('DATABASE_URL'), conn_max_age=280)
    if DATABASES['default']['ENGINE'].endswith('mysql'):
        DATABASES['default'].setdefault('OPTIONS', {})['charset'] = 'utf8mb4'

# Password validation
AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# Internationalization
LANGUAGE_CODE = 'fr'
LANGUAGES = [('fr', 'Français'), ('en', 'English')]
TIME_ZONE = 'Africa/Porto-Novo'
LOCALE_PATHS = [BASE_DIR / 'locale']
USE_I18N = True
USE_TZ = True

# Static files (CSS, JavaScript, Images)
STATIC_URL = 'static/'
STATIC_ROOT = os.path.join(BASE_DIR, 'staticfiles')

# Whitenoise : sert les fichiers statiques compressés en production
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {
        'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage',
    },
}

# Built React app (frontend/dist). When present, Django serves it on the same
# domain as the API: one deployment, no CORS, works on PythonAnywhere's free plan.
FRONTEND_DIST = Path(config('FRONTEND_DIST', default=str(BASE_DIR.parent / 'frontend' / 'dist')))
if FRONTEND_DIST.is_dir():
    WHITENOISE_ROOT = FRONTEND_DIST  # /assets/*, /images/*, robots.txt, favicon…

# Media files
MEDIA_URL = '/media/'
MEDIA_ROOT = os.path.join(BASE_DIR, 'media')

# Paid product files: never served publicly, only streamed to buyers.
PRIVATE_MEDIA_ROOT = config('PRIVATE_MEDIA_ROOT', default=os.path.join(BASE_DIR, 'private_media'))

# Default primary key field type
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# REST Framework
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'accounts.authentication.VerifiedJWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.IsAuthenticated',
    ),
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 12,
    'DATETIME_FORMAT': '%Y-%m-%d %H:%M:%S',
    'DEFAULT_THROTTLE_CLASSES': (
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ),
    'DEFAULT_THROTTLE_RATES': {
        'anon': '100/hour',
        'user': '1000/day',
        'auth': '10/min',
        'register': '5/hour',
        'resend': '5/hour',
        'newsletter': '5/hour',
        'contact': '10/hour',
        'coupon': '30/hour',
        'payment': '10/min',
    },
}

# JWT Settings
SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=config('JWT_ACCESS_TOKEN_LIFETIME', default=60, cast=int)),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=config('JWT_REFRESH_TOKEN_LIFETIME', default=1, cast=int)),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'ALGORITHM': 'HS256',
    'SIGNING_KEY': SECRET_KEY,
    'AUTH_HEADER_TYPES': ('Bearer',),
    'AUTH_HEADER_NAME': 'HTTP_AUTHORIZATION',
    'USER_ID_FIELD': 'id',
    'USER_ID_CLAIM': 'user_id',
    'AUTH_TOKEN_CLASSES': ('rest_framework_simplejwt.tokens.AccessToken',),
    'TOKEN_TYPE_CLAIM': 'token_type',
}

# CORS Settings
CORS_ALLOWED_ORIGINS = config(
    'CORS_ALLOWED_ORIGINS',
    default='http://localhost:5173,http://127.0.0.1:5173',
).split(',')
CORS_ALLOW_CREDENTIALS = True

# FedaPay Settings (paiement mobile money + carte)
FEDAPAY_API_KEY = config('FEDAPAY_API_KEY', default='')
FEDAPAY_ENVIRONMENT = config('FEDAPAY_ENVIRONMENT', default='sandbox')
FEDAPAY_WEBHOOK_SECRET = config('FEDAPAY_WEBHOOK_SECRET', default='')

# Notification admin à chaque commande payée (séparés par des virgules)
ADMIN_NOTIFICATION_EMAILS = config(
    'ADMIN_NOTIFICATION_EMAILS',
    default='contact@tatlight.com',
).split(',')

# Email Settings
EMAIL_BACKEND = config('EMAIL_BACKEND', default='django.core.mail.backends.console.EmailBackend')
EMAIL_HOST = config('EMAIL_HOST', default='smtp.gmail.com')
EMAIL_PORT = config('EMAIL_PORT', default=587, cast=int)
EMAIL_USE_TLS = config('EMAIL_USE_TLS', default=True, cast=bool)
EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')
EMAIL_TIMEOUT = config('EMAIL_TIMEOUT', default=30, cast=int)
DEFAULT_FROM_EMAIL = config('DEFAULT_FROM_EMAIL', default='noreply@tatlight.com')

# Frontend URL
FRONTEND_URL = config('FRONTEND_URL', default='http://localhost:5173')

# Transactional e-mail through Brevo's HTTP API (free hosts often block SMTP).
# EMAIL_BACKEND=tatlight.mail.BrevoEmailBackend and BREVO_API_KEY=xkeysib-...
BREVO_API_KEY = config('BREVO_API_KEY', default='')

# Django admin lives at a private address in production (e.g. ADMIN_URL=gestion-7f3k/).
ADMIN_URL = config('ADMIN_URL', default='admin/')

# Failed logins allowed per e-mail before a temporary lock.
LOGIN_MAX_ATTEMPTS = 5
LOGIN_LOCK_SECONDS = 15 * 60

# File cache: shared by every web worker, so login locks and API throttles hold
# across processes (the default in-memory cache is per process).
CACHES = {
    'default': {
        'BACKEND': 'django.core.cache.backends.filebased.FileBasedCache',
        'LOCATION': config('CACHE_DIR', default=str(BASE_DIR / '.cache')),
    }
}

# === Sécurité de production ===
# Ces options ne s'activent que lorsque DEBUG=False (voir .env).
if not DEBUG:
    # Derrière un reverse proxy (nginx) qui termine le SSL
    SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
    SECURE_SSL_REDIRECT = config('SECURE_SSL_REDIRECT', default=True, cast=bool)
    SESSION_COOKIE_SECURE = config('SESSION_COOKIE_SECURE', default=True, cast=bool)
    CSRF_COOKIE_SECURE = config('CSRF_COOKIE_SECURE', default=True, cast=bool)
    SECURE_HSTS_SECONDS = config('SECURE_HSTS_SECONDS', default=31536000, cast=int)
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True
    SECURE_HSTS_PRELOAD = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    SECURE_REFERRER_POLICY = 'same-origin'
    X_FRAME_OPTIONS = 'DENY'
# Tests write uploads to a throwaway folder instead of the real media folders.
import sys as _sys
if 'test' in _sys.argv:
    import tempfile as _tempfile
    MEDIA_ROOT = _tempfile.mkdtemp(prefix='tatlight-media-')
    PRIVATE_MEDIA_ROOT = _tempfile.mkdtemp(prefix='tatlight-private-')
    PASSWORD_HASHERS = ['django.contrib.auth.hashers.MD5PasswordHasher']  # speed only
    CACHES = {'default': {'BACKEND': 'django.core.cache.backends.locmem.LocMemCache'}}

# Public demo accounts (shown on the login page). They are read-only where it
# matters (no password/e-mail change, back office cannot write) and their data
# is restored at most once a day, the first time someone logs in with them.
DEMO_ENABLED = config('DEMO_ENABLED', default=False, cast=bool)
DEMO_CLIENT_EMAIL = 'client@demo.tatlight.app'
DEMO_ADMIN_EMAIL = 'admin@demo.tatlight.app'
DEMO_PASSWORD = 'demo2026'
