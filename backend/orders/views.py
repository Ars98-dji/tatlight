import hashlib
import hmac
import json
from decimal import Decimal

from django.conf import settings
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import status, generics, permissions, filters
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from django.views.decorators.csrf import csrf_exempt
from rest_framework.views import APIView

from .models import Order, OrderItem, Coupon
from .serializers import (
    OrderListSerializer, OrderDetailSerializer, CreateOrderSerializer,
    CouponSerializer, CouponValidateSerializer
)
from products.models import Product
from products.i18n import wants_english
from accounts.models import User
from loyalty.models import LoyaltyTransaction
from tatlight.emails import send_order_confirmation_email, send_admin_order_notification


def complete_order(order, force=False):
    """Marque une commande comme payée et applique les effets (une seule fois).

    Gère les statistiques de ventes, l'usage du coupon, l'email de
    confirmation, la notification admin et les points de fidélité. N'est
    appelé qu'au moment où le paiement est effectivement confirmé, jamais à
    la création de la commande.

    ``force`` permet d'appliquer les effets quand le statut a déjà été posé
    sur ``completed`` avant l'appel (cas de la validation manuelle par un
    admin via l'API).
    """
    if order.status == 'completed' and not force:
        return False

    order.status = 'completed'
    order.save(update_fields=['status'])

    for item in order.items.select_related('product'):
        product = item.product
        if product:
            product.sales_count += item.quantity
            product.save(update_fields=['sales_count'])

    if order.coupon:
        order.coupon.used_count += 1
        order.coupon.save(update_fields=['used_count'])

    send_order_confirmation_email(order)
    send_admin_order_notification(order)

    user = order.user
    if user:
        points = int(Decimal(order.total_amount) * 10)
        user.add_loyalty_points(points)
        LoyaltyTransaction.objects.create(
            user=user,
            points=points,
            transaction_type='earned',
            description=f'Points pour la commande {order.order_number}',
            reference=order.order_number,
        )
    return True


class OrderListView(generics.ListAPIView):
    serializer_class = OrderListSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related('items')


class OrderDetailView(generics.RetrieveAPIView):
    serializer_class = OrderDetailSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user)


@api_view(['GET'])
@permission_classes([permissions.IsAuthenticated])
def user_purchases(request):
    orders = Order.objects.filter(
        user=request.user, status='completed'
    ).prefetch_related('items__product')

    english = wants_english({'request': request})
    purchases = []
    for order in orders:
        for item in order.items.all():
            if item.product:
                purchases.append({
                    'order_number': order.order_number,
                    'product_id': str(item.product.id),
                    'product_slug': item.product.slug,
                    'product_title': (english and item.product.title_en) or item.product_title,
                    'product_image': request.build_absolute_uri(item.product.image.url) if item.product.image else None,
                    'price': float(item.product_price),
                    'purchased_at': order.created_at,
                    # Le fichier n'est jamais exposé directement : il passe par
                    # l'endpoint authentifié /purchases/<id>/download/
                    'is_downloadable': bool(item.product.file and item.product.is_digital),
                })

    return Response({'purchases': purchases})


class ProductDownloadView(APIView):
    """Téléchargement protégé des produits digitaux.

    Seul un utilisateur authentifié (email vérifié) ayant payé la commande
    correspondante peut télécharger le fichier.
    """

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, product_id):
        product = get_object_or_404(Product, id=product_id)

        if not product.is_digital or not product.file:
            return Response({
                'error': 'Aucun fichier disponible pour ce produit.'
            }, status=status.HTTP_404_NOT_FOUND)

        has_purchase = Order.objects.filter(
            user=request.user,
            status='completed',
            items__product=product,
        ).exists()

        if not has_purchase:
            return Response({
                'error': 'Vous devez acheter ce produit avant de le télécharger.'
            }, status=status.HTTP_403_FORBIDDEN)

        return FileResponse(
            product.file.open('rb'),
            as_attachment=True,
            filename=product.file.name.split('/')[-1],
        )


