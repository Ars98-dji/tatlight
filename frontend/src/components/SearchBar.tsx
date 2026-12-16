import { useEffect, useRef, useState } from "react"
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Search, TrendingUp, ArrowRight, FileText } from 'lucide-react'
import { productService } from '../services/api'
import { formatEUR } from '../lib/format'

interface Suggestion {
  id: string
  slug: string
  title: string
  price: string
  image?: string
}

interface SearchBarProps {
  /** Appelé avant toute navigation (ex : fermer le menu mobile). */
  onNavigate?: () => void
  /** Positionnement de la liste de suggestions : desktop (absolue) ou mobile (statique). */
  variant?: 'desktop' | 'mobile'
  autoFocus?: boolean
}

/**
 * Barre de recherche avec suggestions live (debounce 300 ms).
 * Recherche réelle côté serveur via /products/search/?q=..., clic sur une
 * suggestion → page produit, Entrée → page catalogue avec ?q=.
 */
export default function SearchBar({ onNavigate, variant = 'desktop', autoFocus }: SearchBarProps) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Suggestion[]>([])
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)
  const latestQueryRef = useRef('')
  const navigate = useNavigate()

  const q = query.trim()

  useEffect(() => {
    latestQueryRef.current = q
    if (q.length < 2) {
      setResults([])
      setOpen(false)
      setLoading(false)
      return
    }
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const data = await productService.searchProducts(q)
        // Garde anti-course : ignore les réponses obsolètes (frappe rapide)
        if (latestQueryRef.current !== q) return
        const list = Array.isArray(data) ? data : (data.results || [])
        setResults(list.slice(0, 6))
        setOpen(true)
      } catch {
        if (latestQueryRef.current === q) setResults([])
      } finally {
        if (latestQueryRef.current === q) setLoading(false)
      }
    }, 300)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  // Fermeture au clic extérieur
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const close = () => {
    setOpen(false)
    setQuery('')
  }

  const goToResults = (e: React.FormEvent) => {
    e.preventDefault()
    if (!q) return
    setOpen(false)
    onNavigate?.()
    navigate(`/categorie/tous?q=${encodeURIComponent(q)}`)
    close()
  }

  const goToProduct = (slug: string) => {
    setOpen(false)
    onNavigate?.()
    close()
    navigate(`/produit/${slug}`)
  }

  const listClass = variant === 'desktop'
    ? "absolute right-0 top-full mt-2 w-80 xl:w-96"
    : "static mt-2 w-full"

  return (
    <div ref={boxRef} className="relative">
      <form onSubmit={goToResults} className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
        <input
          value={query}
          autoFocus={autoFocus}
          onChange={e => setQuery(e.target.value)}
          onFocus={() => { if (results.length > 0) setOpen(true) }}
          onKeyDown={e => { if (e.key === 'Escape') setOpen(false) }}
          placeholder={t('search.placeholder')}
          aria-label={t('search.placeholder')}
          className="w-full pl-9 pr-3 py-2 bg-white/5 border border-[#C9A227]/20 rounded-full text-sm text-white placeholder-white/40 focus:outline-none focus:border-[#C9A227] transition-colors"
        />
        {loading && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-[#C9A227] border-t-transparent rounded-full animate-spin" />
        )}
      </form>

      {open && (
        <div className={`${listClass} z-50 bg-[#0D1B2A] border border-[#C9A227]/30 rounded-2xl shadow-2xl shadow-black/40 overflow-hidden`}>
          {results.length === 0 ? (
            <div className="px-5 py-6 text-center">
              <p className="text-white/70 text-sm">{t('search.none', { q })}</p>
            </div>
          ) : (
            <>
              <ul className="max-h-80 overflow-y-auto">
                {results.map(s => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => goToProduct(s.slug)}
                      className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-[#C9A227]/10 transition-colors group"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[#C9A227]/10 flex items-center justify-center overflow-hidden flex-shrink-0">
                        {s.image ? (
                          <img src={s.image} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <FileText className="w-4 h-4 text-[#C9A227]/60" />
                        )}
                      </div>
                      <div className="flex-grow min-w-0">
                        <p className="text-white/90 text-sm font-medium truncate group-hover:text-[#C9A227] transition-colors">{s.title}</p>
                        <p className="text-[#C9A227]/70 text-xs mt-0.5 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" /> {formatEUR(s.price)}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
              <div className="border-t border-[#C9A227]/20">
                <button
                  type="button"
                  onClick={goToResults}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-[#C9A227]/5 text-[#C9A227] text-sm font-semibold hover:bg-[#C9A227]/15 transition-colors"
                >
                  {t('search.all')} <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
