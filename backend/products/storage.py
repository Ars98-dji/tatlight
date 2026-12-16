"""Storage for paid product files, kept outside MEDIA_ROOT.

Nothing serves this folder over HTTP: files are only streamed by the
protected download view (orders.views.DownloadView) to buyers.
"""
from django.conf import settings
from django.core.files.storage import FileSystemStorage


class PrivateStorage(FileSystemStorage):
    def __init__(self, **kwargs):
        kwargs.setdefault('location', settings.PRIVATE_MEDIA_ROOT)
        kwargs.setdefault('base_url', '/private/')  # never routed
        super().__init__(**kwargs)


def private_storage():
    """Callable, so migrations do not hard-code the server path."""
    return PrivateStorage()
