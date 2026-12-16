from django.urls import path
from . import views

app_name = 'contact'

urlpatterns = [
    path('', views.ContactCreateView.as_view(), name='contact-create'),
    path('admin/messages/', views.AdminContactListView.as_view(), name='admin-contact-list'),
    path('admin/messages/<int:pk>/', views.AdminContactDetailView.as_view(), name='admin-contact-detail'),
]
