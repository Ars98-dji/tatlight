
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { lazy, Suspense, useEffect } from 'react'
import { Toaster } from 'react-hot-toast'
import { AuthProvider } from './hooks/AuthProvider'
import { CartProvider } from './hooks/CartProvider'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import Home from '@/pages/Home'
import MadeByBanner from './components/MadeByBanner'

const Category = lazy(() => import('@/pages/Category'))
const Product = lazy(() => import('@/pages/Product'))
const Payment = lazy(() => import('@/pages/Payment'))
const PaymentReturn = lazy(() => import('@/pages/PaymentReturn'))
const Dashboard = lazy(() => import('@/pages/Dashboard'))
const Admin = lazy(() => import('@/pages/Admin'))
const Auth = lazy(() => import('@/pages/Auth'))
const VerifyEmail = lazy(() => import('@/pages/VerifyEmail'))
const ResetPasswordConfirm = lazy(() => import('@/pages/ResetPasswordConfirm'))
const About = lazy(() => import('@/pages/About'))
const Offline = lazy(() => import('@/pages/Offline'))
const Cart = lazy(() => import('@/pages/Cart'))
const Privacy = lazy(() => import('@/pages/Privacy'))
const Terms = lazy(() => import('@/pages/Terms'))
const Security = lazy(() => import('@/pages/Security'))
const Contact = lazy(() => import('@/pages/Contact'))
const NotFound = lazy(() => import('@/pages/NotFound'))

const SITE_TITLES: Array<{ match: RegExp; title: string }> = [
  { match: /^\/$/, title: 'Tatlight - Plateforme Premium de Contenus Digitaux' },
  { match: /^\/categorie\//, title: 'Catégorie | Tatlight' },
  { match: /^\/produit\//, title: 'Produit | Tatlight' },
  { match: /^\/espace-utilisateur/, title: 'Mon espace | Tatlight' },
  { match: /^\/panier/, title: 'Panier | Tatlight' },
  { match: /^\/connexion|^\/login|^\/register/, title: 'Connexion | Tatlight' },
  { match: /^\/a-propos/, title: 'À propos | Tatlight' },
  { match: /^\/confidentialite/, title: 'Confidentialité | Tatlight' },
  { match: /^\/conditions/, title: 'Conditions d\u2019utilisation | Tatlight' },
  { match: /^\/securite/, title: 'Sécurité | Tatlight' },
  { match: /^\/paiement/, title: 'Paiement | Tatlight' },
]

function RouteTitle() {
  const location = useLocation()
  useEffect(() => {
    const match = SITE_TITLES.find((t) => t.match.test(location.pathname))
    if (match) document.title = match.title
  }, [location.pathname])
  return null
}

// Layout standard : header + contenu + footer pour toutes les pages internes.
// La page 404 est rendue hors de ce layout (plein écran, sans header ni footer).
function MainLayout() {
  return (
    <>
      <Header />
      <RouteTitle />
      <main>
        <Suspense fallback={
          <div className="min-h-[60vh] flex items-center justify-center">
            <div className="animate-spin w-10 h-10 border-4 border-[#C9A227] border-t-transparent rounded-full" />
          </div>
        }>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
        <div className="min-h-screen bg-white text-gray-900">
          <Toaster
            position="top-center"
            toastOptions={{
              style: {
                background: '#fff',
                color: '#1a1a1a',
                border: '1px solid rgba(212, 175, 55, 0.3)',
              },
              success: { iconTheme: { primary: '#C9A227', secondary: '#fff' } },
            }}
          />
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/categorie/:type" element={<Category />} />
              <Route path="/produit/:id" element={<Product />} />
              <Route path="/paiement/retour" element={<PaymentReturn />} />
              <Route path="/paiement/:id?" element={<Payment />} />
              <Route path="/espace-utilisateur" element={<Dashboard />} />
              <Route path="/compte/commandes" element={<Navigate to="/espace-utilisateur?tab=commandes" replace />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/connexion" element={<Auth />} />
              <Route path="/login" element={<Auth />} />
              <Route path="/register" element={<Auth />} />
              <Route path="/verify-email/:uid/:token" element={<VerifyEmail />} />
              <Route path="/reset-password/:uid/:token" element={<ResetPasswordConfirm />} />
              <Route path="/a-propos" element={<About />} />
              <Route path="/panier" element={<Cart />} />
              <Route path="/hors-connexion" element={<Offline />} />
              <Route path="/confidentialite" element={<Privacy />} />
              <Route path="/conditions" element={<Terms />} />
              <Route path="/securite" element={<Security />} />
              <Route path="/contact" element={<Contact />} />
            </Route>
            {/* 404 plein écran : aucun header/footer */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          <MadeByBanner siteName="TatLight" hideOn={/^\/paiement/} />
        </div>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
