import React, { useState, useEffect, useRef, useId } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Library, Coins, Gift, UserCircle, Download, ArrowRight,
  Camera, TrendingUp, Check, Medal, Sparkles, Shield, FileText, Clock, LogOut,
} from 'lucide-react'
import { authService, orderService, loyaltyService } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'

interface UserData {
  id: string; email: string; first_name: string; last_name: string; full_name: string;
  avatar?: string; loyalty_points: number; loyalty_tier: string; total_purchases: number;
  date_joined: string; is_verified: boolean; newsletter_subscribed: boolean;
}

interface Purchase { order_number: string; product_id: string; product_title: string; product_image: string | null; price: number; purchased_at: string; is_downloadable: boolean; }

interface LoyaltyData { total_points: number; lifetime_earned: number; lifetime_redeemed: number; tier: string; next_tier: string | null; progress_to_next_tier: number; available_rewards: Reward[]; }

interface Reward { id: string; name: string; description: string; points_required: number; image?: string; stock: number; is_active: boolean; }

interface Transaction { id: string; points: number; transaction_type: 'earned' | 'redeemed'; description: string; created_at: string; }

type Tab = 'apercu' | 'bibliotheque' | 'fidelite' | 'recompenses' | 'compte'

const NAV: Array<{ key: Tab; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'apercu', label: 'Aperçu', icon: LayoutDashboard },
  { key: 'bibliotheque', label: 'Bibliothèque', icon: Library },
  { key: 'fidelite', label: 'Fidélité', icon: Coins },
  { key: 'recompenses', label: 'Récompenses', icon: Gift },
  { key: 'compte', label: 'Compte', icon: UserCircle },
]

const TIERS = [
  { key: 'bronze', label: 'Bronze', threshold: 0 },
  { key: 'silver', label: 'Argent', threshold: 200 },
  { key: 'gold', label: 'Or', threshold: 500 },
  { key: 'platinum', label: 'Platine', threshold: 1000 },
]

const tierLabel = (key?: string | null) => TIERS.find(t => t.key === key)?.label || 'Bronze'

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })

export default function Dashboard() {
  const [user, setUser] = useState<UserData | null>(null)
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [loyalty, setLoyalty] = useState<LoyaltyData | null>(null)
  const [rewards, setRewards] = useState<Reward[]>([])
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [redeeming, setRedeeming] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<Tab>('apercu')
  const fileRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const { user: authUser, loading: authLoading, uploadAvatar, logout } = useAuth()

  useEffect(() => { loadData() }, [])

  useEffect(() => {
    if (!authLoading && !authUser) {
      navigate('/connexion', { replace: true })
    }
  }, [authLoading, authUser, navigate])

  const loadData = async () => {
    try {
      const [profile, purchasesData, loyaltyData, rewardsData, txData] = await Promise.all([
        authService.getProfile(),
        orderService.getPurchases().catch(() => ({ purchases: [] })),
        loyaltyService.getSummary().catch(() => null),
        loyaltyService.getRewards().catch(() => []),
        loyaltyService.getTransactions().catch(() => []),
      ])
      setUser(profile)
      setPurchases(purchasesData.purchases || [])
      setLoyalty(loyaltyData)
      setRewards(Array.isArray(rewardsData) ? rewardsData : rewardsData.results || [])
      setTransactions(Array.isArray(txData) ? txData : txData.results || [])
    } catch {
      toast.error('Erreur lors du chargement des données')
    } finally {
      setLoading(false)
    }
  }

  const handleRedeem = async (rewardId: string) => {
    setRedeeming(rewardId)
    try {
      const result = await loyaltyService.redeemReward(rewardId)
      toast.success(result.message || 'Récompense échangée !')
      loadData()
    } catch {
      toast.error('Erreur lors de l\'échange')
    } finally {
      setRedeeming(null)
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
      toast.success('Photo de profil mise à jour !')
    } catch {
      toast.error("Erreur lors du téléchargement de l'avatar")
    } finally {
      setUploading(false)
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
      toast.success('Téléchargement lancé !')
    } catch {
      toast.error('Erreur lors du téléchargement du fichier')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF7EF] flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" />
      </div>
    )
  }

  const firstName = user?.first_name || user?.full_name?.split(' ')[0] || 'bienvenue'

  return (
    <div className="min-h-screen bg-[#FBF7EF] text-[#0D1B2A]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14">

        {/* En-tête */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 animate-fade-in motion-reduce:animate-none">
          <div>
            <p className="eyebrow block mb-3">Mon espace · Tatlight</p>
            <h1 className="font-display text-4xl md:text-5xl font-bold text-[#0D1B2A]">
              Bonjour, <span className="text-[#C9A227]">{firstName}</span>
            </h1>
            <p className="text-gray-500 mt-3">{user?.email}</p>
          </div>
          <div className="flex items-center gap-3 px-5 py-3 rounded-2xl border border-[#C9A227]/30 bg-[#C9A227]/10">
            <Medal className="w-6 h-6 text-[#C9A227]" />
            <div>
              <p className="text-[#A07C12] text-[11px] uppercase tracking-[0.18em]">Niveau</p>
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
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid lg:grid-cols-[220px_1fr] gap-10">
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
                  {item.label}
                </button>
              ))}
              <button
                onClick={logout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left text-sm font-semibold border border-transparent text-gray-400 hover:text-red-600 hover:bg-red-50 transition-all mt-4"
              >
                <LogOut className="w-4 h-4" />
                Se déconnecter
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
              />
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ============ Blason de fidélité ============ */

function TierCrest({ loyalty }: { loyalty: LoyaltyData | null }) {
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
    const t = setTimeout(() => setAnimated(true), 250)
    return () => clearTimeout(t)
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
          <span className="mt-1 text-gray-500 text-sm tabular-nums">{points} pts</span>
        </div>
      </div>
      <p className="mt-5 text-gray-500 text-sm">
        {isPlatinum
          ? 'Palier maximum atteint. Chapeau !'
          : `Encore ${Math.max(0, pointsFor(loyalty?.next_tier) - points)} pts avant ${tierLabel(loyalty?.next_tier)}`}
      </p>
    </div>
  )
}