class CouponValidateView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'coupon'

    def post(self, request):
        serializer = CouponValidateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        code = serializer.validated_data['code'].upper()
        total = serializer.validated_data['total']

        try:
            coupon = Coupon.objects.get(code=code)
            if not coupon.is_valid:
                return Response({
                    'valid': False,
                    'error': 'Ce code promo n\'est plus valide.'
                }, status=status.HTTP_400_BAD_REQUEST)

            if total < coupon.min_purchase:
                return Response({
                    'valid': False,
                    'error': f'Montant minimum d\'achat: {coupon.min_purchase}€.'
                }, status=status.HTTP_400_BAD_REQUEST)

            if coupon.discount_type == 'percent':
                discount = total * coupon.discount_percent / 100
            else:
                discount = coupon.discount_amount

            return Response({
                'valid': True,
                'coupon': CouponSerializer(coupon).data,
                'discount': discount,
                'total_after_discount': total - discount,
            })

        except Coupon.DoesNotExist:
            return Response({
                'valid': False,
                'error': 'Code promo invalide.'
            }, status=status.HTTP_404_NOT_FOUND)


class CouponListView(generics.ListCreateAPIView):
    queryset = Coupon.objects.all()
    serializer_class = CouponSerializer
    permission_classes = [permissions.IsAdminUser]


class CouponDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Coupon.objects.all()
    serializer_class = CouponSerializer
    permission_classes = [permissions.IsAdminUser]
    lookup_field = 'pk'


