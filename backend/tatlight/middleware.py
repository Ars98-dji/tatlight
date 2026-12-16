from django.conf import settings
from django.utils import translation


class ApiLocaleMiddleware:
    """Activates the language chosen in the front end.

    The React app sends X-Locale on every API call; browsers' Accept-Language is
    used as a fallback. API messages and localized product fields follow it.
    """

    SUPPORTED = {code for code, _ in settings.LANGUAGES}

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        lang = (request.headers.get('X-Locale') or '').lower()[:2]
        if lang not in self.SUPPORTED:
            lang = translation.get_language_from_request(request)[:2]
        if lang not in self.SUPPORTED:
            lang = settings.LANGUAGE_CODE
        translation.activate(lang)
        request.LANGUAGE_CODE = lang
        response = self.get_response(request)
        response.headers.setdefault('Content-Language', lang)
        translation.deactivate()
        return response
