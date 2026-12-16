import { useState } from "react"
import { Link } from 'react-router-dom'
import {Menu, X, User, ShoppingCart, LogOut} from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useCart } from '../hooks/useCart'
import Logo from './Logo'
import SearchBar from './SearchBar'
import LanguageSwitch from './LanguageSwitch'
import { useTranslation } from 'react-i18next'

const NAV = [
  { to: '/', key: 'home' },
  { to: '/categorie/ebooks', key: 'ebooks' },
  { to: '/categorie/templates', key: 'templates' },
  { to: '/categorie/formations', key: 'formations' },
  { to: '/a-propos', key: 'about' },
] as const

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const { user, logout } = useAuth()
  const { totalItems } = useCart()
  const { t } = useTranslation()
  const isAdmin = !!user && (user.is_staff || user.is_superuser)

  return (
    <header className="bg-[#0D1B2A] border-b border-[#C9A227]/20 sticky top-0 z-50 backdrop-blur-sm">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo */}
          <Logo />

          {/* Navigation Desktop */}
          <nav className="hidden md:flex items-center gap-6 lg:gap-8">
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} className="text-white/80 hover:text-[#C9A227] transition-colors font-medium">
                {t(`nav.${item.key}`)}
              </Link>
            ))}
          </nav>

          {/* Actions */}
          <div className="hidden md:flex items-center gap-3 lg:gap-4">
            <div className="hidden lg:block w-48 xl:w-64">
              <SearchBar />
            </div>
            <LanguageSwitch />
            <Link to="/panier" aria-label={t('nav.cart')} className="relative p-2 rounded-full hover:bg-[#C9A227]/10 transition-colors">
              <ShoppingCart className="w-5 h-5 text-[#C9A227]" />
              {totalItems > 0 && (
                <span className="absolute -top-1 -right-1 w-5 h-5 bg-[#C9A227] text-[#0D1B2A] text-xs font-bold rounded-full flex items-center justify-center">
                  {totalItems}
                </span>
              )}
            </Link>
            {user ? (
              <div className="flex items-center gap-3">
                <Link to={isAdmin ? '/admin' : '/espace-utilisateur'} className="flex items-center gap-2 px-4 py-2 bg-[#C9A227]/10 border border-[#C9A227]/20 rounded-full hover:bg-[#C9A227]/20 transition-all">
                  <div className="w-7 h-7 rounded-full bg-[#C9A227] overflow-hidden flex items-center justify-center">
                    {user.avatar ? (
                      <img src={user.avatar} alt={user.full_name || user.email} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[#0D1B2A] text-xs font-bold">{user.first_name?.charAt(0) || user.email?.charAt(0)}</span>
                    )}
                  </div>
                  <span className="text-white/90 text-sm font-medium">{user.first_name || t('nav.account')}</span>
                </Link>
                <button onClick={logout} className="p-2 rounded-full hover:bg-red-500/10 transition-colors" title={t('nav.logout')} aria-label={t('nav.logout')}>
                  <LogOut className="w-4 h-4 text-red-400" />
                </button>
              </div>
            ) : (
              <Link 
                to="/login"
                className="flex items-center gap-2 px-6 py-2 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all"
              >
                <User className="w-4 h-4" />
                {t('nav.login')}
              </Link>
            )}
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center gap-2">
          <LanguageSwitch />
          <button
            className="p-2 text-[#C9A227]"
            aria-label={isMenuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <nav className="md:hidden mt-4 pb-4 flex flex-col gap-4">
            <SearchBar variant="mobile" onNavigate={() => setIsMenuOpen(false)} />
            {NAV.map((item) => (
              <Link key={item.to} to={item.to} onClick={() => setIsMenuOpen(false)} className="text-white/80 hover:text-[#C9A227] transition-colors font-medium">
                {t(`nav.${item.key}`)}
              </Link>
            ))}
            {user ? (
              <div className="flex flex-col gap-2 pt-2 border-t border-[#C9A227]/20">
                <Link to={isAdmin ? '/admin' : '/espace-utilisateur'} onClick={() => setIsMenuOpen(false)} className="flex items-center gap-2 text-white/80 hover:text-[#C9A227] transition-colors font-medium">
                  <User className="w-4 h-4" /> {isAdmin ? t('nav.admin') : t('nav.account')}
                </Link>
                <button onClick={() => { logout(); setIsMenuOpen(false); }} className="flex items-center gap-2 text-red-400 hover:text-red-300 transition-colors font-medium text-left">
                  <LogOut className="w-4 h-4" /> {t('nav.logout')}
                </button>
              </div>
            ) : (
              <Link 
                to="/login"
                onClick={() => setIsMenuOpen(false)}
                className="flex items-center justify-center gap-2 px-6 py-2 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold"
              >
                <User className="w-4 h-4" />
                {t('nav.login')}
              </Link>
            )}
          </nav>
        )}
      </div>
    </header>
  )
}
