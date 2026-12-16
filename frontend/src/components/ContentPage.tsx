import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import useSeo from '../hooks/useSeo'

/** One card of an editorial page, as stored in the i18n message files. */
export interface ContentSection {
  title: string
  /** Paragraphs shown before the list. */
  text?: string[]
  items?: string[]
  /** Paragraphs shown after the list. */
  after?: string[]
}

interface PageHeader {
  seoTitle: string
  seoDescription?: string
  eyebrow: string
  titleStart: string
  titleAccent: string
  subtitle: string
}

/** Renders `**bold**` passages of a translated string as <strong>. */
function rich(text: string): ReactNode {
  return text.split('**').map((part, i) =>
    i % 2 ? <strong key={i} className="text-[#0D1B2A]">{part}</strong> : <Fragment key={i}>{part}</Fragment>,
  )
}

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="bg-white rounded-3xl p-8 md:p-10 border border-[#C9A227]/20 glow-gold-subtle">
      <h2 className="font-display text-2xl md:text-3xl font-bold text-[#0D1B2A] mb-3">{title}</h2>
      <div className="w-12 h-[3px] bg-[#C9A227] rounded-full mb-6"></div>
      {children}
    </section>
  )
}

export function SectionCard({ section }: { section: ContentSection }) {
  const { text = [], items = [], after = [] } = section
  return (
    <Card title={section.title}>
      {text.map((p, i) => (
        <p key={i} className={`text-gray-600 leading-relaxed ${items.length || i < text.length - 1 ? 'mb-4' : ''}`}>{rich(p)}</p>
      ))}
      {items.length > 0 && (
        <ul className="list-disc pl-6 text-gray-600 space-y-2 leading-relaxed">
          {items.map((item, i) => <li key={i}>{rich(item)}</li>)}
        </ul>
      )}
      {after.map((p, i) => <p key={i} className="text-gray-600 leading-relaxed mt-4">{rich(p)}</p>)}
    </Card>
  )
}

/**
 * Layout shared by About and the legal pages. `ns` is the message file
 * holding the header strings and, unless `children` is given, a `sections` list.
 */
export default function ContentPage({ ns, path, children }: { ns: string; path: string; children?: ReactNode }) {
  const { t } = useTranslation()
  const head = t(ns, { returnObjects: true }) as unknown as PageHeader
  const sections = t(`${ns}.sections`, { returnObjects: true, defaultValue: [] }) as ContentSection[]

  useSeo({ title: head.seoTitle, description: head.seoDescription, path })

  return (
    <div className="min-h-screen py-20 px-4 bg-[#FBF7EF]">
      <div className="max-w-4xl mx-auto">
        <header className="text-center mb-14">
          <p className="eyebrow block mb-4">{head.eyebrow}</p>
          <h1 className="font-display text-4xl md:text-6xl font-bold text-[#0D1B2A] mb-5 leading-tight">
            {head.titleStart} <span className="text-[#C9A227] glow-gold">{head.titleAccent}</span>
          </h1>
          <p className="text-lg md:text-xl text-gray-600">{head.subtitle}</p>
        </header>

        <div className="space-y-8">
          {children ?? sections.map((s, i) => <SectionCard key={i} section={s} />)}

          <div className="text-center pt-4">
            <Link to="/" className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
              {t('common.backHome')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
