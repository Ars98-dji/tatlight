import React, { useState, useEffect, useRef, useId } from 'react'
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import {
  LayoutDashboard, Library, Coins, Gift, UserCircle, Download, ArrowRight,
  Camera, TrendingUp, Check, Medal, Sparkles, Shield, FileText, Clock, LogOut,
  ShoppingBag, Package, ChevronDown, Save, KeyRound, Trash2, AlertTriangle, Mail,
} from 'lucide-react'
import { authService, orderService, loyaltyService, getApiError } from '../services/api'
import { formatEUR } from '../lib/format'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import i18n, { intlLocale } from '../i18n'

interface UserData {
  id: string; email: string; first_name: string; last_name: string; full_name: string;
  avatar?: string; loyalty_points: number; loyalty_tier: string; total_purchases: number;
  date_joined: string; is_verified: boolean; newsletter_subscribed: boolean;
  phone_number?: string | null; address_line1?: string; address_line2?: string;
  city?: string; postal_code?: string; country?: string; language_preference?: string;
}

interface Purchase { order_number: string; product_id: string; product_slug?: string; product_title: string; product_image: string | null; price: number; purchased_at: string; is_downloadable: boolean; }

interface LoyaltyData { total_points: number; lifetime_earned: number; lifetime_redeemed: number; tier: string; next_tier: string | null; progress_to_next_tier: number; available_rewards: Reward[]; }

interface Reward { id: string; name: string; description: string; points_required: number; image?: string; stock: number; is_active: boolean; }

interface Transaction { id: string; points: number; transaction_type: 'earned' | 'redeemed'; description: string; created_at: string; }

interface UserOrder {
  id: string; order_number: string; status: string; total_amount: string;
  payment_method: string; items_count: number; created_at: string;
}

interface UserOrderDetail extends UserOrder {
  billing_name: string; billing_email: string; billing_address: string;
  items: Array<{ id: string; product_title: string; product_price: string; quantity: number; total_price: string }>;
}

type Tab = 'apercu' | 'bibliotheque' | 'commandes' | 'fidelite' | 'recompenses' | 'compte'

const NAV: Array<{ key: Tab; icon: typeof LayoutDashboard }> = [
  { key: 'apercu', icon: LayoutDashboard },
  { key: 'bibliotheque', icon: Library },
  { key: 'commandes', icon: ShoppingBag },
  { key: 'fidelite', icon: Coins },
  { key: 'recompenses', icon: Gift },
  { key: 'compte', icon: UserCircle },
]

/** Translated label of a backend code (order status, payment method), or the raw code if unknown. */
const codeLabel = (group: 'status' | 'payment', code: string) =>
  i18n.t(`dashboard.${group}.${code}`, { defaultValue: code })

const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: 'bg-[#C9A227]/15 text-[#A07C12]',
  completed: 'bg-green-500/15 text-green-600',
  cancelled: 'bg-red-500/15 text-red-500',
  refunded: 'bg-blue-500/15 text-blue-600',
}

const TIERS = [
  { key: 'bronze', threshold: 0 },
  { key: 'silver', threshold: 200 },
  { key: 'gold', threshold: 500 },
  { key: 'platinum', threshold: 1000 },
]

const tierLabel = (key?: string | null) =>
  i18n.t(`dashboard.tiers.${TIERS.some(t => t.key === key) ? key : 'bronze'}`)

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(intlLocale(), { day: 'numeric', month: 'short', year: 'numeric' })

