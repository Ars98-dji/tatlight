from rest_framework import serializers
from products.i18n import wants_english
from .models import LoyaltyTransaction, LoyaltyReward, LoyaltyRedemption

# Descriptions are stored in French; these prefixes are the ones the code writes
# (orders.views, loyalty.views, demo seed), so English readers get them translated.
_DESCRIPTION_EN = (
    ('Points pour la commande ', 'Points for order '),
    ('Échange: ', 'Redeemed: '),
)


class LoyaltyTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoyaltyTransaction
        fields = ['id', 'user', 'points', 'transaction_type', 'description', 'reference', 'created_at']
        read_only_fields = ['user']

    def to_representation(self, obj):
        data = super().to_representation(obj)
        if wants_english(self.context):
            for fr, en in _DESCRIPTION_EN:
                if data['description'].startswith(fr):
                    data['description'] = en + data['description'][len(fr):]
                    break
        return data


class AdminLoyaltyTransactionSerializer(LoyaltyTransactionSerializer):
    user_email = serializers.CharField(source='user.email', read_only=True)

    class Meta(LoyaltyTransactionSerializer.Meta):
        fields = ['id', 'user', 'user_email', 'points', 'transaction_type', 'description', 'reference', 'created_at']


class LoyaltyRewardSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoyaltyReward
        fields = ['id', 'name', 'description', 'points_required', 'image', 'stock', 'is_active', 'created_at']


class LoyaltyRedemptionSerializer(serializers.ModelSerializer):
    reward_name = serializers.CharField(source='reward.name', read_only=True)

    class Meta:
        model = LoyaltyRedemption
        fields = ['id', 'user', 'reward', 'reward_name', 'points_spent', 'created_at']
        read_only_fields = ['user']


class AdminLoyaltyRedemptionSerializer(LoyaltyRedemptionSerializer):
    user_email = serializers.CharField(source='user.email', read_only=True)

    class Meta(LoyaltyRedemptionSerializer.Meta):
        fields = ['id', 'user', 'user_email', 'reward', 'reward_name', 'points_spent', 'created_at']


class LoyaltyRedeemSerializer(serializers.Serializer):
    reward_id = serializers.UUIDField(required=True)


class LoyaltySummarySerializer(serializers.Serializer):
    total_points = serializers.IntegerField()
    lifetime_earned = serializers.IntegerField()
    lifetime_redeemed = serializers.IntegerField()
    tier = serializers.CharField()
    progress_to_next_tier = serializers.IntegerField()
    recent_transactions = LoyaltyTransactionSerializer(many=True)
    available_rewards = LoyaltyRewardSerializer(many=True)
