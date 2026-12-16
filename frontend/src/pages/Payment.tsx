import React, { useState, useEffect } from "react"

import { useParams, Link, useNavigate, useLocation } from 'react-router-dom'
import {Smartphone, Lock, Check, Download, ArrowRight, ShieldCheck, Sparkles, Gift, Tag, RefreshCw, User} from 'lucide-react'
import { productService, orderService, getApiError } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { formatEUR, formatXOF } from '../lib/format'

interface ProductData { id: string; title: string; price: string; image?: string; }

interface Line { id: string; title: string; price: number; image?: string; quantity: number; }

const XOF_PER_EUR = 655.957

// Logos officiels des services de paiement (fichiers locaux dans /images/payments)
const PAYMENT_MODES = [
  { id: 'mtn_open', label: 'MTN Mobile Money', desc: 'MTN MoMo', logo: '/images/payments/mtn.webp', logoClass: 'h-6 w-auto' },
  { id: 'moov_open', label: 'Moov Money', desc: 'Moov Flooz', logo: '/images/payments/moov-flooz.webp', logoClass: 'h-7 w-auto' },
  { id: 'celtiis_open', label: 'Celtiis', desc: 'Celtiis', logo: '/images/payments/celtiis.svg', logoClass: 'h-7 w-auto' },
  { id: 'card', label: 'card', desc: 'Visa, Mastercard', logos: ['/images/payments/visa.svg', '/images/payments/mastercard.svg'], logoClass: 'h-5 w-auto' },
]

