import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import fr from './fr'
import en from './en'

export const LOCALES = ['fr', 'en'] as const
export type Locale = (typeof LOCALES)[number]
const STORAGE_KEY = 'tl_locale'

function initialLocale(): Locale {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'fr' || saved === 'en') return saved
  return navigator.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: initialLocale(),
  fallbackLng: 'fr',
  interpolation: { escapeValue: false },
  returnNull: false,
})

const syncHtml = (lng: string) => {
  document.documentElement.lang = lng
  localStorage.setItem(STORAGE_KEY, lng)
}
syncHtml(i18n.language)
i18n.on('languageChanged', syncHtml)

export const currentLocale = (): Locale => (i18n.language === 'en' ? 'en' : 'fr')
export const intlLocale = (): string => (currentLocale() === 'en' ? 'en-GB' : 'fr-FR')

export default i18n
