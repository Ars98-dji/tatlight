import { useState, useEffect, useCallback, useRef } from "react"
import { useParams, useSearchParams, Link } from 'react-router-dom'
import {Filter, Grid, List, Star, TrendingUp, ArrowRight, Search} from 'lucide-react'
import { productService } from '../services/api'
import { formatEUR } from '../lib/format'
import useSeo from '../hooks/useSeo'
import { useTranslation } from 'react-i18next'

interface Product { id: string; title: string; slug: string; short_description: string; price: string; image?: string; sales_count: number; rating: string; rating_count: number; }

const CATEGORY_KEYS = ['ebooks', 'templates', 'formations', 'tous']

const orderingMap: Record<string, string> = {
  popularity: '-sales_count',
  'price-low': 'price',
  'price-high': '-price',
  rating: '-rating',
}

export default function Category() {
  const { type } = useParams()
  const { t, i18n } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const categorySlug = type || 'ebooks'
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [sortBy, setSortBy] = useState('popularity')
  const [search, setSearch] = useState(searchParams.get('q') || '')
  const [debouncedSearch, setDebouncedSearch] = useState(searchParams.get('q') || '')
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const seqRef = useRef(0)
  const pageSize = 12

  const categoryLabel = CATEGORY_KEYS.includes(categorySlug) ? t(`category.titles.${categorySlug}`) : t('category.titles.tous')
  const searching = search.trim().length > 0
  useSeo({
    title: searching ? t('category.resultsFor', { q: search.trim() }) : categoryLabel,
    description: searching
      ? t('category.resultsFor', { q: search.trim() })
      : t('category.seoDescription', { category: categoryLabel }),
    path: `/categorie/${categorySlug}`,
  })

  // Synchronise la recherche avec le paramètre ?q= de l'URL (barre du header)
  useEffect(() => {
    const q = searchParams.get('q') || ''
    setSearch(q)
  }, [searchParams])

  const loadProducts = useCallback((currentPage: number) => {
    const seq = ++seqRef.current
    setLoading(true)
    const params: Record<string, string> = { page: String(currentPage) }
    const q = debouncedSearch.trim()
    if (q) params.search = q
    const ordering = orderingMap[sortBy]
    if (ordering) params.ordering = ordering
    if (categorySlug === 'ebooks') params.type = 'ebook'
    else if (categorySlug === 'templates') params.type = 'template'
    else if (categorySlug === 'formations') params.type = 'formation'
    else if (categorySlug !== 'tous') params['category__slug'] = categorySlug
    productService.getProducts(params).then((data) => {
      // Garde anti-course : seule la réponse la plus récente est appliquée
      if (seq !== seqRef.current) return
      const results = Array.isArray(data) ? data : data.results || []
      setProducts(results)
      setTotalPages(Math.max(1, Math.ceil((data.count ?? results.length) / pageSize)))
    }).catch(() => {
      if (seq === seqRef.current) setProducts([])
    }).finally(() => {
      if (seq === seqRef.current) setLoading(false)
    })
    // i18n.language: the API localises titles, so a language switch must refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categorySlug, debouncedSearch, sortBy, i18n.language])

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), search ? 350 : 0)
    return () => clearTimeout(t)
  }, [search])

  // Garde l'URL en phase avec la recherche locale (?q=)
  useEffect(() => {
    const urlQ = searchParams.get('q') || ''
    if (debouncedSearch !== urlQ) {
      const next = new URLSearchParams(searchParams)
      if (debouncedSearch) next.set('q', debouncedSearch)
      else next.delete('q')
      setSearchParams(next, { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  useEffect(() => {
    setPage(1)
    loadProducts(1)
  }, [categorySlug, debouncedSearch, sortBy, loadProducts])

  useEffect(() => {
    if (page > 1) loadProducts(page)
  }, [page, loadProducts])

  return (
    <div className="min-h-screen bg-white py-12">
      <div className="container mx-auto px-4">
        <div className="mb-8">
          <div className="flex items-center gap-2 text-[#C9A227]/60 text-base mb-4">
            <Link to="/" className="hover:text-[#C9A227] transition-colors">{t('nav.home')}</Link>
            <span>/</span>
            <span className="text-[#C9A227]">{categoryLabel}</span>
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">{searching ? t('category.resultsFor', { q: search.trim() }) : categoryLabel}</h1>
          <p className="text-gray-500 text-lg">{searching ? t('category.resultCount', { count: products.length }) : t(`category.subtitles.${CATEGORY_KEYS.includes(categorySlug) ? categorySlug : 'tous'}`)}</p>
        </div>

        <div className="mb-8 p-6 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl">
          <div className="flex flex-col lg:flex-row gap-4 justify-between">
            <div className="flex flex-wrap gap-4 items-center">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <Search className="w-5 h-5 text-[#C9A227] flex-shrink-0" />
                <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('common.search')}
                  aria-label={t('common.search')} className="w-full px-4 py-2 bg-gray-50 border border-[#C9A227]/30 rounded-lg text-gray-900 focus:outline-none focus:border-[#C9A227] transition-colors placeholder:text-gray-400" />
              </div>
              <div className="flex items-center gap-2">
                <Filter className="w-5 h-5 text-[#C9A227]" />
                <span className="text-gray-900 font-medium">{t('category.sortBy')}</span>
              </div>
              <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-4 py-2 bg-gray-50 border border-[#C9A227]/30 rounded-lg text-gray-900 focus:outline-none focus:border-[#C9A227] transition-colors">
                <option value="popularity">{t('category.sort.popularity')}</option>
                <option value="price-low">{t('category.sort.priceLow')}</option>
                <option value="price-high">{t('category.sort.priceHigh')}</option>
                <option value="rating">{t('category.sort.rating')}</option>
              </select>
            </div>
            <div className="flex items-center gap-2 bg-gray-50 border border-[#C9A227]/30 rounded-lg p-1">
              <button onClick={() => setViewMode('grid')} aria-label={t('category.grid')} aria-pressed={viewMode === 'grid'} className={`p-2 rounded-lg transition-colors ${viewMode === 'grid' ? 'bg-[#C9A227] text-[#0D1B2A]' : 'text-[#C9A227] hover:bg-[#C9A227]/10'}`}><Grid className="w-5 h-5" /></button>
              <button onClick={() => setViewMode('list')} aria-label={t('category.list')} aria-pressed={viewMode === 'list'} className={`p-2 rounded-lg transition-colors ${viewMode === 'list' ? 'bg-[#C9A227] text-[#0D1B2A]' : 'text-[#C9A227] hover:bg-[#C9A227]/10'}`}><List className="w-5 h-5" /></button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
        ) : products.length === 0 ? (
          <div className="p-12 text-center bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl">
            <h3 className="text-xl font-bold text-gray-900 mb-2">{searching ? t('category.noResults') : t('category.empty')}</h3>
            <p className="text-gray-500">{searching ? t('category.noResultsText', { q: search.trim() }) : t('category.emptyText')}</p>
          </div>
        ) : (
          <>
            <div className={viewMode === 'grid' ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6' : 'flex flex-col gap-4'}>
              {products.map((product) => (
                <Link key={product.id} to={`/produit/${product.slug}`} className={`group bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl overflow-hidden hover:border-[#C9A227]/50 transition-all hover:glow-gold-subtle ${viewMode === 'list' ? 'flex gap-6' : ''}`}>
                  <div className={`relative ${viewMode === 'list' ? 'w-64 flex-shrink-0' : 'aspect-[4/3]'} overflow-hidden bg-[#C9A227]/5`}>
                    {product.image ? (
                      <img loading="lazy" src={product.image} alt={product.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center"><TrendingUp className="w-8 h-8 text-[#C9A227]/30" /></div>
                    )}
                    <div className="absolute top-4 right-4 px-3 py-1 bg-[#C9A227] text-[#0D1B2A] rounded-full text-sm font-semibold flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />{product.sales_count}
                    </div>
                  </div>
                  <div className="p-6 flex flex-col justify-between flex-grow">
                    <div>
                      <h3 className="text-xl font-bold text-gray-900 mb-2 group-hover:text-[#C9A227] transition-colors line-clamp-2">{product.title}</h3>
                      <p className="text-gray-500 text-sm mb-4 line-clamp-2">{product.short_description}</p>
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-4">
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (<Star key={i} className={`w-4 h-4 ${i < Math.floor(Number(product.rating)) ? 'fill-[#C9A227] text-[#C9A227]' : 'text-[#C9A227]/30'}`} />))}
                        </div>
                        <span className="text-gray-500 text-sm">{Number(product.rating).toFixed(1)} · {t('common.reviews', { count: product.rating_count })}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="text-2xl font-bold text-[#C9A227]">{formatEUR(product.price)}</div>
                        <div className="flex items-center gap-2 text-[#C9A227] font-semibold opacity-0 group-hover:opacity-100 group-hover:translate-x-2 transition-all">{t('category.details')} <ArrowRight className="w-5 h-5" /></div>
                      </div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-8">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page <= 1} className="px-4 py-2 bg-[#C9A227]/10 border border-[#C9A227]/30 rounded-lg text-[#C9A227] font-semibold hover:bg-[#C9A227]/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed">{t('category.previous')}</button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                  <button key={p} onClick={() => setPage(p)} className={`w-10 h-10 rounded-lg font-semibold transition-all ${page === p ? 'bg-[#C9A227] text-[#0D1B2A]' : 'bg-[#C9A227]/10 text-[#C9A227] hover:bg-[#C9A227]/20'}`}>{p}</button>
                ))}
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="px-4 py-2 bg-[#C9A227]/10 border border-[#C9A227]/30 rounded-lg text-[#C9A227] font-semibold hover:bg-[#C9A227]/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed">{t('category.next')}</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
