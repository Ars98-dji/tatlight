import { useEffect } from 'react'

// Public address of the site: VITE_SITE_URL if set, otherwise the address it is served from.
export const SITE_URL = (import.meta.env.VITE_SITE_URL || window.location.origin).replace(/\/$/, '')
export const SITE_NAME = 'Tatlight'
export const DEFAULT_DESCRIPTION =
  'Tatlight - Votre plateforme de contenus digitaux premium : ebooks, templates et formations de qualité.'
export const DEFAULT_IMAGE = `${SITE_URL}/logo.png`

interface SeoOptions {
  title: string
  description?: string
  /** Chemin relatif de la page (ex : '/produit/mon-ebook'). */
  path?: string
  ogImage?: string
  ogType?: 'website' | 'article' | 'product'
  /** Données structurées JSON-LD (objet ou liste d'objets). */
  jsonLd?: object | object[]
  /** Utilise le titre tel quel, sans suffixe « | Tatlight » (page d'accueil). */
  brand?: boolean
}

/**
 * SEO dynamique par page : title, meta description, canonical, balises Open
 * Graph / Twitter et données structurées JSON-LD.
 *
 * L'effet restaure l'état précédent du <head> à son nettoyage : en quittant
 * une page, les balises reviennent aux valeurs statiques de index.html, ce
 * qui évite tout canonical / meta périmé sur les pages sans hook.
 */
export function useSeo({ title, description, path, ogImage, ogType = 'website', jsonLd, brand }: SeoOptions) {
  const jsonLdKey = jsonLd ? JSON.stringify(jsonLd) : null

  useEffect(() => {
    const cleanups: Array<() => void> = []

    const prevTitle = document.title
    cleanups.push(() => { document.title = prevTitle })

    const applyMeta = (attr: 'name' | 'property', key: string, value: string) => {
      const existing = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
      if (!existing) {
        const el = document.createElement('meta')
        el.setAttribute(attr, key)
        el.setAttribute('content', value)
        document.head.appendChild(el)
        cleanups.push(() => el.remove())
      } else {
        const prev = existing.getAttribute('content')
        existing.setAttribute('content', value)
        cleanups.push(() => {
          if (prev === null) existing.removeAttribute('content')
          else existing.setAttribute('content', prev)
        })
      }
    }

    const applyLink = (rel: string, href: string) => {
      const existing = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`)
      if (!existing) {
        const link = document.createElement('link')
        link.setAttribute('rel', rel)
        link.setAttribute('href', href)
        document.head.appendChild(link)
        cleanups.push(() => link.remove())
      } else {
        const prev = existing.getAttribute('href')
        existing.setAttribute('href', href)
        cleanups.push(() => {
          if (prev === null) existing.removeAttribute('href')
          else existing.setAttribute('href', prev)
        })
      }
    }

    const url = path ? `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}` : `${SITE_URL}/`
    const desc = description || DEFAULT_DESCRIPTION
    const img = ogImage || DEFAULT_IMAGE

    document.title = brand ? title : `${title} | ${SITE_NAME}`
    applyMeta('name', 'description', desc)
    applyMeta('property', 'og:title', title)
    applyMeta('property', 'og:description', desc)
    applyMeta('property', 'og:url', url)
    applyMeta('property', 'og:image', img)
    applyMeta('property', 'og:type', ogType)
    applyMeta('property', 'og:site_name', SITE_NAME)
    applyMeta('name', 'twitter:card', 'summary_large_image')
    applyMeta('name', 'twitter:title', title)
    applyMeta('name', 'twitter:description', desc)
    applyMeta('name', 'twitter:image', img)
    applyLink('canonical', url)

    // Données structurées : nettoyage des scripts dynamiques précédents
    document.head.querySelectorAll('script[data-seo="dynamic"]').forEach(s => s.remove())

    if (jsonLdKey) {
      const items = JSON.parse(jsonLdKey)
      const list = Array.isArray(items) ? items : [items]
      list.forEach(item => {
        const script = document.createElement('script')
        script.type = 'application/ld+json'
        script.setAttribute('data-seo', 'dynamic')
        script.text = JSON.stringify(item)
        document.head.appendChild(script)
        cleanups.push(() => script.remove())
      })
    }

    return () => { cleanups.forEach(fn => fn()) }
  }, [title, description, path, ogImage, ogType, jsonLdKey, brand])
}

export default useSeo
