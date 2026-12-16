import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Send, Mail, Phone, MessageSquare, CheckCircle2, ArrowLeft } from 'lucide-react'
import { contactService, getApiError } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import useSeo from '../hooks/useSeo'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

export default function Contact() {
  const { user } = useAuth()
  const { t } = useTranslation()
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    contact: user?.email || '',
    subject: '',
    message: '',
  })
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  useSeo({
    title: 'Contact',
    description: t('contact.seoDescription'),
    path: '/contact',
  })

  const setField = (key: keyof typeof form, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.first_name.trim() || !form.contact.trim() || !form.subject.trim() || !form.message.trim()) {
      toast.error(t('contact.fillAll'))
      return
    }
    setSending(true)
    try {
      await contactService.sendMessage({
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        contact: form.contact.trim(),
        subject: form.subject.trim(),
        message: form.message.trim(),
      })
      setSent(true)
      setForm(prev => ({ ...prev, subject: '', message: '' }))
    } catch (err: unknown) {
      toast.error(getApiError(err, t('contact.sendError')))
    } finally {
      setSending(false)
    }
  }

  const inputClass = "w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-[#0D1B2A] placeholder-gray-400 focus:outline-none focus:border-[#C9A227]"

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-[#FBF7EF]/50 text-[#0D1B2A]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 lg:py-20">

        <Link to="/" className="inline-flex items-center gap-2 text-gray-500 hover:text-[#A07C12] transition-colors text-sm mb-8">
          <ArrowLeft className="w-4 h-4" /> {t('common.backHome')}
        </Link>

        <header className="text-center mb-12 animate-fade-in motion-reduce:animate-none">
          <p className="eyebrow block mb-2">{t('contact.eyebrow')}</p>
          <h1 className="font-display text-4xl md:text-5xl font-bold mb-4">
            {t('contact.titleStart')} <span className="text-[#C9A227]">{t('contact.titleAccent')}</span>
          </h1>
          <p className="text-gray-500 max-w-xl mx-auto">
            {t('contact.intro')}
          </p>
        </header>

        {sent ? (
          <div className="bg-white border border-[#C9A227]/30 rounded-3xl p-12 text-center shadow-sm animate-fade-in motion-reduce:animate-none">
            <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-5" />
            <h2 className="font-display text-2xl font-bold mb-2">{t('contact.sentTitle')}</h2>
            <p className="text-gray-500 mb-8">{t('contact.sentText')} <span className="font-semibold text-[#0D1B2A]">{form.contact}</span>.</p>
            <button onClick={() => setSent(false)}
              className="inline-flex items-center gap-2 px-7 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
              <MessageSquare className="w-4 h-4" /> {t('contact.another')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="bg-white border border-[#C9A227]/20 rounded-3xl p-8 md:p-10 shadow-sm space-y-5">
            <div className="grid sm:grid-cols-2 gap-5">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">{t('contact.firstName')}</label>
                <input value={form.first_name} onChange={e => setField('first_name', e.target.value)} placeholder={t('contact.firstNamePh')} className={inputClass} />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-gray-700">{t('contact.lastName')}</label>
                <input value={form.last_name} onChange={e => setField('last_name', e.target.value)} placeholder={t('contact.lastNamePh')} className={inputClass} />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">{t('contact.contact')}</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input value={form.contact} onChange={e => setField('contact', e.target.value)} placeholder={t('contact.contactPh')} className={`${inputClass} pl-11`} />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">{t('contact.subject')}</label>
              <input value={form.subject} onChange={e => setField('subject', e.target.value)} placeholder={t('contact.subjectPh')} className={inputClass} />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-gray-700">{t('contact.message')}</label>
              <textarea value={form.message} onChange={e => setField('message', e.target.value)} placeholder={t('contact.messagePh')} rows={6}
                className={`${inputClass} resize-none`} />
            </div>

            <button type="submit" disabled={sending}
              className="w-full inline-flex items-center justify-center gap-2 px-8 py-4 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all disabled:opacity-50">
              <Send className="w-4 h-4" /> {sending ? t('contact.sending') : t('contact.send')}
            </button>

            <p className="flex items-center justify-center gap-2 text-xs text-gray-400">
              <Phone className="w-3.5 h-3.5" /> {t('contact.delay')}
            </p>
          </form>
        )}
      </div>
    </div>
  )
}
