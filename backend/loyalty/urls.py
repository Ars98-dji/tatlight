from django.urls import path
from . import views

app_name = 'loyalty'

urlpatterns = [
    path('summary/', views.loyalty_summary, name='loyalty-summary'),
    path('transactions/', views.LoyaltyTransactionListView.as_view(), name='transaction-list'),
    path('rewards/', views.LoyaltyRewardListView.as_view(), name='reward-list'),
    path('redemptions/', views.LoyaltyRedemptionListView.as_view(), name='redemption-list'),
    path('redeem/', views.RedeemRewardView.as_view(), name='redeem-reward'),
    path('admin/rewards/', views.AdminLoyaltyRewardListView.as_view(), name='admin-reward-list'),
    path('admin/rewards/<int:pk>/', views.AdminLoyaltyRewardDetailView.as_view(), name='admin-reward-detail'),
    path('admin/transactions/', views.AdminLoyaltyTransactionListView.as_view(), name='admin-transaction-list'),
    path('admin/redemptions/', views.AdminLoyaltyRedemptionListView.as_view(), name='admin-redemption-list'),
]
