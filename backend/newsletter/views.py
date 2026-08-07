from rest_framework import status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .serializers import NewsletterSubscribeSerializer


class NewsletterSubscribeView(APIView):
    """Inscription d'un email à la newsletter (idempotent, throttlé anti-spam)."""
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'newsletter'
    serializer_class = NewsletterSubscribeSerializer

    def post(self, request):
        serializer = self.serializer_class(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        _, created = serializer.create(serializer.validated_data)

        # On ne divulgue jamais si l'email existait déjà
        return Response(
            {'message': 'Inscription confirmée'},
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )
