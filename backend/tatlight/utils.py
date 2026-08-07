# tatlight/utils.py
"""Utilitaires partagés (sécurité des uploads, ...)."""
import io
import uuid

from django.core.files.base import ContentFile
from PIL import Image


def process_image_upload(f):
    """Valide le contenu réel d'une image et la ré-encode avec un nom sûr.

    Empêche l'upload de fichiers piégés (HTML/JS déguisés en image) : seule
    une vraie image JPEG/PNG/WEBP passe, ré-encodée par Pillow. Le ré-encodage
    supprime les données parasites embarquées dans le fichier d'origine.
    """
    allowed_formats = {
        'JPEG': 'jpg',
        'PNG': 'png',
        'WEBP': 'webp',
    }
    try:
        image = Image.open(f)
        image.verify()
    except Exception:
        return None
    f.seek(0)
    try:
        image = Image.open(f)
        fmt = image.format
        if fmt not in allowed_formats:
            return None
        if fmt == 'JPEG' and image.mode not in ('RGB', 'L'):
            image = image.convert('RGB')
        buffer = io.BytesIO()
        image.save(buffer, format=fmt)
        return ContentFile(
            buffer.getvalue(),
            name=f'img_{uuid.uuid4().hex}.{allowed_formats[fmt]}',
        )
    except Exception:
        return None
