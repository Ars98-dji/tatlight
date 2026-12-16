from django.http import HttpResponse
from django.template import loader
from django.utils import timezone
from django.conf import settings

from products.models import Category, Product


def sitemap(request):
    """Sitemap XML : pages statiques + catégories + produits publiés."""
    today = timezone.now().date().isoformat()
    domain = settings.FRONTEND_URL.rstrip('/')

    static_urls = [
        ('', 'daily', '1.0'),
        ('/a-propos', 'monthly', '0.7'),
        ('/confidentialite', 'monthly', '0.3'),
        ('/conditions', 'monthly', '0.3'),
        ('/securite', 'monthly', '0.3'),
    ]

    categories = Category.objects.filter(is_active=True)
    products = Product.objects.filter(is_active=True)

    template = loader.get_template('sitemap.xml')
    xml = template.render({
        'domain': domain,
        'today': today,
        'static_urls': static_urls,
        'categories': categories,
        'products': products,
    })
    return HttpResponse(xml, content_type='application/xml')


def spa(request, *args, **kwargs):
    """Serves the React app's index.html for every non-API URL (client-side routing)."""
    from django.http import HttpResponse, HttpResponseNotFound

    index = settings.FRONTEND_DIST / 'index.html'
    if not index.is_file():
        return HttpResponseNotFound('Front end not built. Run: cd frontend && npm run build')
    response = HttpResponse(index.read_text(encoding='utf-8'))
    response['Cache-Control'] = 'no-cache'
    return response