function pointsFor(tier: string | null | undefined) {
  return TIERS.find(t => t.key === tier)?.threshold ?? 0
}

function TierLadder({ loyalty }: { loyalty: LoyaltyData | null }) {
  const current = loyalty?.tier || 'bronze'
  const currentIdx = TIERS.findIndex(t => t.key === current)

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <p className="text-[#A07C12] text-[11px] uppercase tracking-[0.18em]">Échelle des paliers</p>
        {loyalty?.next_tier && (
          <p className="text-[#A07C12] text-xs font-semibold">Prochain palier : {tierLabel(loyalty.next_tier)}</p>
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
                    {tier.label}
                  </p>
                  <p className="text-[10px] text-gray-400 tabular-nums">{tier.threshold} pts</p>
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
  const stats = [
    { label: 'Contenus possédés', value: purchases.length, icon: Library },
    { label: 'Crédits fidélité', value: loyalty?.total_points || user?.loyalty_points || 0, icon: Coins },
    { label: 'Points gagnés', value: loyalty?.lifetime_earned || 0, icon: TrendingUp },
    { label: 'Points échangés', value: loyalty?.lifetime_redeemed || 0, icon: Gift },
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
                <Library className="w-4 h-4" /> Ma bibliothèque
              </button>
              <button
                onClick={() => onNavigate('recompenses')}
                className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#C9A227]/40 text-[#A07C12] rounded-full font-semibold text-sm hover:bg-[#C9A227]/10 transition-all"
              >
                <Gift className="w-4 h-4" /> Récompenses
              </button>
            </div>
          </div>
        </div>
        <div className="mt-10 bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <TierLadder loyalty={loyalty} />
        </div>
      </section>

      {/* Activité récente + derniers contenus */}
      <section className="grid lg:grid-cols-2 gap-6">
        <div className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-xl font-bold text-[#0D1B2A]">Activité récente</h2>
            <button
              onClick={() => onNavigate('fidelite')}
              className="text-[#A07C12] text-sm font-semibold hover:text-[#C9A227] transition-colors"
            >
              Tout voir
            </button>
          </div>
          {transactions.length === 0 ? (
            <p className="text-gray-400 text-sm py-6 text-center">
              Aucune activité pour l'instant. Vos points s'afficheront ici.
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
            <h2 className="font-display text-xl font-bold text-[#0D1B2A]">Derniers contenus</h2>
            <button
              onClick={() => onNavigate('bibliotheque')}
              className="text-[#A07C12] text-sm font-semibold hover:text-[#C9A227] transition-colors"
            >
              Tout voir
            </button>
          </div>
          {purchases.length === 0 ? (
            <div className="text-center py-6">
              <FileText className="w-10 h-10 text-[#C9A227]/40 mx-auto mb-3" />
              <p className="text-gray-500 text-sm mb-4">Votre bibliothèque attend son premier contenu.</p>
              <Link to="/" className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold text-sm hover:glow-gold transition-all">
                Explorer la boutique <ArrowRight className="w-4 h-4" />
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
                  <span className="text-[#A07C12] font-semibold text-sm tabular-nums">{p.price}€</span>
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
  if (purchases.length === 0) {
    return (
      <div className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 rounded-3xl p-12 text-center shadow-sm">
        <div className="w-16 h-16 bg-[#C9A227]/10 rounded-full flex items-center justify-center mx-auto mb-5">
          <Library className="w-8 h-8 text-[#C9A227]" />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#0D1B2A] mb-2">Votre bibliothèque est vide</h2>
        <p className="text-gray-500 mb-6">Découvrez nos contenus premium et commencez votre voyage.</p>
        <Link to="/" className="inline-flex items-center gap-2 px-7 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
          Explorer les contenus <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    )
  }

  return (
    <div>
      <header className="mb-8 animate-fade-in motion-reduce:animate-none">
        <p className="eyebrow block mb-2">Bibliothèque</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">
          Vos contenus <span className="text-[#C9A227]">possédés</span>
        </h2>
        <p className="text-gray-500 mt-2">{purchases.length} contenu{purchases.length > 1 ? 's' : ''} à portée de main</p>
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
                {purchase.price}€
              </span>
            </div>
            <div className="p-5">
              <h3 className="font-display font-bold text-[#0D1B2A] text-lg mb-1 truncate">{purchase.product_title}</h3>
              <p className="text-gray-400 text-sm mb-4 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" /> Acheté le {formatDate(purchase.purchased_at)}
              </p>
              <div className="flex flex-wrap gap-3">
                {purchase.is_downloadable && (
                  <button
                    onClick={() => onDownload(purchase)}
                    className="inline-flex items-center gap-2 px-5 py-2 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold text-sm hover:glow-gold transition-all"
                  >
                    <Download className="w-4 h-4" /> Télécharger
                  </button>
                )}
                <Link
                  to={`/produit/${purchase.product_id}`}
                  className="inline-flex items-center gap-2 px-5 py-2 border border-[#C9A227]/40 text-[#A07C12] rounded-full font-semibold text-sm hover:bg-[#C9A227]/10 transition-all"
                >
                  Voir le produit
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
  return (
    <div className="space-y-8">
      <header className="animate-fade-in motion-reduce:animate-none">
        <p className="eyebrow block mb-2">Fidélité</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">
          Votre <span className="text-[#C9A227]">or</span> accumulé
        </h2>
      </header>

      <div className="grid md:grid-cols-3 gap-4 animate-fade-in motion-reduce:animate-none">
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <p className="text-gray-500 text-sm mb-1">Solde disponible</p>
          <p className="font-display font-bold text-3xl text-[#C9A227] tabular-nums">{loyalty?.total_points ?? 0}</p>
          <p className="text-gray-400 text-xs mt-2">pts</p>
        </div>
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <p className="text-gray-500 text-sm mb-1">Gagnés au total</p>
          <p className="font-display font-bold text-3xl text-[#0D1B2A] tabular-nums">{loyalty?.lifetime_earned ?? 0}</p>
          <p className="text-gray-400 text-xs mt-2">pts</p>
        </div>
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm">
          <p className="text-gray-500 text-sm mb-1">Échangés au total</p>
          <p className="font-display font-bold text-3xl text-[#0D1B2A] tabular-nums">{loyalty?.lifetime_redeemed ?? 0}</p>
          <p className="text-gray-400 text-xs mt-2">pts</p>
        </div>
      </div>

      <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-6 shadow-sm animate-fade-in motion-reduce:animate-none">
        <h3 className="font-display font-bold text-[#0D1B2A] mb-5">Historique des points</h3>
        {transactions.length === 0 ? (
          <p className="text-gray-400 text-sm text-center py-6">
            Aucun mouvement de points pour le moment. Vos achats créditeront automatiquement votre compte.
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
  return (
    <div>
      <header className="mb-8 animate-fade-in motion-reduce:animate-none">
        <p className="eyebrow block mb-2">Récompenses</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">
          Échangez vos <span className="text-[#C9A227]">points</span>
        </h2>
        <p className="text-gray-500 mt-2">Vous disposez de <span className="text-[#A07C12] font-semibold tabular-nums">{points} pts</span>.</p>
      </header>

      {rewards.length === 0 ? (
        <div className="animate-fade-in motion-reduce:animate-none bg-white border border-[#C9A227]/20 rounded-3xl p-12 text-center shadow-sm">
          <Gift className="w-10 h-10 text-[#C9A227]/40 mx-auto mb-3" />
          <p className="text-gray-500">Aucune récompense disponible pour le moment. Revenez bientôt.</p>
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
                  <span className="text-[#A07C12] font-bold tabular-nums">{reward.points_required} pts</span>
                  <button
                    onClick={() => onRedeem(reward.id)}
                    disabled={!canAfford || isRedeeming}
                    className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
                      canAfford
                        ? 'bg-[#C9A227] text-[#0D1B2A] hover:glow-gold'
                        : 'bg-[#0D1B2A]/5 text-gray-400 cursor-not-allowed'
                    }`}
                  >
                    {isRedeeming ? '…' : canAfford ? 'Échanger' : 'Points insuffisants'}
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
  user, uploading, fileRef, onAvatarChange,
}: {
  user: UserData | null; uploading: boolean; fileRef: React.RefObject<HTMLInputElement | null>; onAvatarChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <div className="space-y-6 animate-fade-in motion-reduce:animate-none">
      <header>
        <p className="eyebrow block mb-2">Compte</p>
        <h2 className="font-display text-3xl font-bold text-[#0D1B2A]">Votre profil</h2>
      </header>

      <div className="grid md:grid-cols-[auto_1fr] gap-8">
        {/* Avatar */}
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-8 flex flex-col items-center text-center self-start shadow-sm">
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
          <p className="text-sm font-semibold text-[#0D1B2A]">{user?.full_name || user?.email}</p>
          <p className="text-xs text-gray-400 mt-1">{uploading ? 'Envoi en cours…' : 'Cliquez sur la photo pour la changer'}</p>
        </div>

        {/* Infos */}
        <div className="bg-white border border-[#C9A227]/20 rounded-2xl p-8 shadow-sm">
          <h3 className="font-display font-bold text-[#0D1B2A] mb-5">Informations</h3>
          <dl className="space-y-0">
            <div className="flex items-center justify-between gap-4 py-3 border-b border-[#0D1B2A]/5">
              <dt className="text-gray-500 text-sm">Email</dt>
              <dd className="text-sm text-[#0D1B2A]/85">{user?.email}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3 border-b border-[#0D1B2A]/5">
              <dt className="text-gray-500 text-sm">Membre depuis</dt>
              <dd className="text-sm text-[#0D1B2A]/85">{user?.date_joined ? formatDate(user.date_joined) : '-'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3 border-b border-[#0D1B2A]/5">
              <dt className="text-gray-500 text-sm">Email vérifié</dt>
              <dd className="text-sm">
                {user?.is_verified
                  ? <span className="text-emerald-600 font-semibold flex items-center gap-1.5"><Check className="w-4 h-4" /> Vérifié</span>
                  : <span className="text-red-500">Non vérifié</span>}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3 border-b border-[#0D1B2A]/5">
              <dt className="text-gray-500 text-sm">Newsletter</dt>
              <dd className="text-sm text-[#0D1B2A]/85">{user?.newsletter_subscribed ? 'Abonné' : 'Désabonné'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-gray-500 text-sm">Niveau de fidélité</dt>
              <dd className="text-sm text-[#A07C12] font-semibold">{tierLabel(user?.loyalty_tier)}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap gap-3 mt-6 pt-2">
            <Link
              to="/securite"
              className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#C9A227]/40 text-[#A07C12] rounded-full font-semibold text-sm hover:bg-[#C9A227]/10 transition-all"
            >
              <Shield className="w-4 h-4" /> Gérer la sécurité
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#0D1B2A]/15 text-gray-500 rounded-full font-semibold text-sm hover:bg-[#0D1B2A]/5 transition-all"
            >
              Retour à l'accueil
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
