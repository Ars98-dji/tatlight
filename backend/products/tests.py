from django.core.files.uploadedfile import SimpleUploadedFile
from django.conf import settings
from rest_framework.test import APITestCase

from accounts.models import User
from .models import Category, Product


class CatalogueI18nAndFileSafetyTests(APITestCase):
    def setUp(self):
        self.category = Category.objects.create(name='Ebooks', name_en='E-books', slug='ebooks')
        self.product = Product.objects.create(
            category=self.category, type='ebook', title='Guide du freelance', title_en='Freelance guide',
            slug='guide-freelance', description='Description française.', description_en='English description.',
            price='20.00', features=['Chapitre 1'], features_en=['Chapter 1'],
            file=SimpleUploadedFile('guide.pdf', b'%PDF-1.4 paid content', content_type='application/pdf'),
        )

    def test_english_visitors_get_english_text(self):
        en = self.client.get('/api/products/guide-freelance/', HTTP_X_LOCALE='en').json()
        fr = self.client.get('/api/products/guide-freelance/', HTTP_X_LOCALE='fr').json()

        self.assertEqual(en['title'], 'Freelance guide')
        self.assertEqual(en['features'], ['Chapter 1'])
        self.assertEqual(en['category']['name'], 'E-books')
        self.assertEqual(fr['title'], 'Guide du freelance')
        self.assertNotIn('title_en', en)

    def test_missing_translation_falls_back_to_french(self):
        Product.objects.filter(pk=self.product.pk).update(title_en='')
        data = self.client.get('/api/products/', HTTP_X_LOCALE='en').json()
        self.assertEqual(data['results'][0]['title'], 'Guide du freelance')
        self.assertEqual(data['results'][0]['category_name'], 'E-books')

    def test_paid_file_is_never_exposed(self):
        data = self.client.get('/api/products/guide-freelance/').json()

        self.assertNotIn('file', data)
        self.assertTrue(data['has_file'])
        # Stored outside the public media folder.
        self.assertTrue(self.product.file.path.startswith(str(settings.PRIVATE_MEDIA_ROOT)))
        self.assertEqual(self.client.get('/media/' + self.product.file.name).status_code, 404)

    def test_back_office_reads_french_sources(self):
        admin = User.objects.create_user(email='admin@tatlight.com', password='StrongPass123!', is_verified=True, is_staff=True)
        self.client.force_authenticate(admin)
        data = self.client.get('/api/products/admin/products/guide-freelance/', HTTP_X_LOCALE='en').json()

        self.assertEqual(data['title'], 'Guide du freelance')
        self.assertEqual(data['title_en'], 'Freelance guide')
