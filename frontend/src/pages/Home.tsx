import React, { useState, useEffect, useRef } from "react"
import { Link } from 'react-router-dom'
import { motion, AnimatePresence, type Variants } from 'framer-motion'
import {BookOpen, Layout, GraduationCap, Star, TrendingUp, Sparkles, ArrowRight, Users, ChevronRight, Mail, ChevronDown, ShieldCheck, Zap, Headphones, type LucideIcon} from 'lucide-react'
import { productService, newsletterService, homeService } from '../services/api'
import useSeo from '../hooks/useSeo'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { formatEUR } from '../lib/format'

interface Product { id: string; type: string; title: string; slug: string; short_description: string; price: string; compare_price?: string; image?: string; category_name: string; category_slug: string; sales_count: number; rating: string; rating_count: number; is_featured: boolean; }

interface PaginatedList {
  count: number;
  results: Product[];
}

interface Testimonial { id: number | string; name: string; role: string; content: string; rating: number; avatar?: string | null }

const iconMap: Record<string, LucideIcon> = { ebook: BookOpen, template: Layout, formation: GraduationCap }

const categoryImages: Record<string, string> = {
  ebooks: '/images/ebooks.webp',
  templates: '/images/templates.webp',
  formations: '/images/formations.webp',
}


function CountUp({ end, suffix, duration = 2000 }: { end: number; suffix?: string; duration?: number }) {
  const [count, setCount] = useState(0)
  const ref = useRef<HTMLSpanElement>(null)
  const counted = useRef(false)
  const endRef = useRef(end)

  // Data can arrive after the animation started (slow API): aim for the latest value.
  useEffect(() => {
    endRef.current = end
    if (counted.current) setCount(end)
  }, [end])

  useEffect(() => {
    const el = ref.current?.closest('section') || ref.current?.closest('[data-animate]')
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !counted.current) {
        counted.current = true
        const start = performance.now()
        const step = (now: number) => {
          const progress = Math.min((now - start) / duration, 1)
          const eased = 1 - Math.pow(1 - progress, 3)
          setCount(Math.floor(eased * endRef.current))
          if (progress < 1) requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
        observer.disconnect()
      }
    }, { threshold: 0.3 })
    observer.observe(el)
    return () => observer.disconnect()
  }, [duration])

  return <span ref={ref}>{count}{suffix}</span>
}

const HERO_PHRASES = 3

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.15 } },
}
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: 'easeOut' } },
}

export default function Home() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const faqItems = t('home.faq.items', { returnObjects: true }) as { q: string; a: string }[]
  useSeo({
    title: t('home.seoTitle'),
    path: '/',
    brand: true,
  })

  const [featuredProducts, setFeaturedProducts] = useState<Product[]>([])
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({})
  const [products, setProducts] = useState<{ newest: Product[]; bestsellers: Product[] }>({ newest: [], bestsellers: [] })
  const [productTab, setProductTab] = useState<'newest' | 'bestsellers'>('newest')
  const [phraseIndex, setPhraseIndex] = useState(0)
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const [subscribing, setSubscribing] = useState(false)
  const [testimonials, setTestimonials] = useState<Testimonial[]>([])
  const [stats, setStats] = useState({ products: 0, sales: 0, members: 0, avg_rating: 0 })
  const [statsLoaded, setStatsLoaded] = useState(false)

  useEffect(() => {
    homeService.getHomeData()
      .then((data) => {
        if (data.testimonials?.length) setTestimonials(data.testimonials)
        if (data.stats) {
          setStats({
            products: data.stats.products || 0,
            sales: data.stats.sales || 0,
            members: data.stats.members || 0,
            avg_rating: Math.round((data.stats.avg_rating / 5) * 100),
          })
        }
        setStatsLoaded(true)
      })
      .catch(() => {})
  }, [lang])

  useEffect(() => {
    const load = async () => {
      const [prods, newest, bestsellers, ebookRes, templateRes, formationRes] = await Promise.allSettled([
        productService.getFeaturedProducts(),
        productService.getProducts({ ordering: '-created_at' }),
        productService.getProducts({ ordering: '-sales_count' }),
        productService.getProductsByType('ebook'),
        productService.getProductsByType('template'),
        productService.getProductsByType('formation'),
      ])
      const toList = (data: unknown): Product[] => Array.isArray(data) ? (data as Product[]) : ((data as PaginatedList | null)?.results ?? [])
      const countOf = (data: unknown) => (data && typeof data === 'object' && 'count' in data) ? Number((data as { count: unknown }).count) : toList(data).length
      const value = <T,>(r: PromiseSettledResult<T>) => r.status === 'fulfilled' ? r.value : null
      setFeaturedProducts(toList(value(prods) ?? undefined))
      setProducts({
        newest: toList(value(newest) ?? undefined).slice(0, 4),
        bestsellers: toList(value(bestsellers) ?? undefined).slice(0, 4),
      })
      setCategoryCounts({
        ebooks: countOf(value(ebookRes) ?? undefined),
        templates: countOf(value(templateRes) ?? undefined),
        formations: countOf(value(formationRes) ?? undefined),
      })
    }
    load()
  }, [lang])

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % HERO_PHRASES)
    }, 4000)
    return () => clearInterval(interval)
  }, [])

  const displayCategories = [
    { name: t('nav.ebooks'), slug: 'ebooks', description: t('home.categories.ebooks'), count: categoryCounts.ebooks ?? 0 },
    { name: t('nav.templates'), slug: 'templates', description: t('home.categories.templates'), count: categoryCounts.templates ?? 0 },
    { name: t('nav.formations'), slug: 'formations', description: t('home.categories.formations'), count: categoryCounts.formations ?? 0 },
  ]

  const featured = featuredProducts.length > 0 ? featuredProducts[0] : null
  // A small member count reads as a weakness: only shown once it is meaningful.
  const showMembers = stats.members >= 100

  return (
    <div className="min-h-screen bg-white overflow-hidden">
      <section className="relative overflow-hidden py-16 md:py-40">
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          <div className="absolute left-1/2 top-0 -translate-x-1/2 w-[1400px] max-w-none h-[900px]" style={{ background: 'conic-gradient(from 90deg at 50% 0%, transparent 0deg, rgba(201,162,39,0.07) 8deg, transparent 16deg, rgba(201,162,39,0.05) 24deg, transparent 32deg, rgba(201,162,39,0.06) 40deg, transparent 48deg, rgba(201,162,39,0.05) 56deg, transparent 64deg, rgba(201,162,39,0.07) 72deg, transparent 80deg)' }} />
          <div className="absolute left-1/2 -top-72 -translate-x-1/2 w-[900px] h-[700px] rounded-full" style={{ background: 'radial-gradient(ellipse at center, rgba(201,162,39,0.14), transparent 60%)' }} />
        </div>
        <motion.div
          className="container mx-auto px-6 md:px-4 relative z-10"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <div className="text-center max-w-4xl mx-auto">
            <motion.div variants={itemVariants} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full mb-6 md:mb-8 bg-[#C9A227]/10 border border-[#C9A227]/25">
              <Sparkles className="w-4 h-4 text-[#C9A227]" />
              <span className="text-sm font-medium tracking-wide text-[#A07C12]">{t('home.badge')}</span>
            </motion.div>

            <motion.div variants={itemVariants} className="min-h-[140px] md:min-h-[210px] flex items-center justify-center mb-8 md:mb-6">
              <AnimatePresence mode="wait">
                <motion.h1
                  key={phraseIndex}
                  initial={{ opacity: 0, y: 40 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -40 }}
                  transition={{ duration: 0.5, ease: 'easeInOut' }}
                  className="text-3xl md:text-6xl font-bold text-gray-900 leading-tight"
                >
                  {t(`home.hero.${phraseIndex}.line`)}<br />
                  <span className="text-[#C9A227] glow-gold">{t(`home.hero.${phraseIndex}.highlight`)}</span>
                </motion.h1>
              </AnimatePresence>
            </motion.div>

            <motion.p variants={itemVariants} className="text-base md:text-xl text-gray-600 mb-8 md:mb-10 leading-relaxed max-w-3xl mx-auto">
              {t('home.lead')}
            </motion.p>

            <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-4 md:gap-6 justify-center items-center">
              <Link to="/categorie/ebooks" className="w-full sm:w-auto px-6 md:px-8 py-3 md:py-4 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all flex items-center justify-center gap-2 group text-sm md:text-base">
                {t('home.explore')} <ArrowRight className="w-4 h-4 md:w-5 md:h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link to="/a-propos" className="w-full sm:w-auto px-6 md:px-10 py-3 md:py-4 bg-transparent border-2 border-[#C9A227] text-[#A07C12] rounded-full font-semibold hover:bg-[#C9A227]/10 transition-all group flex items-center justify-center gap-2 text-sm md:text-lg">
                {t('home.learnMore')} <ChevronRight className="w-5 h-5 md:w-6 md:h-6 text-[#C9A227] group-hover:translate-x-1 transition-transform" />
              </Link>
            </motion.div>


          </div>
        </motion.div>

        <div className="absolute -bottom-1 left-0 right-0 h-24 md:h-40 bg-gradient-to-t from-white to-transparent pointer-events-none" />
      </section>

      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <span className="eyebrow block mb-3">{t('home.categories.eyebrow')}</span>
            <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4">{t('home.categories.title')}</h2>
            <p className="text-gray-500 text-lg">{t('home.categories.subtitle')}</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayCategories.map((cat, idx) => (
              <motion.div
                key={cat.slug}
                initial={{ opacity: 0, y: 40 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                viewport={{ once: true }}
                whileHover={{ y: -4 }}
                className="group h-full"
              >
                <Link to={`/categorie/${cat.slug}`} className="relative bg-white border border-gray-200 rounded-2xl overflow-hidden hover:border-[#C9A227] transition-all duration-300 hover:shadow-xl block h-full">
                  {categoryImages[cat.slug] && (
                    <div className="relative h-44 overflow-hidden">
                      <img loading="lazy" src={categoryImages[cat.slug]} alt={cat.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0D1B2A]/70 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-4 w-12 h-12 bg-white/95 rounded-xl flex items-center justify-center shadow-lg group-hover:bg-[#C9A227] transition-colors duration-300">
                        {React.createElement(iconMap[cat.slug === 'ebooks' ? 'ebook' : cat.slug === 'templates' ? 'template' : 'formation'] || BookOpen, { className: 'w-6 h-6 transition-colors', style: { color: '#A07C12' } })}
                      </div>
                    </div>
                  )}
                  <div className="relative p-8">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xl font-bold text-gray-900 group-hover:text-[#C9A227] transition-colors duration-300">{cat.name}</h3>
                      <ArrowRight className="w-5 h-5 text-[#C9A227] opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300" />
                    </div>
                    <p className="text-gray-500 text-sm mb-4">{cat.description}</p>
                    <div className="flex items-center gap-2 text-sm font-medium text-[#A07C12]">
                      <TrendingUp className="w-4 h-4" /> <CountUp end={cat.count} duration={1500} />
                    </div>
                  </div>
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {featured && (
        <section className="py-16 md:py-24 bg-[#FBF7EF]/50">
          <div className="container mx-auto px-4">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              viewport={{ once: true }}
              className="text-center mb-12"
            >
              <span className="eyebrow block mb-3">{t('home.featured.eyebrow')}</span>
              <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4">{t('home.featured.title')} <span className="text-[#C9A227] glow-gold">{t('home.featured.highlight')}</span></h2>
              <p className="text-gray-500 text-lg">{t('home.featured.subtitle')}</p>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6 }}
              viewport={{ once: true }}
              className="max-w-4xl mx-auto"
            >
              <Link to={`/produit/${featured.slug}`} className="group block bg-white border-2 border-gray-200 rounded-3xl overflow-hidden hover:border-[#C9A227] hover:shadow-xl transition-all duration-300">
                <div className="grid md:grid-cols-2 gap-8 p-8">
                  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-gray-100">
                    {featured.image ? (
                      <img loading="lazy" src={featured.image} alt={featured.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center"><BookOpen className="w-16 h-16 text-gray-300" /></div>
                    )}
                    <div className="absolute top-4 right-4 px-3 py-1 bg-[#C9A227] text-[#0D1B2A] rounded-full text-sm font-semibold">{t('home.featured.badge')}</div>
                  </div>
                  <div className="flex flex-col justify-center">
                    <div className="inline-flex items-center gap-2 text-[#C9A227] text-sm font-medium mb-3 uppercase tracking-wide">{featured.category_name}</div>
                    <h3 className="text-2xl md:text-3xl font-bold text-gray-900 mb-4 group-hover:text-[#C9A227] transition-colors">{featured.title}</h3>
                    <div className="flex items-center gap-4 mb-6">
                      <div className="flex items-center gap-1">
                        {[...Array(5)].map((_, i) => (<Star key={i} className={`w-4 h-4 ${i < Math.floor(Number(featured.rating)) ? 'fill-[#C9A227] text-[#C9A227]' : 'text-gray-300'}`} />))}
                      </div>
                      <span className="text-gray-500 text-sm">{Number(featured.rating).toFixed(1)} · {t('common.reviews', { count: featured.rating_count })}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="text-3xl font-bold text-[#C9A227]">{formatEUR(featured.price)}</div>
                      <div className="flex items-center gap-2 text-[#C9A227] font-semibold group-hover:translate-x-2 transition-transform">{t('common.discover')} <ArrowRight className="w-5 h-5" /></div>
                    </div>
                  </div>
                </div>
              </Link>
            </motion.div>
          </div>
        </section>
      )}

      <section className="py-16 md:py-24 bg-gradient-to-b from-white to-[#FBF7EF]/50">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-10"
          >
            <span className="eyebrow block mb-3">{t('home.popular.eyebrow')}</span>
            <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4">{t('home.popular.title')} <span className="text-[#C9A227] glow-gold">{t('home.popular.highlight')}</span></h2>
            <p className="text-gray-500 text-lg mb-8">{t('home.popular.subtitle')}</p>
            <div className="inline-flex bg-white border border-[#C9A227]/30 rounded-full p-1">
              {(['newest', 'bestsellers'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setProductTab(tab)}
                  className={`px-6 py-2.5 rounded-full font-semibold transition-all ${productTab === tab ? 'bg-[#C9A227] text-[#0D1B2A] shadow-md' : 'text-[#A07C12] hover:bg-[#C9A227]/10'}`}
                >
                  {t(`home.popular.${tab}`)}
                </button>
              ))}
            </div>
          </motion.div>

          {products[productTab].length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {products[productTab].map((product, idx) => (
                <motion.div
                  key={product.id}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: idx * 0.08 }}
                  viewport={{ once: true }}
                >
                  <Link to={`/produit/${product.slug}`} className="group block bg-white border border-[#C9A227]/20 rounded-2xl overflow-hidden hover:border-[#C9A227]/60 transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                    <div className="relative aspect-[4/3] overflow-hidden bg-[#C9A227]/5">
                      {product.image ? (
                        <img loading="lazy" src={product.image} alt={product.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><TrendingUp className="w-10 h-10 text-[#C9A227]/30" /></div>
                      )}
                      <div className="absolute top-4 right-4 px-3 py-1 bg-[#C9A227] text-[#0D1B2A] rounded-full text-sm font-semibold flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" />{product.sales_count}
                      </div>
                      {product.compare_price && Number(product.compare_price) > Number(product.price) && (
                        <div className="absolute bottom-4 left-4 px-3 py-1 bg-red-500 text-white rounded-full text-sm font-semibold">
                          -{Math.round((1 - Number(product.price) / Number(product.compare_price)) * 100)}%
                        </div>
                      )}
                    </div>
                    <div className="p-5">
                      <div className="text-[#A07C12] text-xs font-semibold uppercase tracking-wide mb-1">{product.category_name}</div>
                      <h3 className="text-base font-bold text-gray-900 mb-2 line-clamp-1 group-hover:text-[#C9A227] transition-colors">{product.title}</h3>
                      <div className="flex items-center gap-2 mb-3">
                        <div className="flex items-center gap-1">
                          {[...Array(5)].map((_, i) => (<Star key={i} className={`w-3.5 h-3.5 ${i < Math.floor(Number(product.rating)) ? 'fill-[#C9A227] text-[#C9A227]' : 'text-[#C9A227]/30'}`} />))}
                        </div>
                        <span className="text-gray-500 text-xs">({product.rating_count})</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <div className="text-xl font-bold text-[#C9A227]">{formatEUR(product.price)}</div>
                        <div className="flex items-center gap-1 text-[#C9A227] font-semibold text-sm opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all">{t('home.popular.view')} <ArrowRight className="w-4 h-4" /></div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}

          <div className="text-center mt-10">
            <Link to="/categorie/tous" className="inline-flex items-center gap-2 px-8 py-3 bg-transparent border border-[#C9A227] text-[#A07C12] rounded-full font-semibold hover:bg-[#C9A227] hover:text-[#0D1B2A] transition-all">
              {t('home.popular.all')} <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {testimonials.length > 0 && (
      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <span className="eyebrow block mb-3">{t('home.reviews.eyebrow')}</span>
            <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4">{t('home.reviews.title')}</h2>
            <p className="text-gray-500 text-lg">{t('home.reviews.subtitle')}</p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.map((item, idx) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                viewport={{ once: true }}
                className="p-6 bg-white border-2 border-gray-200 rounded-2xl hover:border-[#C9A227] transition-all duration-300 hover:shadow-lg"
              >
                <div className="flex items-center gap-1 mb-4">{[...Array(item.rating)].map((_, i) => (<Star key={i} className="w-4 h-4 fill-[#C9A227] text-[#C9A227]" />))}</div>
                <p className="text-gray-600 mb-6 leading-relaxed italic">"{item.content}"</p>
                <div className="flex items-center gap-3">
                  {item.avatar ? (
                    <img loading="lazy" src={item.avatar} alt={item.name} className="w-12 h-12 rounded-full object-cover border-2 border-[#C9A227]/30" />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#C9A227]/20 border-2 border-[#C9A227]/30 flex items-center justify-center text-[#A07C12] font-bold">
                      {item.name.split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase()}
                    </div>
                  )}
                  <div><div className="text-gray-900 font-semibold">{item.name}</div><div className="text-gray-500 text-sm">{item.role}</div></div>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
      )}

      {statsLoaded && (
      <section className="py-16 bg-[#0D1B2A]">
        <div className="container mx-auto px-4" data-animate>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className={`grid grid-cols-2 gap-8 ${[showMembers, true, stats.avg_rating > 0, true].filter(Boolean).length === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}
          >
            {showMembers && (
              <div className="text-center"><div className="text-4xl md:text-5xl font-bold text-[#C9A227] mb-2"><CountUp end={stats.members} /></div><div className="text-gray-300">{t('home.stats.members')}</div></div>
            )}
            <div className="text-center"><div className="text-4xl md:text-5xl font-bold text-[#C9A227] mb-2"><CountUp end={stats.products} /></div><div className="text-gray-300">{t('home.stats.products')}</div></div>
            {stats.avg_rating > 0 && (
              <div className="text-center"><div className="text-4xl md:text-5xl font-bold text-[#C9A227] mb-2"><CountUp end={stats.avg_rating} suffix="%" /></div><div className="text-gray-300">{t('home.stats.satisfaction')}</div></div>
            )}
            <div className="text-center"><div className="text-4xl md:text-5xl font-bold text-[#C9A227] mb-2"><CountUp end={stats.sales} /></div><div className="text-gray-300">{t('home.stats.sales')}</div></div>
          </motion.div>
        </div>
      </section>
      )}

      <section className="py-16 md:py-24 bg-gradient-to-b from-[#FBF7EF]/50 to-white">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="max-w-4xl mx-auto bg-gradient-to-br from-[#16283D] to-[#0D1B2A] rounded-3xl p-10 md:p-14 text-center relative overflow-hidden"
          >
            <div className="absolute -top-16 -right-16 w-64 h-64 bg-[#C9A227]/20 rounded-full blur-3xl" />
            <div className="absolute -bottom-16 -left-16 w-64 h-64 bg-[#C9A227]/10 rounded-full blur-3xl" />
            <Mail className="w-14 h-14 text-[#C9A227] mx-auto mb-6 relative z-10" />
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4 relative z-10">{t('home.newsletter.title')}</h2>
            <p className="text-gray-300 text-lg mb-8 relative z-10">{t('home.newsletter.text')}</p>
            {subscribed ? (
              <div className="relative z-10 inline-flex items-center gap-2 px-6 py-4 bg-[#C9A227]/20 border border-[#C9A227]/40 text-[#C9A227] rounded-full font-semibold">
                <Sparkles className="w-5 h-5" /> {t('home.newsletter.done')}
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  if (!email.trim() || subscribing) return
                  setSubscribing(true)
                  try {
                    await newsletterService.subscribe(email.trim())
                    setSubscribed(true)
                  } catch {
                    toast.error(t('home.newsletter.failed'))
                  } finally {
                    setSubscribing(false)
                  }
                }}
                className="relative z-10 flex flex-col sm:flex-row gap-4 max-w-xl mx-auto"
              >
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('home.newsletter.placeholder')}
                  aria-label={t('home.newsletter.placeholder')}
                  className="flex-1 px-6 py-4 bg-white/10 border border-white/20 rounded-full text-white placeholder:text-gray-400 focus:outline-none focus:border-[#C9A227] focus:bg-white/15 transition-all"
                />
                <button type="submit" disabled={subscribing} className="px-8 py-4 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all flex items-center justify-center gap-2 disabled:opacity-50">
                  {t('home.newsletter.submit')} <ArrowRight className="w-5 h-5" />
                </button>
              </form>
            )}
            <Link
              to="/contact"
              className="relative z-10 inline-flex items-center gap-2 mt-6 px-8 py-4 border border-[#C9A227]/40 text-[#C9A227] rounded-full font-semibold hover:bg-[#C9A227]/10 transition-all"
            >
              <Headphones className="w-5 h-5" /> {t('home.newsletter.contact')}
            </Link>
          </motion.div>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="text-center mb-12"
          >
            <span className="eyebrow block mb-3">{t('home.faq.eyebrow')}</span>
            <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4">{t('home.faq.title')} <span className="text-[#C9A227] glow-gold">{t('home.faq.highlight')}</span></h2>
            <p className="text-gray-500 text-lg">{t('home.faq.subtitle')}</p>
          </motion.div>

          <div className="max-w-3xl mx-auto space-y-4">
            {faqItems.map((item, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: idx * 0.06 }}
                viewport={{ once: true }}
                className={`border-2 rounded-2xl overflow-hidden transition-all duration-300 ${openFaq === idx ? 'border-[#C9A227] bg-[#C9A227]/5 shadow-md' : 'border-gray-200 bg-white hover:border-[#C9A227]/40'}`}
              >
                <button onClick={() => setOpenFaq(openFaq === idx ? null : idx)} className="w-full flex items-center justify-between gap-4 px-6 py-5 text-left">
                  <span className="text-lg font-semibold text-gray-900">{item.q}</span>
                  <ChevronDown className={`w-5 h-5 text-[#C9A227] flex-shrink-0 transition-transform duration-300 ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                <AnimatePresence initial={false}>
                  {openFaq === idx && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      <p className="px-6 pb-5 text-gray-600 leading-relaxed">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-12 max-w-4xl mx-auto">
            <div className="flex items-center gap-3 p-4 bg-white border border-[#C9A227]/20 rounded-xl">
              <ShieldCheck className="w-8 h-8 text-[#C9A227] flex-shrink-0" />
              <div>
                <div className="text-gray-900 font-semibold text-sm">{t('home.trust.payment')}</div>
                <div className="flex items-center gap-2 mt-1.5">
                  <img loading="lazy" src="/images/payments/mtn.webp" alt="MTN MoMo" className="h-5 w-auto object-contain" />
                  <img loading="lazy" src="/images/payments/moov-flooz.webp" alt="Moov Money" className="h-5 w-auto object-contain" />
                  <img loading="lazy" src="/images/payments/celtiis.svg" alt="Celtiis" className="h-5 w-auto object-contain" />
                  <span className="text-gray-300 select-none" aria-hidden="true">|</span>
                  <img loading="lazy" src="/images/payments/visa.svg" alt="Visa" className="h-3.5 w-auto object-contain" />
                  <img loading="lazy" src="/images/payments/mastercard.svg" alt="Mastercard" className="h-4 w-auto object-contain" />
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3 p-4 bg-white border border-[#C9A227]/20 rounded-xl">
              <Zap className="w-8 h-8 text-[#C9A227] flex-shrink-0" />
              <div><div className="text-gray-900 font-semibold text-sm">{t('home.trust.instant')}</div><div className="text-gray-500 text-xs">{t('home.trust.instantText')}</div></div>
            </div>
            <Link to="/contact" className="flex items-center gap-3 p-4 bg-white border border-[#C9A227]/20 rounded-xl hover:border-[#C9A227]/50 transition-all">
              <Headphones className="w-8 h-8 text-[#C9A227] flex-shrink-0" />
              <div><div className="text-gray-900 font-semibold text-sm">{t('home.trust.support')}</div><div className="text-gray-500 text-xs">{t('home.trust.supportText')}</div></div>
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="container mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            viewport={{ once: true }}
            className="max-w-3xl mx-auto text-center bg-white border-2 border-gray-200 rounded-3xl p-12 hover:border-[#C9A227] transition-all duration-300"
          >
            <Users className="w-16 h-16 text-[#C9A227] mx-auto mb-6" />
            <h2 className="text-3xl md:text-5xl font-bold text-gray-900 mb-4">{t('home.join.title')}</h2>
            <p className="text-gray-600 text-lg mb-8">{t('home.join.text')}</p>
            <Link to="/register" className="inline-flex items-center gap-2 px-8 py-4 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
              {t('home.join.cta')} <ArrowRight className="w-5 h-5" />
            </Link>
          </motion.div>
        </div>
      </section>
    </div>
  )
}