class AdminOrderListView(generics.ListAPIView):
    queryset = Order.objects.all().prefetch_related('items')
    serializer_class = OrderListSerializer
    permission_classes = [permissions.IsAdminUser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['order_number', 'billing_email', 'billing_name']
    ordering = ['-created_at']


class AdminOrderDetailView(generics.RetrieveUpdateAPIView):
    """Détail et gestion d'une commande par un admin (statut, notes, facturation)."""
    serializer_class = OrderDetailSerializer
    permission_classes = [permissions.IsAdminUser]
    lookup_url_kwarg = 'pk'

    def get_queryset(self):
        return Order.objects.prefetch_related('items__product')

    def perform_update(self, serializer):
        previously_completed = self.get_object().status == 'completed'
        order = serializer.save()
        if order.status == 'completed' and not previously_completed:
            # Applique les effets (ventes, coupon, points, email) une seule
            # fois ; le statut étant déjà passé à 'completed' par le
            # serializer, on force l'exécution de complete_order.
            complete_order(order, force=True)


class FedaPayInitializeView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        from .fedapay import create_transaction

        serializer = CreateOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user if request.user.is_authenticated else None
        data = serializer.validated_data
        items_data = data['items']

        total = 0
        order_items = []
        for item_data in items_data:
            product = item_data['product']
            quantity = item_data.get('quantity', 1)
            subtotal = product.price * quantity
            total += subtotal
            order_items.append({
                'product': product,
                'product_title': product.title,
                'product_price': product.price,
                'quantity': quantity,
            })

        coupon = None
        discount_amount = 0
        coupon_code = data.get('coupon_code', '')
        if coupon_code:
            try:
                coupon = Coupon.objects.get(code=coupon_code.upper())
                if coupon.is_valid and total >= coupon.min_purchase:
                    if coupon.discount_type == 'percent':
                        discount_amount = total * coupon.discount_percent / 100
                    else:
                        discount_amount = coupon.discount_amount
                    total -= discount_amount
                    if total < 0:
                        total = 0
            except Coupon.DoesNotExist:
                pass

        billing_email = data.get('billing_email', '')
        if user and not billing_email:
            billing_email = user.email

        if not billing_email:
            # FedaPay exige l'email du client : on refuse avant de créer la
            # commande pour éviter les commandes orphelines non payables.
            return Response({
                'error': 'Un email est requis pour initier le paiement FedaPay. Connectez-vous ou renseignez votre email de facturation.'
            }, status=status.HTTP_400_BAD_REQUEST)

        order = Order.objects.create(
            user=user,
            total_amount=total,
            payment_method='fedapay',
            billing_name=data.get('billing_name', user.full_name if user else ''),
            billing_email=billing_email,
            billing_address=data.get('billing_address', ''),
            coupon=coupon,
            discount_amount=discount_amount,
        )

        for item in order_items:
            OrderItem.objects.create(order=order, **item)

        amount_xof = int(float(total) * 655.957)
        if amount_xof < 1:
            amount_xof = 1

        # Le mode est validé par CreateOrderSerializer
        # (mtn_open, moov_open, celtiis_open, card)
        mode = data.get('payment_mode', 'mtn_open')

        callback_url = f"{settings.FRONTEND_URL.rstrip('/')}/paiement/retour"
        # Le nom saisi dans le formulaire de facturation prime sur le profil
        customer_name = data.get('billing_name') or (user.full_name if user else '')
        status_code, result = create_transaction(
            amount_xof=amount_xof,
            description=f'Commande {order.order_number}',
            callback_url=callback_url,
            customer_email=billing_email,
            customer_firstname=customer_name,
            customer_lastname='',
            customer_phone=data.get('billing_phone', ''),
            mode=mode,
        )

        if status_code in (200, 201) and result.get('payment_url'):
            transaction_id = result.get('id')
            order.fedapay_transaction_id = str(transaction_id) if transaction_id else ''
            order.save(update_fields=['fedapay_transaction_id'])

            return Response({
                'order': OrderDetailSerializer(order).data,
                'payment_url': result['payment_url'],
                'transaction_id': transaction_id,
            }, status=status.HTTP_201_CREATED)
        else:
            error_msg = result.get('message', str(result))

        order.status = 'cancelled'
        order.save(update_fields=['status'])
        return Response({
            'error': f"Erreur FedaPay : {error_msg}",
        }, status=status.HTTP_400_BAD_REQUEST)


class FedaPayVerifyView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'payment'

    def post(self, request):
        from .fedapay import verify_transaction

        transaction_id = request.data.get('transaction_id')
        if not transaction_id:
            return Response({'error': 'ID de transaction requis.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            order = Order.objects.get(fedapay_transaction_id=str(transaction_id))
        except Order.DoesNotExist:
            return Response({'error': 'Commande introuvable.'}, status=status.HTTP_404_NOT_FOUND)

        # Contrôle d'accès : un utilisateur connecté ne peut vérifier que ses propres commandes
        if order.user and request.user.is_authenticated and order.user != request.user:
            return Response({
                'error': 'Cette commande ne vous appartient pas.'
            }, status=status.HTTP_403_FORBIDDEN)

        status_code, result = verify_transaction(transaction_id)
        if status_code in (200, 201) and result.get('status') == 'approved':
            expected_xof = int(float(order.total_amount) * 655.957)
            amount = result.get('amount')
            if amount is not None and float(amount) < expected_xof:
                return Response({
                    'error': 'Le montant de la transaction est invalide.'
                }, status=status.HTTP_400_BAD_REQUEST)

            if order.status != 'completed':
                complete_order(order)

            return Response({
                'message': 'Paiement confirmé avec succès !',
                'order': OrderDetailSerializer(order).data,
            })

        return Response({
            'error': 'Le paiement n\'a pas été confirmé.',
            'status': result.get('status', 'unknown'),
        }, status=status.HTTP_400_BAD_REQUEST)


@csrf_exempt
@api_view(['POST'])
@permission_classes([permissions.AllowAny])
def fedapay_webhook(request):
    from .fedapay import verify_transaction

    payload = request.body
    signature = request.headers.get('X-FEDAPAY-SIGNATURE', '')

    webhook_secret = settings.FEDAPAY_WEBHOOK_SECRET
    if not webhook_secret:
        return Response({'error': 'Webhook secret non configuré.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    expected = hmac.new(webhook_secret.encode(), payload, hashlib.sha256).hexdigest()
    if signature != expected:
        return Response({'error': 'Signature invalide.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        event = json.loads(payload)
    except json.JSONDecodeError:
        return Response({'error': 'Payload invalide.'}, status=status.HTTP_400_BAD_REQUEST)

    event_name = event.get('name', '')
    data = event.get('data', {})

    if event_name == 'transaction.approved':
        transaction_id = data.get('id')
        if transaction_id:
            _status_code, result = verify_transaction(transaction_id)
            if result.get('status') == 'approved':
                try:
                    order = Order.objects.get(fedapay_transaction_id=str(transaction_id))
                except Order.DoesNotExist:
                    return Response({'error': 'Commande introuvable.'}, status=status.HTTP_404_NOT_FOUND)

                expected_xof = int(float(order.total_amount) * 655.957)
                amount = result.get('amount')
                if amount is not None and float(amount) < expected_xof:
                    return Response({'error': 'Montant invalide.'}, status=status.HTTP_400_BAD_REQUEST)

                if order.status != 'completed':
                    complete_order(order)

    return Response({'received': True})
