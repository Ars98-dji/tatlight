from django.urls import path
from . import views

app_name = 'newsletter'

urlpatterns = [
    path('subscribe/', views.NewsletterSubscribeView.as_view(), name='subscribe'),
    path('admin/subscribers/', views.AdminNewsletterListView.as_view(), name='admin-subscriber-list'),
    path('admin/subscribers/export/', views.admin_newsletter_export, name='admin-subscriber-export'),
    path('admin/subscribers/<int:pk>/', views.AdminNewsletterDetailView.as_view(), name='admin-subscriber-detail'),
]
