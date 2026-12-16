import { useEffect } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { SearchX } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export default function NotFound() {
  const location = useLocation()
  const { t } = useTranslation()

  useEffect(() => {
    document.title = `${t('notFound.seoTitle')} | Tatlight`
    document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex')
  }, [t])

  // Normalise les doubles slashs (ancien comportement du catch-all)
  if (location.pathname.includes('//')) {
    const clean = location.pathname.replace(/\/+/g, '/')
    return <Navigate to={`${clean}${location.search}${location.hash}`} replace />
  }

  return (
    <div className="min-h-screen bg-[#FBF7EF] flex items-center justify-center px-4 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div
          className="absolute left-1/2 -top-40 -translate-x-1/2 w-[800px] h-[600px] rounded-full"
          style={{ background: 'radial-gradient(ellipse at center, rgba(201,162,39,0.12), transparent 60%)' }}
        />
      </div>
      <div className="max-w-lg w-full text-center relative">
        <div className="font-display text-8xl md:text-9xl font-bold text-[#C9A227] leading-none mb-6 glow-gold">
          404
        </div>
        <SearchX className="w-12 h-12 text-[#C9A227] mx-auto mb-6" />
        <h1 className="font-display text-3xl md:text-4xl font-bold text-[#0D1B2A]">{t('notFound.title')}</h1>
      </div>
    </div>
  )
}
