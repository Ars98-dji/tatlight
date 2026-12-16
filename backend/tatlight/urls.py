# URLs.py 
import re

from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.http import JsonResponse

from .views import sitemap, spa
from products.views import HomeDataView
from django.utils import timezone
from rest_framework import permissions
from drf_yasg.views import get_schema_view
from drf_yasg import openapi

from .views import sitemap

# Configuration de la documentation API (Swagger)
# Réservée aux staff en production pour ne pas exposer la surface API
_swagger_permissions = (
    permissions.AllowAny,
) if settings.DEBUG else (
    permissions.IsAdminUser,
)

schema_view = get_schema_view(
    openapi.Info(
        title="Tatlight API",
        default_version='v1',
        description="API pour la plateforme Tatlight - Contenus digitaux premium",
        terms_of_service="https://www.tatlight.com/terms/",
        contact=openapi.Contact(email="contact@tatlight.com"),
        license=openapi.License(name="BSD License"),
    ),
    public=True,
    permission_classes=_swagger_permissions,
)

urlpatterns = [
    # Admin
    path(settings.ADMIN_URL, admin.site.urls),
    
    # API Documentation
    path('api/docs/', schema_view.with_ui('swagger', cache_timeout=0), name='schema-swagger-ui'),
    path('api/redoc/', schema_view.with_ui('redoc', cache_timeout=0), name='schema-redoc'),
    
    
    # Health Check
    path('api/health/', lambda r: JsonResponse({        'status': 'ok',
        'version': '1.0.0',
        'environment': 'development' if settings.DEBUG else 'production',
        'timestamp': timezone.now().isoformat(),
    }), name='health-check'),
    
    # API Endpoints
    path('api/home/', HomeDataView.as_view(), name='home-data'),
    path('api/auth/', include('accounts.urls', namespace='accounts')),
    path('api/products/', include('products.urls', namespace='products')),
    path('api/orders/', include('orders.urls', namespace='orders')),
    path('api/loyalty/', include('loyalty.urls', namespace='loyalty')),
    path('api/newsletter/', include('newsletter.urls', namespace='newsletter')),
    path('api/contact/', include('contact.urls', namespace='contact')),

    # Sitemap (robots.txt y pointe)
    path('sitemap.xml', sitemap, name='sitemap'),
]

# Servir les fichiers média en développement
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)

# React app: every other URL is handled by the client-side router.
urlpatterns += [
    re_path(r'^(?!api/|' + re.escape(settings.ADMIN_URL) + r'|media/|static/|sitemap\.xml).*$', spa, name='spa'),
]

# Configuration du site admin
admin.site.site_header = "Administration Tatlight"
admin.site.site_title = "Tatlight Admin"
admin.site.index_title = "Tableau de bord"