export default function Payment() {
  const { id } = useParams()
  const { t, i18n } = useTranslation()
  const { user, loading: authLoading } = useAuth()
  const { items } = useCart()
  const navigate = useNavigate()
  const location = useLocation()
  const [buyProduct, setBuyProduct] = useState<ProductData | null>(null)
  const [loading, setLoading] = useState(!!id)
  const [processing, setProcessing] = useState(false)
  const [paymentMode, setPaymentMode] = useState('mtn_open')
  const [couponCode, setCouponCode] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; percent?: number } | null>(null)
  const [checkingCoupon, setCheckingCoupon] = useState(false)
  const [billingName, setBillingName] = useState('')
  const [billingPhone, setBillingPhone] = useState('')

  // Pré-remplit la facturation depuis le profil
  useEffect(() => {
    if (!user) return
    setBillingName(prev => prev || (user.full_name && user.full_name !== user.email
      ? user.full_name
      : `${user.first_name || ''} ${user.last_name || ''}`.trim()))
    setBillingPhone(prev => prev || user.phone_number || '')
  }, [user])

  const isBuyNow = !!id

  // Garde : il faut être connecté pour payer
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/connexion', { state: { from: location.pathname }, replace: true })
    }
  }, [authLoading, user, navigate, location.pathname])

  // Mode "achat direct" : un seul produit depuis la page produit
  useEffect(() => {
    if (!id) return
    setLoading(true)
    productService.getProduct(id)
      .then((p) => setBuyProduct({ id: p.id, title: p.title, price: p.price, image: p.image }))
      .catch(() => toast.error(t('product.notFound')))
      .finally(() => setLoading(false))
  }, [id, i18n.language, t])

  const lines: Line[] = isBuyNow
    ? (buyProduct ? [{ id: buyProduct.id, title: buyProduct.title, price: Number(buyProduct.price), image: buyProduct.image, quantity: 1 }] : [])
    : items.map(i => ({ id: i.productId, title: i.title, price: Number(i.price), image: i.image, quantity: i.quantity }))

  const total = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const discount = appliedCoupon?.discount ?? 0
  const netTotal = Math.max(0, total - discount)
  const totalXOF = Math.round(netTotal * XOF_PER_EUR)
  const loyaltyPoints = Math.floor(total * 10)

  const handleCheckCoupon = async () => {
    if (!couponCode.trim()) return
    setCheckingCoupon(true)
    try {
      const result = await orderService.validateCoupon(couponCode.trim(), total)
      if (result.valid) {
        const c = result.coupon
        const disc = c.discount_type === 'percent'
          ? Math.round(total * c.discount_percent) / 100
          : Number(c.discount_amount || 0)
        setAppliedCoupon({ code: c.code, discount: Math.min(disc, total), percent: c.discount_type === 'percent' ? c.discount_percent : undefined })
        toast.success(t('payment.couponApplied', { amount: formatEUR(disc) }))
      } else {
        setAppliedCoupon(null)
        toast.error(t('payment.couponInvalid'))
      }
    } catch {
      setAppliedCoupon(null)
      toast.error(t('payment.couponInvalid'))
    } finally {
      setCheckingCoupon(false)
    }
  }

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (lines.length === 0) return
    setProcessing(true)
    try {
      const result = await orderService.fedapayInitialize({
        items: lines.map(l => ({ product: l.id, quantity: l.quantity })),
        billing_email: user?.email || '',
        billing_name: billingName.trim() || undefined,
        billing_phone: billingPhone.trim() || undefined,
        ...(appliedCoupon ? { coupon_code: appliedCoupon.code } : {}),
        payment_mode: paymentMode,
      })
      if (result.payment_url) {
        window.location.href = result.payment_url
      } else {
        toast.error(t('payment.noLink'))
        setProcessing(false)
      }
    } catch (error: unknown) {
      toast.error(getApiError(error, t('payment.initError')))
      setProcessing(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FBF7EF] flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" />
      </div>
    )
  }

  if (lines.length === 0) {
    return (
      <div className="min-h-screen bg-[#FBF7EF] py-20 text-center">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">{t('payment.nothing')}</h1>
        <p className="text-gray-500 mb-6">{t('payment.nothingText')}</p>
        <Link to="/" className="text-[#C9A227] font-semibold hover:underline">{t('product.backHome')}</Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#FBF7EF] py-12">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">{t('payment.title')}</h1>
            <p className="text-gray-500">{t('payment.subtitle')}</p>
          </div>

          <div className="grid lg:grid-cols-2 gap-8">
            <div className="order-2 lg:order-1">
              <div className="p-8 bg-white rounded-3xl border border-[#C9A227]/20 shadow-sm">
                <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-2">
                  <Lock className="w-6 h-6 text-[#C9A227]" /> {t('payment.details')}
                </h2>

                <form onSubmit={handlePayment} className="space-y-6">
                  <div>
                    <div className="text-gray-900 font-semibold mb-3 flex items-center gap-2">
                      <Smartphone className="w-5 h-5 text-[#C9A227]" /> {t('payment.method')}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      {PAYMENT_MODES.map(mode => (
                        <button type="button" key={mode.id} onClick={() => setPaymentMode(mode.id)} aria-pressed={paymentMode === mode.id}
                          className={`flex flex-col gap-2.5 p-4 rounded-2xl border-2 text-left transition-all ${paymentMode === mode.id ? 'border-[#C9A227] bg-[#C9A227]/10 shadow-sm' : 'border-gray-200 bg-white hover:border-[#C9A227]/40'}`}>
                          <div className="h-10 bg-[#FBF7EF] border border-[#C9A227]/15 rounded-xl flex items-center justify-center gap-2 px-2">
                            {mode.logos ? (
                              mode.logos.map(src => (
                                <img key={src} src={src} alt={src.includes("visa") ? "Visa" : "Mastercard"} className="h-5 w-auto object-contain" />
                              ))
                            ) : (
                              <img src={mode.logo} alt={mode.id === 'card' ? t('payment.card') : mode.label} className={`${mode.logoClass} max-w-full object-contain`} />
                            )}
                          </div>
                          <span className="text-gray-900 font-semibold text-sm leading-tight">{mode.id === 'card' ? t('payment.card') : mode.label}</span>
                          <span className="text-gray-500 text-xs">{mode.desc}</span>
                        </button>
                      ))}
                    </div>
                    <p className="text-gray-500 text-sm mt-3">{t('payment.redirect')}</p>
                  </div>

                  <div>
                    <div className="text-gray-900 font-semibold mb-3 flex items-center gap-2">
                      <User className="w-5 h-5 text-[#C9A227]" /> {t('payment.billing')}
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs text-gray-500 font-medium block mb-1" htmlFor="billing-name">{t('payment.fullName')}</label>
                        <input id="billing-name" value={billingName} onChange={e => setBillingName(e.target.value)} placeholder={t('payment.namePlaceholder')} className="w-full px-4 py-3 bg-white border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] transition-colors" />
                      </div>
                      <div>
                        <label className="text-xs text-gray-500 font-medium block mb-1" htmlFor="billing-phone">{t('payment.phone')}</label>
                        <input id="billing-phone" value={billingPhone} onChange={e => setBillingPhone(e.target.value)} placeholder="+229 00 00 00 00" className="w-full px-4 py-3 bg-white border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] transition-colors" />
                      </div>
                    </div>
                    <p className="text-gray-500 text-xs mt-2">{t('payment.phoneHelp')}</p>
                  </div>

                  <div className="p-4 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl">
                    <div className="flex items-center gap-2 mb-3">
                      <Tag className="w-5 h-5 text-[#C9A227]" />
                      <span className="text-gray-900 font-semibold">{t('payment.coupon')}</span>
                    </div>
                    {appliedCoupon ? (
                      <div className="flex items-center justify-between gap-2 p-3 bg-green-50 border border-green-200 rounded-xl">
                        <div className="flex items-center gap-2 text-green-700 text-sm font-semibold">
                          <Check className="w-4 h-4" /> {t('payment.couponActive', { code: appliedCoupon.code })}
                          {appliedCoupon.percent ? ` (-${appliedCoupon.percent}%)` : ` (-${formatEUR(appliedCoupon.discount)})`}
                        </div>
                        <button type="button" onClick={() => { setAppliedCoupon(null); setCouponCode('') }} className="text-gray-400 hover:text-gray-600"><RefreshCw className="w-4 h-4" /></button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input value={couponCode} onChange={e => setCouponCode(e.target.value.toUpperCase())} placeholder={t('payment.couponPlaceholder')} aria-label={t('payment.coupon')}
                          className="flex-grow px-4 py-3 bg-white border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] uppercase" />
                        <button type="button" onClick={handleCheckCoupon} disabled={checkingCoupon || !couponCode.trim()}
                          className="px-5 py-3 bg-[#0D1B2A] text-[#C9A227] rounded-xl font-semibold hover:bg-[#16283c] transition-colors disabled:opacity-50 flex items-center gap-2">
                          {checkingCoupon ? <RefreshCw className="w-4 h-4 animate-spin" /> : t('payment.apply')}
                        </button>
                      </div>
                    )}
                  </div>

                  <button type="submit" disabled={processing} className="w-full flex items-center justify-center gap-2 px-8 py-4 bg-[#C9A227] text-[#0D1B2A] rounded-full font-bold text-lg hover:glow-gold transition-all group disabled:opacity-50">
                    <Smartphone className="w-5 h-5" /> {processing ? t('payment.processing') : t('payment.pay', { amount: formatXOF(totalXOF) })} <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </button>
                  <div className="flex items-center justify-center gap-2 text-gray-500 text-sm"><ShieldCheck className="w-4 h-4" /> {t('payment.secure')}</div>
                </form>
              </div>
            </div>

            <div className="order-1 lg:order-2">
              <div className="p-8 bg-white rounded-3xl border border-[#C9A227]/30 shadow-sm sticky top-24">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">{t('payment.summary')}</h2>
                <div className="space-y-3 mb-6">
                  {lines.map(line => (
                    <div key={line.id} className="p-4 bg-gray-50 rounded-2xl flex gap-4">
                      {line.image ? (
                        <img src={line.image} alt={line.title} className="w-16 h-16 rounded-xl object-cover" />
                      ) : (
                        <div className="w-16 h-16 rounded-xl bg-[#C9A227]/10 flex items-center justify-center"><Sparkles className="w-6 h-6 text-[#C9A227]/50" /></div>
                      )}
                      <div className="flex-grow min-w-0">
                        <h3 className="text-gray-900 font-semibold mb-1 leading-tight truncate">{line.title}</h3>
                        <div className="text-[#C9A227] font-bold">
                          {line.price}€ {line.quantity > 1 && <span className="text-gray-500 text-sm font-normal">× {line.quantity}</span>}
                        </div>
                      </div>
                      {line.quantity > 1 && (
                        <div className="text-gray-900 font-bold self-center">{(line.price * line.quantity).toFixed(2)}€</div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="space-y-3 mb-6 pb-6 border-b border-[#C9A227]/20">
                  <div className="flex items-center justify-between text-gray-600"><span>{t('payment.subtotal')}</span><span className="font-semibold text-gray-900">{formatEUR(total)}</span></div>
                  {discount > 0 && (
                    <div className="flex items-center justify-between text-green-600"><span>{t('payment.discount', { code: appliedCoupon?.code })}</span><span className="font-semibold">-{formatEUR(discount)}</span></div>
                  )}
                  <div className="flex items-center justify-between text-gray-600"><span>{t('payment.charged')}</span><span className="font-semibold text-gray-900 tabular-nums">{formatXOF(totalXOF)}</span></div>
                </div>
                <div className="flex items-center justify-between mb-6">
                  <span className="text-gray-900 text-xl font-bold">{t('cart.total')}</span>
                  <span className="text-[#C9A227] text-3xl font-bold tabular-nums">{formatEUR(netTotal)}</span>
                </div>
                <div className="space-y-3 p-4 bg-[#C9A227]/5 rounded-2xl border border-[#C9A227]/20 mb-6">
                  <div className="flex items-center gap-3 text-gray-700"><Check className="w-5 h-5 text-[#C9A227]" /><span>{t('payment.perks.instant')}</span></div>
                  <div className="flex items-center gap-3 text-gray-700"><Check className="w-5 h-5 text-[#C9A227]" /><span>{t('payment.perks.access')}</span></div>
                  <div className="flex items-center gap-3 text-gray-700"><Check className="w-5 h-5 text-[#C9A227]" /><span>{t('payment.perks.updates')}</span></div>
                  <div className="flex items-center gap-3 text-gray-700"><Check className="w-5 h-5 text-[#C9A227]" /><span>{t('payment.perks.support')}</span></div>
                </div>
                <div className="flex items-center justify-between p-4 bg-gradient-to-r from-[#C9A227]/20 to-[#C9A227]/5 rounded-2xl border border-[#C9A227]/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#C9A227] rounded-full flex items-center justify-center"><Gift className="w-5 h-5 text-[#0D1B2A]" /></div>
                    <div><div className="text-gray-700 text-sm">{t('payment.youEarn')}</div><div className="text-gray-900 font-bold">{t('payment.points', { count: loyaltyPoints })}</div></div>
                  </div>
                </div>
                <div className="mt-6 p-4 bg-gray-50/50 rounded-2xl">
                  <div className="flex items-start gap-3 text-gray-600 text-sm">
                    <Download className="w-5 h-5 text-[#C9A227] flex-shrink-0 mt-0.5" />
                    <p className="leading-relaxed">{t('payment.after')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