export default function Dashboard() {
  const [user, setUser] = useState<UserData | null>(null)
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loyalty, setLoyalty] = useState<LoyaltyData | null>(null)
  const [rewards, setRewards] = useState<Reward[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [orders, setOrders] = useState<UserOrder[]>([])
  const [orderDetails, setOrderDetails] = useState<Record<string, UserOrderDetail>>({})
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [redeeming, setRedeeming] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('apercu')
  const fileRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { user: authUser, loading: authLoading, uploadAvatar, logout } = useAuth()
  const { t } = useTranslation()

  useEffect(() => {
    const requestedTab = searchParams.get('tab')
    if (requestedTab && NAV.some(n => n.key === requestedTab)) {
      setTab(requestedTab as Tab)
    }
  }, [searchParams])

  useEffect(() => {
    const orderId = searchParams.get('order')
    if (orderId && orderId !== expandedOrder) {
      setExpandedOrder(orderId)
      if (!orderDetails[orderId]) {
        orderService.getOrder(orderId)
          .then(detail => setOrderDetails(prev => ({ ...prev, [orderId]: detail })))
          .catch(() => toast.error(t('dashboard.toasts.orderError')))
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  // eslint-disable-next-line react-hooks/exhaustive-deps -- load once on mount
  useEffect(() => { loadData() }, [])

  useEffect(() => {
    if (!authLoading && !authUser) {
      navigate('/connexion', { replace: true, state: { from: location.pathname + location.search } })
    }
    if (!authLoading && authUser && (authUser.is_staff || authUser.is_superuser)) {
      navigate('/admin', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, authUser, navigate])

  const loadData = async () => {
    try {
      const [profile, purchasesData, loyaltyData, rewardsData, txData, ordersData] = await Promise.all([
        authService.getProfile(),
        orderService.getPurchases().catch(() => ({ purchases: [] })),
        loyaltyService.getSummary().catch(() => null),
        loyaltyService.getRewards().catch(() => []),
        loyaltyService.getTransactions().catch(() => []),
        orderService.getOrders().catch(() => []),
      ])
      setUser(profile)
      setPurchases(purchasesData.purchases || [])
      setLoyalty(loyaltyData)
      setRewards(Array.isArray(rewardsData) ? rewardsData : rewardsData.results || [])
      setTransactions(Array.isArray(txData) ? txData : txData.results || [])
      setOrders(Array.isArray(ordersData) ? ordersData : ordersData.results || [])
    } catch {
      toast.error(t('dashboard.toasts.loadError'))
    } finally {
      setLoading(false)
    }
  }

  const handleRedeem = async (rewardId: string) => {
    setRedeeming(rewardId)
    try {
      const result = await loyaltyService.redeemReward(rewardId)
      toast.success(result.message || t('dashboard.toasts.redeemed'))
      loadData()
    } catch {
      toast.error(t('dashboard.toasts.redeemError'))
    } finally {
      setRedeeming(null)
    }
  }

  const handleExpandOrder = async (order: UserOrder) => {
    if (expandedOrder === order.id) {
      setExpandedOrder(null)
      return
    }
    setExpandedOrder(order.id)
    if (!orderDetails[order.id]) {
      try {
        const detail = await orderService.getOrder(order.id)
        setOrderDetails(prev => ({ ...prev, [order.id]: detail }))
      } catch {
        toast.error(t('dashboard.toasts.orderError'))
      }
    }
  }

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      await uploadAvatar(file)
      const fresh = await authService.getProfile()
      setUser(fresh)
      toast.success(t('dashboard.toasts.avatarUpdated'))
    } catch {
      toast.error(t('dashboard.toasts.avatarError'))
    } finally {
      setUploading(false)
    }
  }

  const handleSaveProfile = async (data: Record<string, unknown>) => {
    try {
      const fresh = await authService.updateProfile(data)
      const updatedUser = fresh && typeof fresh === 'object' && 'user' in fresh ? (fresh as { user: UserData }).user : (fresh as UserData)
      setUser(prev => (prev ? { ...prev, ...updatedUser } : prev))
      toast.success(t('dashboard.toasts.profileUpdated'))
    } catch (e: unknown) {
      toast.error(getApiError(e, t('dashboard.toasts.updateError')))
    }
  }

  const handleDownload = async (purchase: Purchase) => {
    try {
      const blob = await orderService.downloadProduct(purchase.product_id)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = purchase.product_title || 'download'
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success(t('dashboard.toasts.downloadStarted'))
    } catch {
      toast.error(t('dashboard.toasts.downloadError'))
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF7EF] flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" />
      </div>
    )
  }

  const firstName = user?.first_name?.trim() || (user?.full_name && user.full_name !== user.email ? user.full_name.split(' ')[0] : '') || user?.last_name?.trim() || t('dashboard.header.welcome')

  return (
    <div className="min-h-screen bg-[#FBF7EF] text-[#0D1B2A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14">

        {/* En-tête */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 animate-fade-in motion-reduce:animate-none">
          <div>
            <p className="eyebrow block mb-3">{t('dashboard.header.eyebrow')}</p>
            <h1 className="font-display text-4xl md:text-5xl font-bold text-[#0D1B2A]">
              {t('dashboard.header.hello')} <span className="text-[#C9A227]">{firstName}</span>
            </h1>
            <p className="text-gray-500 mt-3">{user?.email}</p>
          </div>
          <div className="flex items-center gap-3 px-5 py-3 rounded-2xl border border-[#C9A227]/30 bg-[#C9A227]/10">
            <Medal className="w-6 h-6 text-[#C9A227]" />
            <div>
              <p className="text-[#A07C12] text-[11px] uppercase tracking-[0.18em]">{t('dashboard.header.level')}</p>
              <p className="font-display font-bold text-[#A07C12] text-lg leading-tight">{tierLabel(loyalty?.tier || user?.loyalty_tier)}</p>
            </div>
          </div>
        </div>

        {/* Navigation mobile */}
        <div className="lg:hidden flex gap-2 overflow-x-auto pb-2 mb-8 -mx-4 px-4 scrollbar-none">
          {NAV.map(item => (
            <button
              key={item.key}
              onClick={() => setTab(item.key)}
              className={`flex items-center gap-2 shrink-0 px-4 py-2.5 rounded-full text-sm font-semibold border transition-all ${
                tab === item.key
                  ? 'bg-[#C9A227] text-[#0D1B2A] border-[#C9A227] shadow-sm'
                  : 'bg-white text-gray-600 border-[#0D1B2A]/10 hover:border-[#C9A227]/50'
              }`}
            >
              <item.icon className="w-4 h-4" />
              {t(`dashboard.nav.${item.key}`)}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)] gap-10">
          {/* Rail navigation desktop */}
          <aside className="hidden lg:block">
            <nav className="sticky top-28 space-y-1">
              {NAV.map(item => (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-sm font-semibold border transition-all ${
                    tab === item.key
                      ? 'bg-[#C9A227]/10 border-[#C9A227]/30 text-[#A07C12]'
                      : 'border-transparent text-gray-500 hover:text-[#0D1B2A] hover:bg-[#0D1B2A]/5'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {t(`dashboard.nav.${item.key}`)}
                </button>
              ))}
              <button
                onClick={logout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-sm font-semibold border border-transparent text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all mt-4"
              >
                <LogOut className="w-4 h-4" />
                {t('dashboard.header.logout')}
              </button>
            </nav>
          </aside>

          {/* Contenu */}
          <div className="min-w-0">
            {tab === 'apercu' && (
              <Overview
                user={user}
                loyalty={loyalty}
                purchases={purchases}
                transactions={transactions}
                onNavigate={setTab}
              />
            )}
            {tab === 'bibliotheque' && (
              <LibraryPane purchases={purchases} onDownload={handleDownload} />
            )}
            {tab === 'commandes' && (
              <OrdersPane
                orders={orders}
                orderDetails={orderDetails}
                expandedOrder={expandedOrder}
                onToggle={handleExpandOrder}
              />
            )}
            {tab === 'fidelite' && (
              <LoyaltyPane loyalty={loyalty} transactions={transactions} />
            )}
            {tab === 'recompenses' && (
              <RewardsPane
                rewards={rewards}
                points={loyalty?.total_points || user?.loyalty_points || 0}
                redeeming={redeeming}
                onRedeem={handleRedeem}
              />
            )}
            {tab === 'compte' && (
              <AccountPane
                user={user}
                uploading={uploading}
                fileRef={fileRef}
                onAvatarChange={handleAvatarChange}
                onSaveProfile={handleSaveProfile}
                onLogout={logout}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ============ Mes commandes ============ */

function OrdersPane({
  orders, orderDetails, expandedOrder, onToggle,
}: {
  orders: UserOrder[];
  orderDetails: Record<string, UserOrderDetail>;
  expandedOrder: string | null;
  onToggle: (order: UserOrder) => void;
}) {
  const { t } = useTranslation()
  if (orders.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-[#0D1B2A]/10 p-12 text-center">
        <Package className="w-16 h-16 text-[#C9A227]/40 mx-auto mb-4" />
        <h2 className="font-display text-2xl font-bold text-[#0D1B2A] mb-2">{t('dashboard.orders.emptyTitle')}</h2>
        <p className="text-gray-500 mb-6">{t('dashboard.orders.emptyText')}</p>
        <Link to="/" className="inline-flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
          {t('dashboard.orders.discover')} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between flex-wrap gap-2">
        <h2 className="font-display text-2xl font-bold text-[#0D1B2A]">{t('dashboard.orders.title')}</h2>
        <span className="text-sm text-gray-500">{t('dashboard.orders.count', { count: orders.length })}</span>
      </header>

      {orders.map(order => {
        const isOpen = expandedOrder === order.id
        const detail = orderDetails[order.id]
        const statusLabel = codeLabel('status', order.status)
        const statusColor = ORDER_STATUS_COLORS[order.status] || 'bg-gray-500/10 text-gray-600'
        return (
          <div key={order.id} className="bg-white rounded-3xl border border-[#0D1B2A]/10 overflow-hidden">
            <button
              onClick={() => onToggle(order)}
              className="w-full flex flex-col sm:flex-row sm:items-center gap-3 p-5 text-left hover:bg-[#C9A227]/5 transition-colors"
            >
              <div className="flex-grow min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <p className="font-display font-bold text-[#0D1B2A]">{order.order_number}</p>
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${statusColor}`}>{statusLabel}</span>
                </div>
                <p className="text-sm text-gray-500 mt-1">
                  {formatDate(order.created_at)} · {t('dashboard.orders.items', { count: order.items_count })} · {codeLabel('payment', order.payment_method)}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-display font-bold text-[#C9A227]">{formatEUR(order.total_amount)}</span>
                <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {isOpen && (
              <div className="border-t border-[#0D1B2A]/10 px-5 py-4 bg-[#FBF7EF]/60">
                {detail ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div className="text-sm text-gray-600">
                        <p className="font-semibold text-[#0D1B2A]">{detail.billing_name || t('dashboard.orders.customer')}</p>
                        <p>{detail.billing_email}</p>
                        {detail.billing_address && <p>{detail.billing_address}</p>}
                      </div>
                      <div className="flex items-center gap-2 text-sm text-gray-600">
                        <Clock className="w-4 h-4 text-[#C9A227]" />
                        {formatDate(detail.created_at)}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="text-gray-500 border-b border-[#C9A227]/20">
                            <th className="text-left py-2 px-2">{t('dashboard.orders.product')}</th>
                            <th className="text-center py-2 px-2">{t('dashboard.orders.quantity')}</th>
                            <th className="text-right py-2 px-2">{t('dashboard.orders.price')}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.items.map(item => (
                            <tr key={item.id} className="border-b border-[#0D1B2A]/5">
                              <td className="py-3 px-2 text-gray-900 font-medium">{item.product_title}</td>
                              <td className="py-3 px-2 text-center text-gray-500">{item.quantity}</td>
                              <td className="py-3 px-2 text-right text-gray-900 font-semibold">{formatEUR(item.total_price)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <span className="text-sm text-gray-500">{t('dashboard.orders.totalPaid')}</span>
                      <span className="font-display font-bold text-lg text-[#C9A227]">{formatEUR(detail.total_amount)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-center py-6">
                    <div className="animate-spin w-8 h-8 border-4 border-[#C9A227] border-t-transparent rounded-full" />
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

/* ============ Blason de fidélité ============ */

function TierCrest({ loyalty }: { loyalty: LoyaltyData | null }) {
  const { t } = useTranslation()
  const uid = useId().replace(/:/g, '')
  const [animated, setAnimated] = useState(false)
  const pct = loyalty?.progress_to_next_tier ?? 0
  const points = loyalty?.total_points ?? 0
  const tier = loyalty?.tier || 'bronze'
  const isPlatinum = tier === 'platinum'
  const displayPct = isPlatinum ? 100 : pct
  const R = 56
  const CIRC = 2 * Math.PI * R

  useEffect(() => {
    const timer = setTimeout(() => setAnimated(true), 250)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative">
        <div className="absolute inset-0 -m-6 rounded-full bg-[#C9A227]/20 blur-2xl" aria-hidden="true" />
        <svg viewBox="0 0 128 128" className="w-44 h-44 relative">
          <defs>
            <linearGradient id={`${uid}-ring`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#E8C766" />
              <stop offset="0.5" stopColor="#C9A227" />
              <stop offset="1" stopColor="#9B7A12" />
            </linearGradient>
          </defs>
          <circle cx="64" cy="64" r={R} fill="#FFFFFF" stroke="rgba(201,162,39,0.25)" strokeWidth="7" />
          <circle
            cx="64" cy="64" r={R} fill="none"
            stroke={`url(#${uid}-ring)`} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={CIRC}
            strokeDashoffset={animated ? CIRC * (1 - displayPct / 100) : CIRC}
            transform="rotate(-90 64 64)"
            className="transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <Sparkles className="w-4 h-4 text-[#C9A227] mb-1" />
          <span className="font-display font-bold text-xl text-[#0D1B2A] leading-none">{tierLabel(tier)}</span>
          <span className="mt-1 text-gray-500 text-sm tabular-nums">{t('dashboard.pts', { count: points })}</span>
        </div>
      </div>
      <p className="mt-5 text-gray-500 text-sm">
        {isPlatinum
          ? t('dashboard.crest.max')
          : t('dashboard.crest.remaining', { count: Math.max(0, pointsFor(loyalty?.next_tier) - points), tier: tierLabel(loyalty?.next_tier) })}
      </p>
    </div>
  )
}

function pointsFor(tier: string | null | undefined) {
  return TIERS.find(t => t.key === tier)?.threshold ?? 0
}

function TierLadder({ loyalty }: { loyalty: LoyaltyData | null }) {
  const { t } = useTranslation()
  const current = loyalty?.tier || 'bronze'
  const currentIdx = TIERS.findIndex(t => t.key === current)

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[#A07C12] text-[11px] uppercase tracking-[0.18em]">{t('dashboard.ladder.title')}</p>
        {loyalty?.next_tier && (
          <p className="text-[#A07C12] text-xs font-semibold">{t('dashboard.ladder.next', { tier: tierLabel(loyalty.next_tier) })}</p>
        )}
      </div>
      <div className="relative">
        <div className="absolute left-6 right-6 top-4 h-px bg-[#0D1B2A]/10" aria-hidden="true" />
        <div className="grid grid-cols-4 gap-2">
          {TIERS.map((tier, idx) => {
            const reached = idx <= currentIdx
            const isNext = idx === currentIdx + 1
            return (
              <div key={tier.key} className="relative flex flex-col items-center text-center gap-1.5">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center border relative z-10 transition-all ${
                    reached
                      ? 'bg-[#C9A227] border-[#C9A227] text-white'
                      : isNext
                        ? 'bg-white border-[#C9A227] text-[#C9A227] animate-pulse'
                        : 'bg-white border-[#0D1B2A]/15 text-[#0D1B2A]/25'
                  }`}
                >
                  {reached ? <Check className="w-4 h-4" /> : <span className="text-xs font-bold tabular-nums">{idx + 1}</span>}
                </div>
                <div>
                  <p className={`text-xs font-semibold ${reached ? 'text-[#A07C12]' : isNext ? 'text-[#C9A227]' : 'text-gray-400'}`}>
                    {tierLabel(tier.key)}
                  </p>
                  <p className="text-[10px] text-gray-400 tabular-nums">{t('dashboard.pts', { count: tier.threshold })}</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ============ Aperçu ============ */

function Overview({
  user, loyalty, purchases, transactions, onNavigate,
}: {
  user: UserData | null; loyalty: LoyaltyData | null; purchases: Purchase[];
  transactions: Transaction[]; onNavigate: (t: Tab) => void;
}) {
  const { t } = useTranslation()
  const stats = [
    { label: t('dashboard.overview.owned'), value: purchases.length, icon: Library },
    { label: t('dashboard.overview.credits'), value: loyalty?.total_points || user?.loyalty_points || 0, icon: Coins },
    { label: t('dashboard.overview.earned'), value: loyalty?.lifetime_earned || 0, icon: TrendingUp },
    { label: t('dashboard.overview.redeemed'), value: loyalty?.lifetime_redeemed || 0, icon: Gift },
  ]

  return (
    <div className="space-y-10">
      {/* Blason + statistiques */}
      <section className="animate-fade-in motion-reduce:animate-none">
        <div className="grid md:grid-cols-[auto_1fr] gap-8 items-center">
          <div className="justify-self-center md:justify-self-start">
            <TierCrest loyalty={loyalty} />
          </div>
          <div>
            <div className="grid grid-cols-2 gap-3">
              {stats.map((stat, i) => (
                <div
                  key={i}
                  style={{ animationDelay: `${i * 80}ms` }}
                  className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 hover:border-[#C9A227]/50 rounded-2xl p-5 transition-all shadow-sm"
                >
                  <div className="flex items-center gap-3 mb-2">
                    <div className="w-9 h-9 bg-[#C9A227]/10 rounded-full flex items-center justify-center">
                      <stat.icon className="w-4 h-4 text-[#C9A227]" />
                    </div>
                    <div className="text-2xl font-bold text-[#0D1B2A] tabular-nums">{stat.value}</div>
                  </div>
                  <div className="text-gray-500 text-sm">{stat.label}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-4">
              <button
                onClick={() => onNavigate('bibliotheque')}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold text-sm hover:glow-gold transition-all"
              >
                <Library className="w-4 h-4" /> {t('dashboard.overview.library')}
              </button>
              <button
                onClick={() => onNavigate('recompenses')}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#C9A227]/40 text-[#A07C12] rounded-full font-semibold text-sm hover:bg-[#C9A227]/10 transition-all"
              >
                <Gift className="w-4 h-4" /> {t('dashboard.overview.rewards')}
              </button>
            </div>
          </div>
        </div>
        <div className="mt-10 bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <TierLadder loyalty={loyalty} />
        </div>
      </section>

      {/* Activité récente + derniers contenus */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-bold text-[#0D1B2A]">{t('dashboard.overview.activity')}</h2>
            <button
              onClick={() => onNavigate('fidelite')}
              className="text-[#A07C12] text-sm font-semibold hover:text-[#C9A227] transition-colors"
            >
              {t('dashboard.overview.seeAll')}
            </button>
          </div>
          {transactions.length === 0 ? (
            <p className="text-gray-400 text-sm py-6 text-center">
              {t('dashboard.overview.noActivity')}
            </p>
          ) : (
            <ul className="space-y-4">
              {transactions.slice(0, 5).map(tx => (
                <li key={tx.id} className="flex items-center gap-3">
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${tx.transaction_type === 'earned' ? 'bg-[#C9A227]/10 text-[#A07C12]' : 'bg-[#0D1B2A]/5 text-gray-400'}`}>
                    {tx.transaction_type === 'earned' ? <TrendingUp className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
                  </div>
                  <div className="flex-grow min-w-0">
                    <p className="text-sm text-[#0D1B2A]/80 truncate">{tx.description}</p>
                    <p className="text-xs text-gray-400">{formatDate(tx.created_at)}</p>
                  </div>
                  <span className={`font-bold text-sm tabular-nums ${tx.transaction_type === 'earned' ? 'text-[#A07C12]' : 'text-gray-400'}`}>
                    {tx.transaction_type === 'earned' ? `+${tx.points}` : `−${tx.points}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-bold text-[#0D1B2A]">{t('dashboard.overview.latest')}</h2>
            <button
              onClick={() => onNavigate('bibliotheque')}
              className="text-[#A07C12] text-sm font-semibold hover:text-[#C9A227] transition-colors"
            >
              {t('dashboard.overview.seeAll')}
            </button>
          </div>
          {purchases.length === 0 ? (
            <div className="text-center py-6">
              <FileText className="w-10 h-10 text-[#C9A227]/40 mx-auto mb-3" />
              <p className="text-gray-500 text-sm mb-4">{t('dashboard.overview.emptyLibrary')}</p>
              <Link to="/" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold text-sm hover:glow-gold transition-all">
                {t('dashboard.overview.explore')} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <ul className="space-y-4">
              {purchases.slice(0, 4).map(p => (
                <li key={p.product_id} className="flex items-center gap-4">
                  <div className="w-16 h-12 rounded-lg overflow-hidden bg-[#FBF7EF] flex items-center justify-center shrink-0 border border-[#C9A227]/15">
                    {p.product_image
                      ? <img src={p.product_image} alt={p.product_title} className="w-full h-full object-cover" />
                      : <FileText className="w-5 h-5 text-[#C9A227]/50" />}
                  </div>
                  <div className="flex-grow min-w-0">
                    <p className="text-sm font-semibold text-[#0D1B2A]/85 truncate">{p.product_title}</p>
                    <p className="text-xs text-gray-400">{formatDate(p.purchased_at)}</p>
                  </div>
                  <span className="text-[#A07C12] font-semibold text-sm tabular-nums">{formatEUR(p.price)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  )
}

/* ============ Bibliothèque ============ */

function LibraryPane({ purchases, onDownload }: { purchases: Purchase[]; onDownload: (p: Purchase) => void }) {
  const { t } = useTranslation()
  if (purchases.length === 0) {
    return (
      <div className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 rounded-3xl p-12 text-center shadow-sm">
        <div className="w-16 h-16 bg-[#C9A227]/10 rounded-full flex items-center justify-center mx-auto mb-5">
          <Library className="w-8 h-8 text-[#C9A227]" />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#0D1B2A] mb-2">{t('dashboard.library.emptyTitle')}</h2>
        <p className="text-gray-500 mb-6">{t('dashboard.library.emptyText')}</p>
        <Link to="/" className="inline-flex items-center gap-2 px-7 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
          {t('dashboard.library.explore')} <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    )
  }

  return (
    <div>
      <header className="mb-8 animate-fade-in motion-reduce:animate-none">
        <p className="eyebrow block mb-2">{t('dashboard.library.eyebrow')}</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">
          {t('dashboard.library.titleStart')} <span className="text-[#C9A227]">{t('dashboard.library.titleAccent')}</span>
        </h2>
        <p className="text-gray-500 mt-2">{t('dashboard.library.count', { count: purchases.length })}</p>
      </header>
      <div className="grid md:grid-cols-2 gap-5">
        {purchases.map((purchase, idx) => (
          <article
            key={`${purchase.product_id}-${idx}`}
            style={{ animationDelay: `${idx * 60}ms` }}
            className="animate-fade-in motion-reduce:animate-none group bg-white border border-[#C9A227]/20 hover:border-[#C9A227]/50 rounded-2xl overflow-hidden transition-all shadow-sm"
          >
            <div className="relative aspect-[16/10] bg-[#FBF7EF] flex items-center justify-center">
              {purchase.product_image
                ? <img src={purchase.product_image} alt={purchase.product_title} className="w-full h-full object-cover" />
                : <FileText className="w-10 h-10 text-[#C9A227]/40" />}
              <span className="absolute top-3 right-3 bg-white/90 text-[#A07C12] px-3 py-1 rounded-full text-xs font-semibold border border-[#C9A227]/30 tabular-nums">
                {formatEUR(purchase.price)}
              </span>
            </div>
            <div className="p-5">
              <h3 className="font-display font-bold text-[#0D1B2A] text-lg mb-1 truncate">{purchase.product_title}</h3>
              <p className="text-gray-400 text-sm mb-4 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" /> {t('dashboard.library.purchasedOn', { date: formatDate(purchase.purchased_at) })}
              </p>
              <div className="flex flex-wrap gap-3">
                {purchase.is_downloadable && (
                  <button
                    onClick={() => onDownload(purchase)}
                    className="inline-flex items-center gap-2 px-5 py-2 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold text-sm hover:glow-gold transition-all"
                  >
                    <Download className="w-4 h-4" /> {t('dashboard.library.download')}
                  </button>
                )}
                <Link
                  to={`/produit/${purchase.product_slug || purchase.product_id}`}
                  className="inline-flex items-center gap-2 px-5 py-2 border border-[#C9A227]/40 text-[#A07C12] rounded-full font-semibold text-sm hover:bg-[#C9A227]/10 transition-all"
                >
                  {t('dashboard.library.view')}
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}

/* ============ Fidélité ============ */

function LoyaltyPane({ loyalty, transactions }: { loyalty: LoyaltyData | null; transactions: Transaction[] }) {
  const { t } = useTranslation()
  return (
    <div className="space-y-8">
      <header className="animate-fade-in motion-reduce:animate-none">
        <p className="eyebrow block mb-2">{t('dashboard.loyalty.eyebrow')}</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">
          {t('dashboard.loyalty.titleStart')} <span className="text-[#C9A227]">{t('dashboard.loyalty.titleAccent')}</span> {t('dashboard.loyalty.titleEnd')}
        </h2>
      </header>

      <div className="grid md:grid-cols-3 gap-4 animate-fade-in motion-reduce:animate-none">
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <p className="text-gray-500 text-sm mb-1">{t('dashboard.loyalty.balance')}</p>
          <p className="font-display font-bold text-3xl text-[#C9A227] tabular-nums">{loyalty?.total_points ?? 0}</p>
          <p className="text-gray-400 text-xs mt-2">{t('dashboard.ptsUnit')}</p>
        </div>
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <p className="text-gray-500 text-sm mb-1">{t('dashboard.loyalty.earned')}</p>
          <p className="font-display font-bold text-3xl text-[#0D1B2A] tabular-nums">{loyalty?.lifetime_earned ?? 0}</p>
          <p className="text-gray-400 text-xs mt-2">{t('dashboard.ptsUnit')}</p>
        </div>
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <p className="text-gray-500 text-sm mb-1">{t('dashboard.loyalty.redeemed')}</p>
          <p className="font-display font-bold text-3xl text-[#0D1B2A] tabular-nums">{loyalty?.lifetime_redeemed ?? 0}</p>
          <p className="text-gray-400 text-xs mt-2">{t('dashboard.ptsUnit')}</p>
        </div>
      </div>

      <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm animate-fade-in motion-reduce:animate-none">
        <h3 className="font-display font-bold text-[#0D1B2A] mb-5">{t('dashboard.loyalty.history')}</h3>
        {transactions.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-6">
            {t('dashboard.loyalty.empty')}
          </p>
        ) : (
          <ul className="divide-y divide-[#0D1B2A]/5">
            {transactions.map(tx => (
              <li key={tx.id} className="flex items-center gap-4 py-3.5">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${tx.transaction_type === 'earned' ? 'bg-[#C9A227]/10 text-[#A07C12]' : 'bg-[#0D1B2A]/5 text-gray-400'}`}>
                  {tx.transaction_type === 'earned' ? <TrendingUp className="w-4 h-4" /> : <Gift className="w-4 h-4" />}
                </div>
                <div className="flex-grow min-w-0">
                  <p className="text-sm text-[#0D1B2A]/85 truncate">{tx.description}</p>
                  <p className="text-xs text-gray-400">{formatDate(tx.created_at)}</p>
                </div>
                <span className={`font-bold text-sm tabular-nums ${tx.transaction_type === 'earned' ? 'text-[#A07C12]' : 'text-gray-400'}`}>
                  {tx.transaction_type === 'earned' ? `+${tx.points}` : `−${tx.points}`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

/* ============ Récompenses ============ */

function RewardsPane({
  rewards, points, redeeming, onRedeem,
}: {
  rewards: Reward[]; points: number; redeeming: string | null; onRedeem: (id: string) => void;
}) {
  const { t } = useTranslation()
  return (
    <div>
      <header className="mb-8 animate-fade-in motion-reduce:animate-none">
        <p className="eyebrow block mb-2">{t('dashboard.rewards.eyebrow')}</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">
          {t('dashboard.rewards.titleStart')} <span className="text-[#C9A227]">{t('dashboard.rewards.titleAccent')}</span>
        </h2>
        <p className="text-gray-500 mt-2">{t('dashboard.rewards.have')} <span className="text-[#A07C12] font-semibold tabular-nums">{t('dashboard.pts', { count: points })}</span>.</p>
      </header>

      {rewards.length === 0 ? (
        <div className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 rounded-3xl p-12 text-center shadow-sm">
          <Gift className="w-10 h-10 text-[#C9A227]/40 mx-auto mb-3" />
          <p className="text-gray-500">{t('dashboard.rewards.empty')}</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {rewards.map((reward, idx) => {
            const canAfford = points >= reward.points_required
            const isRedeeming = redeeming === reward.id
            return (
              <article
                key={reward.id}
                style={{ animationDelay: `${idx * 60}ms` }}
                className={`animate-fade-in motion-reduce:animate-none bg-white border rounded-2xl p-6 transition-all flex flex-col shadow-sm ${
                  canAfford ? 'border-[#C9A227]/40 hover:border-[#C9A227]' : 'border-[#0D1B2A]/10 opacity-60'
                }`}
              >
                <div className="w-11 h-11 bg-[#C9A227]/10 rounded-full flex items-center justify-center mb-4">
                  <Gift className="w-5 h-5 text-[#C9A227]" />
                </div>
                <h3 className="font-display font-bold text-[#0D1B2A] text-lg mb-1">{reward.name}</h3>
                <p className="text-gray-500 text-sm mb-5 flex-grow">{reward.description}</p>
                <div className="flex items-center justify-between">
                  <span className="text-[#A07C12] font-bold tabular-nums">{t('dashboard.pts', { count: reward.points_required })}</span>
                  <button
                    onClick={() => onRedeem(reward.id)}
                    disabled={!canAfford || isRedeeming}
                    className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                      canAfford
                        ? 'bg-[#C9A227] text-[#0D1B2A] hover:glow-gold'
                        : 'bg-[#0D1B2A]/5 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {isRedeeming ? '…' : canAfford ? t('dashboard.rewards.redeem') : t('dashboard.rewards.notEnough')}
                  </button>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ============ Compte ============ */

function AccountPane({
  user, uploading, fileRef, onAvatarChange, onSaveProfile, onLogout,
}: {
  user: UserData | null; uploading: boolean; fileRef: React.RefObject<HTMLInputElement>; onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onSaveProfile: (data: Record<string, unknown>) => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState({
    first_name: '', last_name: '', phone_number: '', address_line1: '',
    address_line2: '', city: '', postal_code: '', country: '', language_preference: 'fr',
    newsletter_subscribed: true,
  })
  const [saving, setSaving] = useState(false)
  const [passForm, setPassForm] = useState({ old_password: '', new_password: '', new_password_confirm: '' })
  const [changingPass, setChangingPass] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirm, setDeleteConfirm] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [resending, setResending] = useState(false)
  const [emailForm, setEmailForm] = useState({ email: '', password: '' })
  const [changingEmail, setChangingEmail] = useState(false)
  const [emailChangeSent, setEmailChangeSent] = useState(false)

  const handleResendVerification = async () => {
    if (!user?.email) return
    setResending(true)
    try {
      await authService.resendVerification(user.email)
      toast.success(t('dashboard.account.resent'))
    } catch (e) {
      toast.error(getApiError(e, t('dashboard.account.sendError')))
    } finally {
      setResending(false)
    }
  }

  useEffect(() => {
    if (user) {
      setForm({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        phone_number: user.phone_number || '',
        address_line1: user.address_line1 || '',
        address_line2: user.address_line2 || '',
        city: user.city || '',
        postal_code: user.postal_code || '',
        country: user.country || '',
        language_preference: user.language_preference || 'fr',
        newsletter_subscribed: !!user.newsletter_subscribed,
      })
    }
  }, [user])

  const setField = <K extends keyof typeof form>(key: K, value: typeof form[K]) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSaveProfile({ ...form })
    } finally {
      setSaving(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (passForm.new_password.length < 8) { toast.error(t('dashboard.account.passwordShort')); return }
    if (passForm.new_password !== passForm.new_password_confirm) { toast.error(t('auth.errors.mismatch')); return }
    setChangingPass(true)
    try {
      await authService.changePassword(passForm)
      toast.success(t('dashboard.account.passwordChanged'))
      setPassForm({ old_password: '', new_password: '', new_password_confirm: '' })
    } catch (e) { toast.error(getApiError(e, t('dashboard.account.passwordError'))) }
    finally { setChangingPass(false) }
  }

  const handleChangeEmail = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!emailForm.email.trim() || !emailForm.password) return
    setChangingEmail(true)
    try {
      const res = await authService.changeEmail({ email: emailForm.email.trim(), password: emailForm.password })
      setEmailChangeSent(true)
      toast.success(res.message || t('dashboard.account.emailSent'))
      setEmailForm({ email: '', password: '' })
    } catch (e) {
      toast.error(getApiError(e, t('dashboard.account.emailError')))
    } finally {
      setChangingEmail(false)
    }
  }

  const handleDeleteAccount = async () => {
    const deleteWord = t('dashboard.account.deleteWord')
    if (deleteConfirm.trim().toLowerCase() !== deleteWord) { toast.error(t('dashboard.account.typeToConfirm', { word: deleteWord })); return }
    setDeleting(true)
    try {
      await authService.deleteAccount()
      toast.success(t('dashboard.account.deleted'))
      await onLogout()
    } catch (e) { toast.error(getApiError(e, t('dashboard.account.deleteError'))) }
    finally { setDeleting(false) }
  }

  const inputClass = "w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-[#0D1B2A] placeholder-gray-400 focus:outline-none focus:border-[#C9A227]"

  return (
    <div className="space-y-6 animate-fade-in motion-reduce:animate-none">
      <header>
        <p className="eyebrow block mb-2">{t('dashboard.account.eyebrow')}</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">{t('dashboard.account.title')}</h2>
        <p className="text-gray-500 mt-2">{t('dashboard.account.subtitle')}</p>
      </header>

      <div className="grid md:grid-cols-[auto_1fr] gap-8 items-start">
        {/* Avatar */}
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-8 flex flex-col items-center text-center shadow-sm">
          <div className="relative group cursor-pointer mb-4" onClick={() => fileRef.current?.click()}>
            {user?.avatar ? (
              <img src={user.avatar} alt={user.full_name || user.email} className="w-28 h-28 rounded-full object-cover border-4 border-[#C9A227]/30" />
            ) : (
              <div className="w-28 h-28 rounded-full bg-[#C9A227]/10 border-4 border-[#C9A227]/30 flex items-center justify-center">
                <UserCircle className="w-14 h-14 text-[#C9A227]" />
              </div>
            )}
            <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
              <Camera className="w-7 h-7 text-white" />
            </div>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onAvatarChange} disabled={uploading} />
          <p className="text-sm font-semibold text-[#0D1B2A]">{user?.full_name && user.full_name !== user.email ? user.full_name : `${user?.first_name || ''} ${user?.last_name || ''}`.trim() || user?.email}</p>
          <p className="text-xs text-gray-400 mt-1">{uploading ? t('dashboard.account.uploading') : t('dashboard.account.changePhoto')}</p>
          <div className="w-full mt-5 pt-5 border-t border-[#0D1B2A]/5 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">{t('dashboard.account.emailVerified')}</span>
              {user?.is_verified
                ? <span className="text-emerald-600 font-semibold flex items-center gap-1"><Check className="w-4 h-4" /> {t('dashboard.account.verified')}</span>
                : <span className="text-red-500">{t('dashboard.account.notVerified')}</span>}
            </div>
            {!user?.is_verified && (
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={resending}
                className="w-full mt-3 px-4 py-2.5 bg-[#C9A227]/10 border border-[#C9A227]/30 text-[#A07C12] rounded-xl text-sm font-semibold hover:bg-[#C9A227]/20 transition-all disabled:opacity-50"
              >
                {resending ? t('dashboard.account.uploading') : t('dashboard.account.resend')}
              </button>
            )}
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">{t('dashboard.account.tier')}</span>
              <span className="text-[#A07C12] font-semibold">{tierLabel(user?.loyalty_tier)}</span>
            </div>
          </div>
        </div>

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="bg-white border border-[#C9A227]/20 rounded-2xl p-8 shadow-sm space-y-6">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.firstName')}</label>
              <input value={form.first_name} onChange={e => setField('first_name', e.target.value)} placeholder={t('dashboard.account.firstNamePh')} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.lastName')}</label>
              <input value={form.last_name} onChange={e => setField('last_name', e.target.value)} placeholder={t('dashboard.account.lastNamePh')} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.phone')}</label>
              <input value={form.phone_number} onChange={e => setField('phone_number', e.target.value)} placeholder="+229..." className={inputClass} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.country')}</label>
              <input value={form.country} onChange={e => setField('country', e.target.value)} placeholder={t('dashboard.account.countryPh')} className={inputClass} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.city')}</label>
              <input value={form.city} onChange={e => setField('city', e.target.value)} placeholder="Cotonou" className={inputClass} />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.postalCode')}</label>
              <input value={form.postal_code} onChange={e => setField('postal_code', e.target.value)} placeholder={t('dashboard.account.postalCode')} className={inputClass} />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.address')}</label>
              <input value={form.address_line1} onChange={e => setField('address_line1', e.target.value)} placeholder={t('dashboard.account.addressPh')} className={inputClass} />
            </div>
            <div className="sm:col-span-2 space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.address2')}</label>
              <input value={form.address_line2} onChange={e => setField('address_line2', e.target.value)} placeholder={t('dashboard.account.address2Ph')} className={inputClass} />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.language')}</label>
              <select value={form.language_preference} onChange={e => setField('language_preference', e.target.value)} className={inputClass}>
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </div>
            <label className="flex items-center gap-2 sm:pt-6 cursor-pointer">
              <input type="checkbox" checked={form.newsletter_subscribed} onChange={e => setField('newsletter_subscribed', e.target.checked)}
                className="w-4 h-4 accent-[#C9A227]" />
              <span className="text-sm text-[#0D1B2A]/80">{t('dashboard.account.newsletter')}</span>
            </label>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" disabled={saving}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all disabled:opacity-50">
              <Save className="w-4 h-4" /> {saving ? t('dashboard.account.saving') : t('dashboard.account.save')}
            </button>
            <button
              type="button"
              onClick={() => document.getElementById('securite-compte')?.scrollIntoView({ behavior: 'smooth' })}
              className="inline-flex items-center gap-2 px-5 py-3 border border-[#C9A227]/40 text-[#A07C12] rounded-full font-semibold text-sm hover:bg-[#C9A227]/10 transition-all"
            >
              <Shield className="w-4 h-4" /> {t('dashboard.account.manageSecurity')}
            </button>
          </div>
        </form>
      </div>

      {/* ==== Sécurité du compte ==== */}
      <div id="securite-compte" className="bg-white border border-[#C9A227]/20 rounded-2xl p-8 shadow-sm scroll-mt-24">
        <h3 className="font-display text-2xl font-bold text-[#0D1B2A] mb-2 flex items-center gap-2"><Shield className="w-5 h-5 text-[#C9A227]" /> {t('dashboard.account.securityTitle')}</h3>
        <p className="text-gray-500 text-sm mb-6">{t('dashboard.account.securityText')}</p>

        <form onSubmit={handleChangePassword} className="grid sm:grid-cols-3 gap-4 items-end max-w-4xl">
          <div className="space-y-1">
            <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.currentPassword')}</label>
            <input type="password" value={passForm.old_password} onChange={e => setPassForm(prev => ({ ...prev, old_password: e.target.value }))} placeholder="••••••••" className={inputClass} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.newPassword')}</label>
            <input type="password" value={passForm.new_password} onChange={e => setPassForm(prev => ({ ...prev, new_password: e.target.value }))} placeholder={t('dashboard.account.newPasswordPh')} className={inputClass} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.confirmation')}</label>
            <input type="password" value={passForm.new_password_confirm} onChange={e => setPassForm(prev => ({ ...prev, new_password_confirm: e.target.value }))} placeholder={t('dashboard.account.confirmationPh')} className={inputClass} />
          </div>
          <div className="sm:col-span-3">
            <button type="submit" disabled={changingPass || !passForm.old_password || !passForm.new_password}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#0D1B2A] text-[#C9A227] rounded-full font-semibold hover:bg-[#16283c] transition-all disabled:opacity-50">
              <KeyRound className="w-4 h-4" /> {changingPass ? t('dashboard.account.changing') : t('dashboard.account.changePassword')}
            </button>
          </div>
        </form>

        {/* Changement d'adresse email */}
        <div className="mt-8 max-w-4xl">
          <h4 className="text-[#0D1B2A] font-bold flex items-center gap-2 mb-1"><Mail className="w-5 h-5 text-[#C9A227]" /> {t('dashboard.account.emailTitle')}</h4>
          <p className="text-gray-500 text-sm mb-4">
            {t('dashboard.account.currentEmail')} <span className="font-semibold text-[#0D1B2A]">{user?.email}</span>. {t('dashboard.account.emailHint')}
          </p>
          {emailChangeSent ? (
            <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700 flex items-center gap-2">
              <Check className="w-4 h-4 flex-shrink-0" />
              {t('dashboard.account.emailSentText')}
            </div>
          ) : (
            <form onSubmit={handleChangeEmail} className="grid sm:grid-cols-3 gap-4 items-end">
              <div className="space-y-1">
                <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.newEmail')}</label>
                <input type="email" value={emailForm.email} onChange={e => setEmailForm(prev => ({ ...prev, email: e.target.value }))} placeholder={t('dashboard.account.newEmailPh')} className={inputClass} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-gray-500 font-medium">{t('dashboard.account.currentPassword')}</label>
                <input type="password" value={emailForm.password} onChange={e => setEmailForm(prev => ({ ...prev, password: e.target.value }))} placeholder="••••••••" className={inputClass} />
              </div>
              <button type="submit" disabled={changingEmail || !emailForm.email.trim() || !emailForm.password}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#0D1B2A] text-[#C9A227] rounded-full font-semibold hover:bg-[#16283c] transition-all disabled:opacity-50">
                <Mail className="w-4 h-4" /> {changingEmail ? t('dashboard.account.sending') : t('dashboard.account.changeEmail')}
              </button>
            </form>
          )}
        </div>

        {/* Zone danger */}
        <div className="mt-8 p-6 border border-red-200 bg-red-50/50 rounded-2xl max-w-4xl">
          <h4 className="text-red-600 font-bold flex items-center gap-2 mb-1"><AlertTriangle className="w-5 h-5" /> {t('dashboard.account.dangerTitle')}</h4>
          <p className="text-gray-600 text-sm mb-4">{t('dashboard.account.dangerText')}</p>
          {!deleteOpen ? (
            <button type="button" onClick={() => setDeleteOpen(true)} className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-full font-semibold text-sm hover:bg-red-700 transition-colors">
              <Trash2 className="w-4 h-4" /> {t('dashboard.account.deleteAccount')}
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-gray-700 text-sm">{t('dashboard.account.typeBefore')} <span className="font-semibold text-red-600">{t('dashboard.account.deleteWord')}</span> {t('dashboard.account.typeAfter')}</p>
              <input value={deleteConfirm} onChange={e => setDeleteConfirm(e.target.value)} placeholder={t('dashboard.account.deleteWord')} className="w-full max-w-sm px-4 py-2.5 bg-white border border-red-300 rounded-xl text-[#0D1B2A] focus:outline-none focus:border-red-500" />
              <div className="flex gap-3">
                <button type="button" onClick={handleDeleteAccount} disabled={deleting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-full font-semibold text-sm hover:bg-red-700 transition-colors disabled:opacity-50">
                  <Trash2 className="w-4 h-4" /> {deleting ? t('dashboard.account.deleting') : t('dashboard.account.confirmDelete')}
                </button>
                <button type="button" onClick={() => { setDeleteOpen(false); setDeleteConfirm('') }} className="px-5 py-2.5 border border-gray-300 text-gray-600 rounded-full font-semibold text-sm hover:bg-gray-100 transition-colors">
                  {t('common.cancel')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
