import csv

from django.http import HttpResponse
from rest_framework import status, permissions, generics, filters
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import NewsletterSubscriber
from .serializers import NewsletterSubscribeSerializer, NewsletterSubscriberSerializer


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


class AdminNewsletterListView(generics.ListAPIView):
    """Liste de tous les abonnés (réservé admin)."""
    queryset = NewsletterSubscriber.objects.all()
    serializer_class = NewsletterSubscriberSerializer
    permission_classes = [permissions.IsAdminUser]
    filter_backends = [filters.SearchFilter]
    search_fields = ['email']


class AdminNewsletterDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Activation / désactivation ou suppression d'un abonné."""
    queryset = NewsletterSubscriber.objects.all()
    serializer_class = NewsletterSubscriberSerializer
    permission_classes = [permissions.IsAdminUser]


@api_view(['GET'])
@permission_classes([permissions.IsAdminUser])
def admin_newsletter_export(request):
    """Export CSV de tous les abonnés (encodé UTF-8 pour Excel)."""
    response = HttpResponse(content_type='text/csv; charset=utf-8')
    response['Content-Disposition'] = 'attachment; filename="abonnes-newsletter.csv"'
    response.write('\ufeff')
    writer = csv.writer(response)
    writer.writerow(['email', 'actif', 'inscrit_le'])
    for subscriber in NewsletterSubscriber.objects.all():
        writer.writerow([
            subscriber.email,
            'Oui' if subscriber.is_active else 'Non',
            subscriber.created_at.strftime('%Y-%m-%d %H:%M'),
        ])
    return response
