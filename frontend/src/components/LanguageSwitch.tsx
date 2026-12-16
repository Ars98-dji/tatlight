import { useTranslation } from 'react-i18next'

/** FR | EN toggle. The choice is remembered and sent to the API with every call. */
export default function LanguageSwitch({ className = '' }: { className?: string }) {
  const { i18n, t } = useTranslation()
  const current = i18n.language === 'en' ? 'en' : 'fr'

  return (
    <div role="group" aria-label={t('common.language')} className={`inline-flex rounded-full border border-[#C9A227]/30 p-0.5 text-xs font-semibold ${className}`}>
      {(['fr', 'en'] as const).map((lng) => (
        <button
          key={lng}
          type="button"
          lang={lng}
          aria-pressed={current === lng}
          onClick={() => i18n.changeLanguage(lng)}
          className={`px-2.5 py-1 rounded-full uppercase transition-colors ${current === lng ? 'bg-[#C9A227] text-[#0D1B2A]' : 'text-white/70 hover:text-white'}`}
        >
          {lng}
        </button>
      ))}
    </div>
  )
}
