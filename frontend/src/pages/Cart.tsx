import { Link } from 'react-router-dom'
import { Trash2, ShoppingBag, ArrowRight, Sparkles } from 'lucide-react'
import { useCart } from '../hooks/useCart'
import { formatEUR } from '../lib/format'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

export default function Cart() {
  const { items, removeItem, clearCart, totalPrice } = useCart()
  const { t } = useTranslation()

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-white py-20">
        <div className="container mx-auto px-4 text-center">
          <ShoppingBag className="w-20 h-20 text-[#C9A227]/50 mx-auto mb-6" />
          <h1 className="text-4xl font-bold text-gray-900 mb-4">{t('cart.empty')}</h1>
          <p className="text-gray-500 mb-8">{t('cart.emptyText')}</p>
          <Link to="/" className="inline-flex items-center gap-2 px-8 py-4 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
            {t('cart.explore')} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-white py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-4xl font-bold text-gray-900">{t('cart.title')}</h1>
          <button onClick={() => { clearCart(); toast.success(t('cart.cleared')); }} className="text-red-400 hover:text-red-500 font-semibold text-sm">{t('cart.clear')}</button>
        </div>

        <div className="space-y-4 mb-8">
          {items.map((item) => (
            <div key={item.productId} className="p-6 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl flex items-center gap-6">
              <div className="w-20 h-20 bg-[#C9A227]/10 rounded-xl flex items-center justify-center flex-shrink-0">
                {item.image ? <img loading="lazy" src={item.image} alt={item.title} className="w-full h-full object-cover rounded-xl" /> : <Sparkles className="w-8 h-8 text-[#C9A227]/50" />}
              </div>
              <div className="flex-grow">
                <h3 className="text-lg font-bold text-gray-900 mb-1">{item.title}</h3>
                <div className="text-[#C9A227] font-bold">{formatEUR(item.price)} × {item.quantity}</div>
              </div>
              <button onClick={() => { removeItem(item.productId); toast.success(t('cart.removed')); }} aria-label={t('cart.remove', { title: item.title })} className="p-3 bg-red-500/10 hover:bg-red-500/20 rounded-xl transition-colors">
                <Trash2 className="w-4 h-4 text-red-400" />
              </button>
            </div>
          ))}
        </div>

        <div className="p-6 bg-gradient-to-br from-[#C9A227]/10 to-transparent border border-[#C9A227]/30 rounded-2xl">
          <div className="flex items-center justify-between mb-6">
            <span className="text-xl font-bold text-gray-900">{t('cart.total')}</span>
            <span className="text-3xl font-bold text-[#C9A227]">{formatEUR(totalPrice)}</span>
          </div>
          <Link to="/paiement" className="w-full flex items-center justify-center gap-2 px-8 py-4 bg-[#C9A227] text-[#0D1B2A] rounded-full font-bold hover:glow-gold transition-all">
            {t('cart.checkout', { count: items.length })} <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  )
}
