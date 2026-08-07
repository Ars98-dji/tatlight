from django.contrib import admin
from .models import NewsletterSubscriber


@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(admin.ModelAdmin):
    list_display = ['email', 'is_active', 'created_at']
    list_filter = ['is_active', 'created_at']
    search_fields = ['email']
    readonly_fields = ['created_at']
    actions = ['mark_inactive']

    @admin.action(description='Désactiver les abonnés sélectionnés')
    def mark_inactive(self, request, queryset):
        queryset.update(is_active=False)
