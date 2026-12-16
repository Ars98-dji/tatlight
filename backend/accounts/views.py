# accounts/views.py
from rest_framework import status, generics, permissions, filters
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth import get_user_model, authenticate
from django.conf import settings
from django.core.cache import cache
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from django.contrib.auth.tokens import default_token_generator
from tatlight.emails import (
    send_welcome_email,
    send_verification_email,
    send_password_reset_email,
    send_email_change_email,
)
from tatlight.utils import process_image_upload
from .demo import is_demo, reset_if_stale
from .serializers import (
    UserSerializer, AdminUserSerializer, RegisterSerializer, LoginSerializer,
    ChangePasswordSerializer, UpdateProfileSerializer,
    PasswordResetSerializer, PasswordResetConfirmSerializer,
    UserProfileSerializer
)
from .models import UserProfile

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    """Vue pour l'inscription d'un nouvel utilisateur"""
    
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'register'
    
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        
        # Envoyer l'email de vérification (le bienvenue part après la 1ère connexion)
        send_verification_email(user)
        
        # Pas de connexion automatique : l'utilisateur doit vérifier son email d'abord
        return Response({
            'user': UserSerializer(user).data,
            'message': 'Inscription réussie ! Vérifiez votre email pour activer votre compte.'
        }, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    """Vue pour la connexion"""
    
    permission_classes = [permissions.AllowAny]
    throttle_scope = 'auth'
    
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        email = serializer.validated_data['email']
        password = serializer.validated_data['password']

        # Locks one e-mail after repeated failures (the view is also throttled per IP).
        lock_key = f"login-fails:{email.strip().lower()}"
        if cache.get(lock_key, 0) >= settings.LOGIN_MAX_ATTEMPTS:
            return Response({
                'error': 'Trop d’essais pour ce compte. Réessayez dans 15 minutes ou réinitialisez votre mot de passe.'
            }, status=status.HTTP_429_TOO_MANY_REQUESTS)

        # E-mail addresses are case-insensitive for people: match the stored spelling.
        known = User.objects.filter(email__iexact=email.strip()).values_list('email', flat=True).first()
        user = authenticate(request, email=known or email, password=password)

        if user is None:
            cache.set(lock_key, cache.get(lock_key, 0) + 1, settings.LOGIN_LOCK_SECONDS)
            return Response({
                'error': 'Identifiants incorrects. Vérifiez votre email et votre mot de passe.'
            }, status=status.HTTP_401_UNAUTHORIZED)
        
        if not user.is_active:
            return Response({
                'error': 'Ce compte a été désactivé.'
            }, status=status.HTTP_401_UNAUTHORIZED)
        
        if not user.is_verified and not user.is_staff and not user.is_superuser:
            return Response({
                'error': 'Votre email n\'a pas encore été vérifié. Cliquez sur le lien reçu dans votre boîte mail pour activer votre compte.'
            }, status=status.HTTP_403_FORBIDDEN)
        
        cache.delete(lock_key)

        if is_demo(user):
            reset_if_stale()

        # Générer les tokens JWT
        refresh = RefreshToken.for_user(user)

        # Email de bienvenue : une seule fois, après la première connexion
        if not user.welcome_email_sent and not user.is_staff and not user.is_superuser:
            user.welcome_email_sent = True
            user.save(update_fields=['welcome_email_sent'])
            send_welcome_email(user)

        return Response({
            'user': UserSerializer(user).data,
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            },
            'message': 'Connexion réussie !'
        }, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """Vue pour la déconnexion"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        try:
            refresh_token = request.data.get('refresh_token')
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
            
            return Response({
                'message': 'Déconnexion réussie.'
            }, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({
                'error': 'Une erreur est survenue lors de la déconnexion.'
            }, status=status.HTTP_400_BAD_REQUEST)


class UserProfileView(generics.RetrieveUpdateAPIView):
    """Vue pour récupérer et mettre à jour le profil utilisateur"""
    
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        return self.request.user


class UpdateProfileView(generics.UpdateAPIView):
    """Vue pour mettre à jour le profil utilisateur"""
    
    serializer_class = UpdateProfileSerializer
    permission_classes = [permissions.IsAuthenticated]
    
    def get_object(self):
        return self.request.user
    
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop('partial', False)
        instance = self.get_object()
        serializer = self.get_serializer(instance, data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)
        
        return Response({
            'user': UserSerializer(instance).data,
            'message': 'Profil mis à jour avec succès !'
        }, status=status.HTTP_200_OK)


class UploadAvatarView(APIView):
    """Vue pour télécharger une photo de profil"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        user = request.user
        
        if 'avatar' not in request.FILES:
            return Response({
                'error': 'Aucun fichier fourni.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        avatar = request.FILES['avatar']
        
        # Valider le type de fichier
        allowed_types = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
        if avatar.content_type not in allowed_types:
            return Response({
                'error': 'Type de fichier non autorisé. Utilisez JPG, PNG ou WEBP.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Valider la taille (max 5MB)
        if avatar.size > 5 * 1024 * 1024:
            return Response({
                'error': 'Fichier trop volumineux. Maximum 5 MB.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        # Valider que c'est une vraie image et ré-encoder avec un nom sûr
        processed = process_image_upload(avatar)
        if processed is None:
            return Response({
                'error': 'Fichier image invalide.'
            }, status=status.HTTP_400_BAD_REQUEST)
        
        user.avatar.save(processed.name, processed, save=True)
        
        return Response({
            'user': UserSerializer(user).data,
            'message': 'Photo de profil mise à jour avec succès !'
        }, status=status.HTTP_200_OK)


class EmailChangeView(APIView):
    """Demander un changement d'adresse email.

    Vérifie le mot de passe, stocke la nouvelle adresse dans
    ``pending_email`` puis envoie un lien de confirmation à la nouvelle
    adresse (24h). La vue ``verify_email`` applique le changement.
    """

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        new_email = request.data.get('email', '').strip().lower()
        password = request.data.get('password', '')

        if not new_email or not password:
            return Response({
                'error': 'La nouvelle adresse et votre mot de passe sont requis.'
            }, status=status.HTTP_400_BAD_REQUEST)

        user = request.user

        if new_email == user.email:
            return Response({
                'error': 'Votre nouvelle adresse est identique à l\'adresse actuelle.'
            }, status=status.HTTP_400_BAD_REQUEST)

        if User.objects.filter(email=new_email).exclude(pk=user.pk).exists():
            return Response({
                'error': 'Cette adresse email est déjà utilisée par un autre compte.'
            }, status=status.HTTP_400_BAD_REQUEST)

        if not user.check_password(password):
            return Response({
                'error': 'Mot de passe incorrect.'
            }, status=status.HTTP_400_BAD_REQUEST)

        user.pending_email = new_email
        user.save(update_fields=['pending_email'])
        send_email_change_email(user, new_email)

        return Response({
            'message': f'Un email de confirmation a été envoyé à {new_email}. Cliquez sur le lien qu\'il contient pour valider le changement.'
        }, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    """Vue pour changer le mot de passe"""
    
    permission_classes = [permissions.IsAuthenticated]
    
    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={'request': request}
        )
        serializer.is_valid(raise_exception=True)
        
        user = request.user
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        
        return Response({
            'message': 'Mot de passe changé avec succès !'
        }, status=status.HTTP_200_OK)


class PasswordResetView(APIView):
    """Vue pour demander la réinitialisation du mot de passe"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        email = serializer.validated_data['email']
        
        try:
            user = User.objects.get(email=email)
            # Envoyer l'email de réinitialisation (token généré dans le module)
            send_password_reset_email(user)
            
        except User.DoesNotExist:
            # Ne pas révéler si l'email existe ou non
            pass
        
        return Response({
            'message': 'Si un compte existe avec cet email, un lien de réinitialisation a été envoyé.'
        }, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    """Vue pour confirmer la réinitialisation du mot de passe"""
    
    permission_classes = [permissions.AllowAny]
    
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        
        try:
            uid = force_str(urlsafe_base64_decode(request.data.get('uid')))
            user = User.objects.get(pk=uid)
            token = serializer.validated_data['token']
            
            if not default_token_generator.check_token(user, token):
                return Response({
                    'error': 'Token invalide ou expiré.'
                }, status=status.HTTP_400_BAD_REQUEST)
            
            user.set_password(serializer.validated_data['new_password'])
            user.save()
            
            return Response({
                'message': 'Mot de passe réinitialisé avec succès !'
            }, status=status.HTTP_200_OK)
            
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            return Response({
                'error': 'Token invalide.'
            }, status=status.HTTP_400_BAD_REQUEST)


@api_view(['GET'])
@permission_classes([permissions.AllowAny])
def verify_email(request, uidb64, token):
    """Vérifier l'adresse email d'un utilisateur"""
    try:
        uid = force_str(urlsafe_base64_decode(uidb64))
        user = User.objects.get(pk=uid)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return Response({'error': 'Lien de vérification invalide.'}, status=status.HTTP_400_BAD_REQUEST)

    if not default_token_generator.check_token(user, token):
        return Response({'error': 'Token de vérification invalide ou expiré.'}, status=status.HTTP_400_BAD_REQUEST)

    # Connexion automatique : le lien de vérification prouve la possession
    # de l'adresse email, aucun mot de passe supplémentaire n'est requis.
    refresh = RefreshToken.for_user(user)

    # Changement d'email : le lien de confirmation valide la nouvelle adresse
    if user.pending_email:
        user.email = user.pending_email
        user.pending_email = None
        user.is_verified = True
        message = 'Votre nouvelle adresse email a bien été confirmée !'
    elif user.is_verified:
        message = 'Email déjà vérifié.'
    else:
        user.is_verified = True
        message = 'Email vérifié avec succès !'

    user.save()

    # Email de bienvenue envoyé une seule fois, à l'activation du compte
    if not user.welcome_email_sent and not user.is_staff and not user.is_superuser:
        user.welcome_email_sent = True
        user.save(update_fields=['welcome_email_sent'])
        send_welcome_email(user)

    return Response({
        'message': message,
        'user': UserSerializer(user).data,
        'tokens': {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        },
    }, status=status.HTTP_200_OK)


class ResendVerificationView(APIView):
    """Renvoyer l'email de vérification (throttlé anti-spam)"""

    permission_classes = [permissions.AllowAny]
    throttle_scope = 'resend'

    def post(self, request):
        email = request.data.get('email', '').strip()
        if not email:
            return Response({'error': 'L\'adresse email est requise.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email__iexact=email)
        except User.DoesNotExist:
            user = None

        # Message générique pour éviter l'énumération de comptes
        if user is not None and not user.is_verified:
            send_verification_email(user)

        return Response({
            'message': 'Si votre compte existe et n\'est pas vérifié, un email de vérification a été renvoyé.'
        }, status=status.HTTP_200_OK)


class AdminUserListView(generics.ListAPIView):
    queryset = User.objects.all()
    serializer_class = AdminUserSerializer
    permission_classes = [permissions.IsAdminUser]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ['email', 'first_name', 'last_name']
    ordering = ['-date_joined']


class AdminUserDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = User.objects.all()
    serializer_class = AdminUserSerializer
    permission_classes = [permissions.IsAdminUser]
    lookup_field = 'pk'


@api_view(['DELETE'])
@permission_classes([permissions.IsAuthenticated])
def delete_account(request):
    """Supprimer le compte utilisateur"""
    user = request.user
    user.is_active = False
    user.save()
    
    # Optionnel : anonymiser les données
    # user.email = f"deleted_{user.id}@tatlight.com"
    # user.first_name = ""
    # user.last_name = ""
    # user.save()
    
    return Response({
        'message': 'Votre compte a été désactivé avec succès.'
    }, status=status.HTTP_200_OK)