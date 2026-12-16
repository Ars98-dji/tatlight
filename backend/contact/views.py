from rest_framework import status, permissions, generics, filters
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import ContactMessage
from .serializers import ContactMessageSerializer


class ContactCreateView(APIView):
    """Envoi d'un message depuis le formulaire de contact public."""
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'contact'
    serializer_class = ContactMessageSerializer

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        message = serializer.save()
        return Response(
            ContactMessageSerializer(message).data,
            status=status.HTTP_201_CREATED,
        )


class AdminContactListView(generics.ListAPIView):
    """Liste des messages reçus (réservé admin)."""
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    permission_classes = [permissions.IsAdminUser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['first_name', 'last_name', 'contact', 'subject', 'message']
    ordering = ['-created_at']


class AdminContactDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Marquer lu/non lu ou supprimer un message."""
    queryset = ContactMessage.objects.all()
    serializer_class = ContactMessageSerializer
    permission_classes = [permissions.IsAdminUser]
    lookup_field = 'pk'
