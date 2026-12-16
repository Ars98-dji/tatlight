import { intlLocale } from '../i18n'

export const formatEUR = (amount: number | string): string =>
  new Intl.NumberFormat(intlLocale(), { style: 'currency', currency: 'EUR' }).format(Number(amount))

export const formatXOF = (amount: number): string =>
  `${Math.round(amount).toLocaleString(intlLocale())} FCFA`

export const formatDate = (value: string | null | undefined, withTime = true): string => {
  if (!value) return '—'
  const d = new Date(value.replace(' ', 'T'))
  if (Number.isNaN(d.getTime())) return '—'
  return withTime
    ? d.toLocaleString(intlLocale(), { dateStyle: 'medium', timeStyle: 'short' })
    : d.toLocaleDateString(intlLocale(), { dateStyle: 'medium' })
}
