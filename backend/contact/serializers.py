from rest_framework import serializers
from .models import ContactMessage


class ContactMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactMessage
        fields = [
            'id', 'first_name', 'last_name', 'contact',
            'subject', 'message', 'is_read', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']
