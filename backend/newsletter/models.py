from django.db import models


class NewsletterSubscriber(models.Model):
    email = models.EmailField(
        unique=True, db_index=True, verbose_name='Email'
    )
    is_active = models.BooleanField(
        default=True, verbose_name='Actif'
    )
    created_at = models.DateTimeField(
        auto_now_add=True, verbose_name='Inscrit le'
    )

    class Meta:
        verbose_name = 'Abonné newsletter'
        verbose_name_plural = 'Abonnés newsletter'
        ordering = ['-created_at']

    def __str__(self):
        return self.email
