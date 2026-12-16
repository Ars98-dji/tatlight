"""Pick the English version of catalogue text when the visitor reads in English.

Back-office endpoints (/admin/ in the path) always get the source French fields,
so editing forms never save an English text into a French field.
"""
from django.utils.translation import get_language


def wants_english(context) -> bool:
    request = context.get('request') if context else None
    if request is not None and '/admin/' in request.path:
        return False
    return (get_language() or 'fr').startswith('en')


def localize(data: dict, obj, fields, context) -> dict:
    if wants_english(context):
        for field in fields:
            value = getattr(obj, f'{field}_en', None)
            if value:
                data[field] = value
    return data
