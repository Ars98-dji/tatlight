import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { authService, getApiError } from '../services/api'
import Logo from '../components/Logo'
import toast from 'react-hot-toast'
import { useTranslation } from 'react-i18next'

type Status = 'loading' | 'success' | 'already' | 'error'

const COUNTDOWN_SECONDS = 3

export default function VerifyEmail() {
  const { uid, token } = useParams()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const [status, setStatus] = useState<Status>('loading')
  const [message, setMessage] = useState('')
  const [countdown, setCountdown] = useState(COUNTDOWN_SECONDS)
  const [resendEmail, setResendEmail] = useState('')
  const [resending, setResending] = useState(false)
  const [resent, setResent] = useState(false)
  const [authenticated, setAuthenticated] = useState(false)

  async function handleResend(e: React.FormEvent) {
    e.preventDefault()
    if (!resendEmail.trim()) return
    setResending(true)
    try {
      await authService.resendVerification(resendEmail.trim())
      setResent(true)
      toast.success(t('auth.resent'))
    } catch (error: unknown) {
      toast.error(getApiError(error, t('verifyEmail.resendError')))
    } finally {
      setResending(false)
    }
  }

  useEffect(() => {
    let mounted = true
    async function verify() {
      if (!uid || !token) {
        setStatus('error')
        setMessage(t('verifyEmail.invalidLink'))
        return
      }
      try {
        const data = await authService.verifyEmail(uid, token)
        if (!mounted) return
        const msg = data.message || t('verifyEmail.verified')
        if (msg.includes('déjà vérifié')) {
          setStatus('already')
        } else {
          setStatus('success')
        }
        setMessage(msg)
        setAuthenticated(!!data.tokens)
      } catch (error: unknown) {
        if (!mounted) return
        setStatus('error')
        setMessage(getApiError(error, t('verifyEmail.expired')))
      }
    }
    verify()
    return () => { mounted = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- verify once per link, not on language change
  }, [uid, token])

  useEffect(() => {
    if (status !== 'success' && status !== 'already') return
    const target = authenticated ? '/espace-utilisateur' : '/login'
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval)
          navigate(target, { replace: true })
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(interval)
  }, [status, authenticated, navigate])

  return (
    <div className="min-h-screen flex items-center justify-center py-20 px-4 relative overflow-hidden bg-[#FBF7EF]">
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        <div
          className="absolute left-1/2 -top-40 -translate-x-1/2 w-[800px] h-[600px] rounded-full"
          style={{ background: 'radial-gradient(ellipse at center, rgba(201,162,39,0.12), transparent 60%)' }}
        />
      </div>
      <div className="max-w-md w-full relative">
        <div className="bg-white rounded-3xl p-10 shadow-xl border border-[#C9A227]/20 animate-fade-in">
          <div className="text-center">
            <div className="flex justify-center mb-8">
              <Logo size={44} withWordmark={false} />
            </div>

            <div
              className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 transition-all duration-500 ${
                status === 'loading' ? 'bg-[#C9A227]/10'
                : status === 'success' ? 'bg-[#C9A227]/15 shadow-[0_0_40px_rgba(212,175,55,0.35)]'
                : status === 'already' ? 'bg-[#C9A227]/10'
                : 'bg-red-50'
              }`}
            >
              {status === 'loading' ? (
                <div className="w-10 h-10 border-4 border-[#C9A227]/20 border-t-[#C9A227] rounded-full animate-spin" />
              ) : status === 'success' ? (
                <svg className="w-10 h-10 text-[#C9A227]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path className="check-draw" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
              ) : status === 'already' ? (
                <svg className="w-10 h-10 text-[#C9A227]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path className="check-draw" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4" />
                </svg>
              ) : (
                <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 9v3.5m0 3.5h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                </svg>
              )}
            </div>

            {status === 'loading' && (
              <>
                <h1 className="text-2xl font-bold text-[#0D1B2A] mb-2">{t('verifyEmail.loadingTitle')}</h1>
                <p className="text-gray-500">{t('verifyEmail.loadingText')}</p>
              </>
            )}

            {status === 'success' && (
              <>
                <h1 className="text-2xl font-bold text-[#0D1B2A] mb-2">{t('verifyEmail.successTitle')}</h1>
                <p className="text-gray-500 mb-2">{t('verifyEmail.successText')}</p>
                <p className="text-sm text-gray-400 mb-8">
                  {t(authenticated ? 'verifyEmail.redirectSpace' : 'verifyEmail.redirectLogin', { count: countdown })}
                </p>
                <Link
                  to={authenticated ? '/espace-utilisateur' : '/login'}
                  className="inline-block w-full py-3.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all"
                >
                  {authenticated ? t('verifyEmail.goSpace') : t('verifyEmail.loginNow')}
                </Link>
                <p className="mt-6 text-xs text-gray-400">
                  {t('verifyEmail.secured')}
                </p>
              </>
            )}

            {status === 'already' && (
              <>
                <h1 className="text-2xl font-bold text-[#0D1B2A] mb-2">{t('verifyEmail.alreadyTitle')}</h1>
                <p className="text-gray-500 mb-2">{t('verifyEmail.alreadyText')}</p>
                <p className="text-sm text-gray-400 mb-8">
                  {t(authenticated ? 'verifyEmail.redirectSpace' : 'verifyEmail.redirectLogin', { count: countdown })}
                </p>
                <Link
                  to={authenticated ? '/espace-utilisateur' : '/login'}
                  className="inline-block w-full py-3.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all"
                >
                  {authenticated ? t('verifyEmail.goSpace') : t('verifyEmail.login')}
                </Link>
              </>
            )}

            {status === 'error' && (
              <>
                <h1 className="text-2xl font-bold text-[#0D1B2A] mb-2">{t('verifyEmail.errorTitle')}</h1>
                <p className="text-gray-500 mb-6">{message}</p>
                {resent ? (
                  <>
                    <div className="bg-[#C9A227]/10 border border-[#C9A227]/30 rounded-xl p-4 mb-6 text-sm text-gray-700">
                      {t('verifyEmail.resentText')}
                    </div>
                    <Link
                      to="/login"
                      className="inline-block w-full py-3.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all"
                    >
                      {t('verifyEmail.login')}
                    </Link>
                  </>
                ) : (
                  <form onSubmit={handleResend} className="space-y-4 mb-4">
                    <input
                      type="email"
                      required
                      value={resendEmail}
                      onChange={e => setResendEmail(e.target.value)}
                      placeholder={t('auth.emailPlaceholder')}
                      className="w-full px-4 py-3 bg-white border border-[#0D1B2A]/15 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] focus:ring-2 focus:ring-[#C9A227]/20 transition-all"
                    />
                    <button
                      type="submit"
                      disabled={resending}
                      className="w-full py-3.5 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {resending ? t('auth.sending') : t('verifyEmail.resend')}
                    </button>
                  </form>
                )}
                <p className="text-xs text-gray-400">
                  {t('verifyEmail.support')}
                </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
