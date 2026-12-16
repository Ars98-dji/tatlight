import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import ContentPage, { Card, SectionCard, type ContentSection } from '../components/ContentPage'

const VALUE_ICONS: ReactNode[] = [
  <svg className="w-8 h-8 text-[#0D1B2A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>,
  <svg className="w-8 h-8 text-[#0D1B2A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
  </svg>,
  <svg className="w-8 h-8 text-[#0D1B2A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>,
]

export default function About() {
  const { t } = useTranslation()
  const section = (key: string) => t(`about.${key}`, { returnObjects: true }) as unknown as ContentSection
  const values = t('about.values', { returnObjects: true }) as { title: string; text: string }[]

  return (
    <ContentPage ns="about" path="/a-propos">
      <SectionCard section={section('mission')} />

      <Card title={t('about.valuesTitle')}>
        <div className="grid md:grid-cols-3 gap-6">
          {values.map((v, i) => (
            <div key={v.title} className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 bg-gradient-to-br from-[#C9A227] to-[#A07C12] rounded-full flex items-center justify-center glow-gold">
                {VALUE_ICONS[i]}
              </div>
              <h3 className="font-display text-gray-900 font-bold mb-2">{v.title}</h3>
              <p className="text-sm text-gray-500">{v.text}</p>
            </div>
          ))}
        </div>
      </Card>

      <SectionCard section={section('story')} />
      <SectionCard section={section('why')} />
      <SectionCard section={section('commitments')} />

      <Card title={t('about.contactTitle')}>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-[#C9A227] to-[#A07C12] rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-[#0D1B2A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <p className="text-gray-900 font-semibold">{t('about.email')}</p>
              <p className="text-gray-500">contact@tatlight.com</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-gradient-to-br from-[#C9A227] to-[#A07C12] rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-[#0D1B2A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            </div>
            <div>
              <p className="text-gray-900 font-semibold">{t('about.address')}</p>
              <p className="text-gray-500">{t('about.city')}</p>
            </div>
          </div>
        </div>
      </Card>
    </ContentPage>
  )
}
