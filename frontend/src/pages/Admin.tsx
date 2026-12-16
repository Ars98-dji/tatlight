import { useState, useEffect } from "react"
import { Navigate, useNavigate } from 'react-router-dom'
import {Package, TrendingUp, Users, DollarSign, Plus, Trash2, Edit, Image as ImageIcon, Tag, BarChart3, ShieldAlert, X, Search, Save, RefreshCw, Gift, MessageSquare, Star, ShoppingBag, Mail, Award, Download, ChevronRight, ChevronDown, FileText, UploadCloud} from 'lucide-react'
import { productService, orderService, adminService, newsletterService, loyaltyService, contactService, getApiError, type Payload, type ContactMessage } from '../services/api'
import { useAuth } from '../hooks/useAuth'
import toast from 'react-hot-toast'

interface AdminProduct {
  id: string; title: string; slug: string; type: string; price: string;
  sales_count: number; is_active: boolean; category_name?: string;
  category?: number; description?: string; short_description?: string;
  compare_price?: string; format?: string; file_size?: string; image?: string;
  file?: string;
  is_featured?: boolean; is_digital?: boolean; features?: string[];
}

interface AdminCoupon {
  id: string; code: string; discount_type: string; discount_percent: number;
  discount_amount: string; used_count: number; max_uses: number;
  is_active: boolean; min_purchase?: string; valid_from?: string; valid_to?: string;
}

interface AdminUser {
  id: string; email: string; first_name: string; last_name: string;
  full_name: string; is_staff: boolean; is_superuser: boolean;
  is_active: boolean; is_verified: boolean; date_joined: string;
  total_purchases: number; loyalty_tier: string;
  avatar?: string; phone_number?: string; address_line1?: string;
  address_line2?: string; city?: string; postal_code?: string; country?: string;
  newsletter_subscribed?: boolean; language_preference?: string; last_login?: string | null;
  loyalty_points?: number;
}

interface AdminOrder {
  id: string; order_number: string; status: string;
  total_amount: string; payment_method: string;
  items_count: number; created_at: string;
}

interface AdminOrderDetail extends AdminOrder {
  billing_name: string; billing_email: string; billing_address: string;
  discount_amount: string; coupon: number | null; notes: string;
  user: string | null;
  items: Array<{ id: string; product: string | null; product_title: string; product_price: string; quantity: number; total_price: string }>;
}

interface NewsletterSubscriber {
  id: number; email: string; is_active: boolean; created_at: string;
}

interface AdminReward {
  id: number; name: string; description: string; points_required: number;
  image: string | null; stock: number; is_active: boolean; created_at: string;
}

interface AdminTransaction {
  id: number; user: string; user_email: string; points: number;
  transaction_type: string; description: string; reference: string; created_at: string;
}

interface AdminRedemption {
  id: number; user: string; user_email: string; reward: number;
  reward_name: string; points_spent: number; created_at: string;
}

interface Category {
  id: number; name: string; slug: string; product_count: number;
}

interface AdminReview {
  id: string; user: string; user_name: string; user_email: string;
  product: string; product_title: string; product_slug: string;
  rating: number; comment: string; created_at: string;
}

interface GalleryImage {
  id: string; image: string;
}

interface ProductPayload {
  category: string; type: string; title: string; slug: string;
  description: string; short_description: string; price: string;
  compare_price: string | null; format: string; file_size: string;
  is_featured: boolean; is_active: boolean; is_digital: boolean;
  features: string[];
  __formData?: FormData;
}

interface CouponPayload {
  code: string; discount_type: string; discount_percent: number;
  discount_amount: string; min_purchase: string; max_uses: number;
  is_active: boolean; valid_from: string; valid_to: string;
}

interface RewardPayload {
  name: string; description: string; points_required: number;
  stock: number; is_active: boolean;
}

type TabId = 'dashboard' | 'products' | 'users' | 'coupons' | 'categories' | 'reviews' | 'orders' | 'newsletter' | 'loyalty' | 'messages'
type LoyaltySubTab = 'rewards' | 'transactions' | 'redemptions'

interface ProductFormData {
  category: string; type: string; title: string; slug: string;
  description: string; short_description: string; price: string;
  compare_price: string; format: string; file_size: string;
  is_featured: boolean; is_active: boolean; is_digital: boolean;
  features: string;
}

const emptyProductForm: ProductFormData = {
  category: '', type: 'ebook', title: '', slug: '', description: '',
  short_description: '', price: '', compare_price: '', format: '',
  file_size: '', is_featured: false, is_active: true, is_digital: true, features: ''
}

interface CouponFormData {
  code: string; discount_type: string; discount_percent: string;
  discount_amount: string; min_purchase: string; max_uses: string;
  is_active: boolean; valid_from: string; valid_to: string;
}

const emptyCouponForm: CouponFormData = {
  code: '', discount_type: 'percent', discount_percent: '10',
  discount_amount: '0', min_purchase: '0', max_uses: '0',
  is_active: true, valid_from: '', valid_to: ''
}

interface RewardFormData {
  name: string; description: string; points_required: string;
  stock: string; is_active: boolean;
}

const emptyRewardForm: RewardFormData = {
  name: '', description: '', points_required: '', stock: '0', is_active: true
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'En attente', completed: 'Terminée', cancelled: 'Annulée', refunded: 'Remboursée',
}

const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-500/20 text-yellow-600',
  completed: 'bg-green-500/20 text-green-600',
  cancelled: 'bg-red-500/20 text-red-500',
  refunded: 'bg-purple-500/20 text-purple-500',
}

const PAYMENT_LABELS: Record<string, string> = {
  stripe: 'Carte', flutterwave: 'Mobile Money', fedapay: 'FedaPay', free: 'Gratuit',
}

const formatFileSize = (bytes: number) => {
  if (!bytes || bytes <= 0) return ''
  const units = ['octets', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1)
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

const fileInputId = 'product-file-input'

export default function Admin() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const [activeTab, setActiveTab] = useState<TabId>('dashboard')

  const [products, setProducts] = useState<AdminProduct[]>([])
  const [coupons, setCoupons] = useState<AdminCoupon[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [reviews, setReviews] = useState<AdminReview[]>([])
  const [loading, setLoading] = useState(false)
  const [userSearch, setUserSearch] = useState('')

  const [orderDetails, setOrderDetails] = useState<Record<string, AdminOrderDetail>>({})
  const [expandedOrder, setExpandedOrder] = useState<string | null>(null)
  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [updatingOrder, setUpdatingOrder] = useState<string | null>(null)

  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([])
  const [subscriberSearch, setSubscriberSearch] = useState('')
  const [exporting, setExporting] = useState(false)

  const [userModalOpen, setUserModalOpen] = useState(false)
  const [userForm, setUserForm] = useState<AdminUser | null>(null)
  const [savingUser, setSavingUser] = useState(false)

  const [messages, setMessages] = useState<ContactMessage[]>([])
  const [messageSearch, setMessageSearch] = useState('')
  const [expandedMessage, setExpandedMessage] = useState<number | null>(null)

  const [rewards, setRewards] = useState<AdminReward[]>([])
  const [transactions, setTransactions] = useState<AdminTransaction[]>([])
  const [redemptions, setRedemptions] = useState<AdminRedemption[]>([])
  const [loyaltySubTab, setLoyaltySubTab] = useState<LoyaltySubTab>('rewards')

  const [showRewardModal, setShowRewardModal] = useState(false)
  const [editingReward, setEditingReward] = useState<AdminReward | null>(null)
  const [rewardForm, setRewardForm] = useState<RewardFormData>(emptyRewardForm)
  const [rewardImage, setRewardImage] = useState<File | null>(null)
  const [rewardImagePreview, setRewardImagePreview] = useState('')

  const [showProductModal, setShowProductModal] = useState(false)
  const [editingProduct, setEditingProduct] = useState<AdminProduct | null>(null)
  const [productForm, setProductForm] = useState<ProductFormData>(emptyProductForm)

  const [showCouponModal, setShowCouponModal] = useState(false)
  const [editingCoupon, setEditingCoupon] = useState<AdminCoupon | null>(null)
  const [couponForm, setCouponForm] = useState<CouponFormData>(emptyCouponForm)

  const [showCategoryModal, setShowCategoryModal] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [categoryName, setCategoryName] = useState('')
  const [categoryDescription, setCategoryDescription] = useState('')

  const [mainImage, setMainImage] = useState<File | null>(null)
  const [mainImagePreview, setMainImagePreview] = useState<string>('')
  const [galleryFiles, setGalleryFiles] = useState<File[]>([])
  const [galleryPreviews, setGalleryPreviews] = useState<string[]>([])
  const [existingGallery, setExistingGallery] = useState<GalleryImage[]>([])
  const [productFile, setProductFile] = useState<File | null>(null)
  const [existingFileUrl, setExistingFileUrl] = useState<string | null>(null)

  useEffect(() => {
    if (activeTab === 'dashboard') { loadProducts(); loadUsers(); loadOrders(); }
    if (activeTab === 'products') loadProducts()
    if (activeTab === 'users') loadUsers()
    if (activeTab === 'coupons') loadCoupons()
    if (activeTab === 'categories') loadCategories()
    if (activeTab === 'reviews') loadReviews()
    if (activeTab === 'orders') loadOrders()
    if (activeTab === 'newsletter') loadSubscribers()
    if (activeTab === 'loyalty') { loadRewards(); loadTransactions(); loadRedemptions(); }
    if (activeTab === 'messages') loadMessages()
  }, [activeTab])

  const loadProducts = async () => {
    setLoading(true)
    try {
      const data = await productService.adminGetProducts()
      setProducts(Array.isArray(data) ? data : data.results || [])
    } catch { toast.error('Erreur chargement produits') }
    finally { setLoading(false) }
  }

  const loadUsers = async () => {
    setLoading(true)
    try {
      const data = await adminService.getUsers()
      if (data && Array.isArray(data.results)) setUsers(data.results)
      else if (Array.isArray(data)) setUsers(data)
      else console.warn('Users API: format inattendu', data)
    } catch (e) { console.error('Erreur chargement utilisateurs', e) }
    finally { setLoading(false) }
  }

  const loadCoupons = async () => {
    setLoading(true)
    try {
      const data = await orderService.getCoupons()
      setCoupons(Array.isArray(data) ? data : data.results || [])
    } catch { /* ignore */ }
    finally { setLoading(false) }
  }

  const loadOrders = async () => {
    try {
      const data = await orderService.adminGetOrders()
      setOrders(Array.isArray(data) ? data : data.results || [])
    } catch { /* ignore */ }
  }

  const loadCategories = async () => {
    setLoading(true)
    try {
      const data = await productService.getCategories()
      setCategories(Array.isArray(data) ? data : data.results || [])
    } catch { toast.error('Erreur chargement catégories') }
    finally { setLoading(false) }
  }

  const loadReviews = async () => {
    setLoading(true)
    try {
      const data = await productService.adminGetReviews()
      setReviews(Array.isArray(data) ? data : data.results || [])
    } catch { toast.error('Erreur chargement avis') }
    finally { setLoading(false) }
  }

  const loadSubscribers = async () => {
    setLoading(true)
    try {
      const data = await newsletterService.adminGetSubscribers()
      setSubscribers(Array.isArray(data) ? data : data.results || [])
    } catch { toast.error('Erreur chargement abonnés') }
    finally { setLoading(false) }
  }

  const loadRewards = async () => {
    try {
      const data = await loyaltyService.adminGetRewards()
      setRewards(Array.isArray(data) ? data : data.results || [])
    } catch { /* ignore */ }
  }

  const loadTransactions = async () => {
    try {
      const data = await loyaltyService.adminGetTransactions()
      setTransactions(Array.isArray(data) ? data : data.results || [])
    } catch { /* ignore */ }
  }

  const loadRedemptions = async () => {
    try {
      const data = await loyaltyService.adminGetRedemptions()
      setRedemptions(Array.isArray(data) ? data : data.results || [])
    } catch { /* ignore */ }
  }

  const errMsg = (e: unknown, fallback: string) => getApiError(e, fallback)

  const handleDeleteReview = async (id: string) => {
    if (!confirm('Supprimer cet avis ?')) return
    try {
      await productService.adminDeleteReview(id)
      toast.success('Avis supprimé')
      loadReviews()
    } catch (e) { toast.error(errMsg(e, 'Erreur suppression avis')) }
  }

  const handleDeleteProduct = async (slug: string) => {
    if (!confirm('Supprimer ce produit ?')) return
    try {
      await productService.adminDeleteProduct(slug)
      toast.success('Produit supprimé')
      loadProducts()
    } catch (e) { toast.error(errMsg(e, 'Erreur lors de la suppression')) }
  }

  const openProductModal = async (product?: AdminProduct) => {
    setMainImage(null)
    setMainImagePreview('')
    setGalleryFiles([])
    setGalleryPreviews([])
    setExistingGallery([])
    setProductFile(null)
    // The paid file is private: the API only says whether one is attached.
    setExistingFileUrl((product as { has_file?: boolean } | null)?.has_file ? 'attached' : null)

    if (product) {
      setEditingProduct(product)
      setProductForm({
        category: product.category?.toString() || '',
        type: product.type, title: product.title, slug: product.slug,
        description: product.description || '', short_description: product.short_description || '',
        price: product.price, compare_price: product.compare_price || '',
        format: product.format || '', file_size: product.file_size || '',
        is_featured: product.is_featured || false, is_active: product.is_active,
        is_digital: product.is_digital ?? true,
        features: Array.isArray(product.features) ? product.features.join(', ') : '',
      })
      if (product.image) setMainImagePreview(product.image)
      try {
        const gallery = await productService.adminGetProductGallery(product.slug)
        setExistingGallery(Array.isArray(gallery) ? gallery : gallery.results || [])
      } catch { /* ignore */ }
    } else {
      setEditingProduct(null)
      setProductForm(emptyProductForm)
    }
    setShowProductModal(true)
  }

  const handleSaveProduct = async () => {
    if (!productForm.title || !productForm.price) {
      toast.error('Titre et prix requis')
      return
    }
    try {
      const data: ProductPayload = {
        category: productForm.category, type: productForm.type,
        title: productForm.title, slug: productForm.slug,
        description: productForm.description, short_description: productForm.short_description,
        price: productForm.price, compare_price: productForm.compare_price || null,
        format: productForm.format, file_size: productForm.file_size,
        is_featured: productForm.is_featured, is_active: productForm.is_active,
        is_digital: productForm.is_digital,
        features: productForm.features.split(',').map(f => f.trim()).filter(Boolean),
      }

      const hasFiles = mainImage || galleryFiles.length > 0 || !!productFile
      if (hasFiles) {
        const fd = new FormData()
        Object.entries(data).forEach(([k, v]) => { if (k !== 'features' && v !== '' && v !== null) fd.append(k, v as string | Blob) })
        fd.append('features', JSON.stringify(data.features))
        if (mainImage) fd.append('image', mainImage)
        galleryFiles.forEach(f => fd.append('gallery', f))
        if (productFile) fd.append('file', productFile)
        data.__formData = fd
      }

      if (editingProduct) {
        const payload: Payload = hasFiles ? data.__formData! : data
        await productService.adminUpdateProduct(editingProduct.slug, payload)
        toast.success('Produit mis à jour')
      } else {
        const payload: Payload = hasFiles ? data.__formData! : data
        await productService.adminCreateProduct(payload)
        toast.success('Produit créé')
      }
      setShowProductModal(false)
      loadProducts()
    } catch (e: unknown) {
      toast.error(getApiError(e, 'Erreur lors de la sauvegarde'))
    }
  }

  const openCouponModal = (coupon?: AdminCoupon) => {
    if (coupon) {
      setEditingCoupon(coupon)
      setCouponForm({
        code: coupon.code, discount_type: coupon.discount_type,
        discount_percent: coupon.discount_percent.toString(),
        discount_amount: coupon.discount_amount,
        min_purchase: coupon.min_purchase || '0',
        max_uses: coupon.max_uses.toString(),
        is_active: coupon.is_active,
        valid_from: coupon.valid_from ? coupon.valid_from.slice(0, 16) : '',
        valid_to: coupon.valid_to ? coupon.valid_to.slice(0, 16) : '',
      })
    } else {
      setEditingCoupon(null)
      setCouponForm(emptyCouponForm)
    }
    setShowCouponModal(true)
  }

  const handleSaveCoupon = async () => {
    if (!couponForm.code || !couponForm.valid_to) {
      toast.error('Code et date de fin requis')
      return
    }
    try {
      const data: CouponPayload = {
        code: couponForm.code.toUpperCase(), discount_type: couponForm.discount_type,
        discount_percent: parseInt(couponForm.discount_percent) || 0,
        discount_amount: couponForm.discount_amount,
        min_purchase: couponForm.min_purchase || '0',
        max_uses: parseInt(couponForm.max_uses) || 0,
        is_active: couponForm.is_active,
        valid_from: couponForm.valid_from || new Date().toISOString().slice(0, 16),
        valid_to: couponForm.valid_to,
      }
      if (editingCoupon) {
        await orderService.updateCoupon(editingCoupon.id, data)
        toast.success('Coupon mis à jour')
      } else {
        await orderService.createCoupon(data)
        toast.success('Coupon créé')
      }
      setShowCouponModal(false)
      loadCoupons()
    } catch (e: unknown) {
      toast.error(getApiError(e, 'Erreur lors de la sauvegarde'))
    }
  }

  const handleDeleteCoupon = async (id: string) => {
    if (!confirm('Supprimer ce coupon ?')) return
    try {
      await orderService.deleteCoupon(id)
      toast.success('Coupon supprimé')
      loadCoupons()
    } catch (e) { toast.error(errMsg(e, 'Erreur lors de la suppression')) }
  }

  const handleToggleUserStatus = async (u: AdminUser) => {
    try {
      await adminService.updateUser(u.id, { is_active: !u.is_active })
      toast.success(`Utilisateur ${u.is_active ? 'désactivé' : 'activé'}`)
      loadUsers()
    } catch { toast.error('Erreur') }
  }

  const handleToggleUserStaff = async (u: AdminUser) => {
    try {
      await adminService.updateUser(u.id, { is_staff: !u.is_staff })
      toast.success(`Rôle ${u.is_staff ? 'retiré' : 'attribué'}`)
      loadUsers()
    } catch { toast.error('Erreur') }
  }

  const handleDeleteUser = async (id: string) => {
    if (!confirm('Supprimer définitivement cet utilisateur ?')) return
    try {
      await adminService.deleteUser(id)
      toast.success('Utilisateur supprimé')
      loadUsers()
    } catch (e) { toast.error(errMsg(e, 'Erreur lors de la suppression')) }
  }

  const openUserModal = async (u: AdminUser) => {
    setSavingUser(false)
    try {
      const detail = await adminService.getUser(u.id)
      setUserForm(detail)
    } catch {
      setUserForm(u)
    }
    setUserModalOpen(true)
  }

  const setUserField = <K extends keyof AdminUser>(key: K, value: AdminUser[K]) => {
    setUserForm(prev => (prev ? { ...prev, [key]: value } : prev))
  }

  const handleSaveUser = async () => {
    if (!userForm) return
    setSavingUser(true)
    try {
      const data: Payload = {
        first_name: userForm.first_name,
        last_name: userForm.last_name,
        phone_number: userForm.phone_number || '',
        address_line1: userForm.address_line1 || '',
        address_line2: userForm.address_line2 || '',
        city: userForm.city || '',
        postal_code: userForm.postal_code || '',
        country: userForm.country || '',
        language_preference: userForm.language_preference || 'fr',
        newsletter_subscribed: !!userForm.newsletter_subscribed,
        is_active: userForm.is_active,
        is_staff: userForm.is_staff,
        is_superuser: userForm.is_superuser,
      }
      await adminService.updateUser(userForm.id, data)
      toast.success('Utilisateur mis à jour')
      setUserModalOpen(false)
      loadUsers()
    } catch (e: unknown) {
      toast.error(getApiError(e, 'Erreur lors de la mise à jour'))
    } finally {
      setSavingUser(false)
    }
  }

  const loadMessages = async () => {
    try {
      const data = await contactService.adminGetMessages()
      setMessages(Array.isArray(data) ? data : data.results || [])
    } catch { /* ignore */ }
  }

  const handleToggleMessageRead = async (m: ContactMessage) => {
    try {
      await contactService.adminUpdateMessage(m.id, { is_read: !m.is_read })
      toast.success(m.is_read ? 'Marqué non lu' : 'Marqué lu')
      loadMessages()
    } catch (e: unknown) { toast.error(getApiError(e, 'Erreur')) }
  }

  const handleDeleteMessage = async (id: number) => {
    if (!confirm('Supprimer ce message ?')) return
    try {
      await contactService.adminDeleteMessage(id)
      toast.success('Message supprimé')
      loadMessages()
    } catch (e: unknown) { toast.error(getApiError(e, 'Erreur')) }
  }

  const handleSaveCategory = async () => {
    if (!categoryName) { toast.error('Nom requis'); return }
    try {
      if (editingCategory) {
        await productService.adminUpdateCategory(editingCategory.id, { name: categoryName, description: categoryDescription })
        toast.success('Catégorie mise à jour')
      } else {
        await productService.adminCreateCategory({ name: categoryName, description: categoryDescription })
        toast.success('Catégorie créée')
      }
      setShowCategoryModal(false); setCategoryName(''); setCategoryDescription('')
      loadCategories()
    } catch (e: unknown) { toast.error(getApiError(e, 'Erreur')) }
  }

  const handleDeleteCategory = async (id: number) => {
    if (!confirm('Supprimer cette catégorie ? Ses produits seront également supprimés.')) return
    try {
      await productService.adminDeleteCategory(id)
      toast.success('Catégorie supprimée')
      loadCategories()
    } catch (e) { toast.error(errMsg(e, 'Erreur')) }
  }

  const handleExpandOrder = async (order: AdminOrder) => {
    if (expandedOrder === order.id) { setExpandedOrder(null); return }
    setExpandedOrder(order.id)
    if (!orderDetails[order.id]) {
      try {
        const detail = await orderService.adminGetOrder(order.id)
        setOrderDetails(prev => ({ ...prev, [order.id]: detail }))
      } catch { toast.error('Erreur chargement du détail') }
    }
  }

  const handleUpdateOrderStatus = async (order: AdminOrder, newStatus: string) => {
    if (order.status === newStatus) return
    setUpdatingOrder(order.id)
    try {
      await orderService.adminUpdateOrder(order.id, { status: newStatus })
      toast.success(`Commande ${newStatus === 'completed' ? 'validée' : newStatus === 'cancelled' ? 'annulée' : 'mise à jour'}`)
      loadOrders()
      if (orderDetails[order.id]) {
        const detail = await orderService.adminGetOrder(order.id)
        setOrderDetails(prev => ({ ...prev, [order.id]: detail }))
      }
    } catch (e) { toast.error(errMsg(e, 'Erreur mise à jour du statut')) }
    finally { setUpdatingOrder(null) }
  }

  const handleToggleSubscriber = async (s: NewsletterSubscriber) => {
    try {
      await newsletterService.adminUpdateSubscriber(s.id, { is_active: !s.is_active })
      toast.success(`Abonné ${s.is_active ? 'désactivé' : 'activé'}`)
      loadSubscribers()
    } catch { toast.error('Erreur') }
  }

  const handleDeleteSubscriber = async (id: number) => {
    if (!confirm('Supprimer cet abonné ?')) return
    try {
      await newsletterService.adminDeleteSubscriber(id)
      toast.success('Abonné supprimé')
      loadSubscribers()
    } catch (e) { toast.error(errMsg(e, 'Erreur')) }
  }

  const handleExportSubscribers = async () => {
    setExporting(true)
    try {
      const blob = await newsletterService.adminExportSubscribers()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'abonnes-newsletter.csv'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Export CSV téléchargé')
    } catch { toast.error('Erreur export') }
    finally { setExporting(false) }
  }

  const openRewardModal = (reward?: AdminReward) => {
    setRewardImage(null)
    setRewardImagePreview('')
    if (reward) {
      setEditingReward(reward)
      setRewardForm({
        name: reward.name, description: reward.description || '',
        points_required: reward.points_required.toString(),
        stock: reward.stock.toString(), is_active: reward.is_active,
      })
      if (reward.image) setRewardImagePreview(reward.image)
    } else {
      setEditingReward(null)
      setRewardForm(emptyRewardForm)
    }
    setShowRewardModal(true)
  }

  const handleSaveReward = async () => {
    if (!rewardForm.name || !rewardForm.points_required) {
      toast.error('Nom et points requis')
      return
    }
    const data: RewardPayload = {
      name: rewardForm.name,
      description: rewardForm.description,
      points_required: parseInt(rewardForm.points_required) || 0,
      stock: parseInt(rewardForm.stock) || 0,
      is_active: rewardForm.is_active,
    }
    try {
      const hasImage = !!rewardImage
      const payload = hasImage
        ? (() => {
            const fd = new FormData()
            Object.entries(data).forEach(([k, v]) => { if (v !== '' && v !== null) fd.append(k, v as string | Blob) })
            fd.append('image', rewardImage!)
            return fd
          })()
        : data
      if (editingReward) {
        await loyaltyService.adminUpdateReward(editingReward.id, payload)
        toast.success('Récompense mise à jour')
      } else {
        await loyaltyService.adminCreateReward(payload)
        toast.success('Récompense créée')
      }
      setShowRewardModal(false)
      loadRewards()
    } catch (e: unknown) { toast.error(getApiError(e, 'Erreur lors de la sauvegarde')) }
  }

  const handleDeleteReward = async (id: number) => {
    if (!confirm('Supprimer cette récompense ?')) return
    try {
      await loyaltyService.adminDeleteReward(id)
      toast.success('Récompense supprimée')
      loadRewards()
    } catch (e) { toast.error(errMsg(e, 'Erreur')) }
  }

  const totalSales = products.reduce((s, p) => s + p.sales_count, 0)
  const activeProducts = products.filter(p => p.is_active).length
  const totalRevenue = orders.reduce((s, o) => s + parseFloat(o.total_amount || '0'), 0)
  const completedOrders = orders.filter(o => o.status === 'completed')

  const filteredUsers = users.filter(u =>
    u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.full_name.toLowerCase().includes(userSearch.toLowerCase())
  )

  const filteredOrders = orders.filter(o =>
    o.order_number.toLowerCase().includes(orderSearch.toLowerCase()) &&
    (orderStatusFilter === 'all' || o.status === orderStatusFilter)
  )

  const filteredSubscribers = subscribers.filter(s =>
    s.email.toLowerCase().includes(subscriberSearch.toLowerCase())
  )

  const filteredMessages = messages.filter(m =>
    `${m.first_name} ${m.last_name} ${m.contact} ${m.subject} ${m.message}`.toLowerCase().includes(messageSearch.toLowerCase())
  )

  if (authLoading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  if (!user.is_staff && !user.is_superuser) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center py-20">
        <div className="text-center max-w-md">
          <ShieldAlert className="w-20 h-20 text-red-400 mx-auto mb-6" />
          <h1 className="text-3xl font-bold text-gray-900 mb-4">Accès <span className="text-red-400">Refusé</span></h1>
          <p className="text-gray-500 mb-8">Vous n'avez pas les droits d'administration nécessaires.</p>
          <button onClick={() => navigate('/')} className="px-8 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
            Retour à l'accueil
          </button>
        </div>
      </div>
    )
  }

  const tabs = [
    { id: 'dashboard' as TabId, label: 'Vue d\'ensemble', icon: BarChart3 },
    { id: 'products' as TabId, label: 'Produits', icon: Package },
    { id: 'categories' as TabId, label: 'Catégories', icon: Tag },
    { id: 'orders' as TabId, label: 'Commandes', icon: ShoppingBag },
    { id: 'users' as TabId, label: 'Utilisateurs', icon: Users },
    { id: 'coupons' as TabId, label: 'Coupons', icon: Gift },
    { id: 'newsletter' as TabId, label: 'Newsletter', icon: Mail },
    { id: 'loyalty' as TabId, label: 'Fidélité', icon: Award },
    { id: 'reviews' as TabId, label: 'Avis', icon: MessageSquare },
    { id: 'messages' as TabId, label: `Messages${messages.filter(m => !m.is_read).length ? ` (${messages.filter(m => !m.is_read).length})` : ''}`, icon: Mail },
  ]

  return (
    <div className="min-h-screen bg-white py-12">
      <div className="container mx-auto px-4">
        <div className="mb-8">
          <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-2">
            Tableau de <span className="text-[#C9A227]">Bord</span>
          </h1>
          <p className="text-gray-500">Gérez votre plateforme Tatlight</p>
        </div>

        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          {tabs.map((tab) => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-6 py-3 rounded-full font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? 'bg-[#C9A227] text-[#0D1B2A]'
                  : 'bg-[#C9A227]/10 text-gray-600 hover:bg-[#C9A227]/20 hover:text-gray-900'
              }`}
            >
              <tab.icon className="w-4 h-4" /> {tab.label}
            </button>
          ))}
        </div>

        {/* === DASHBOARD === */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {[
                { label: 'Produits', value: products.length.toString(), change: `${activeProducts} actifs`, icon: Package, color: 'from-[#C9A227]/20 to-[#C9A227]/5' },
                { label: 'Ventes', value: totalSales.toString(), change: `${completedOrders.length} commandes`, icon: TrendingUp, color: 'from-green-500/20 to-green-500/5' },
                { label: 'Revenus', value: `${totalRevenue.toFixed(0)}€`, change: `${orders.length} commandes`, icon: DollarSign, color: 'from-blue-500/20 to-blue-500/5' },
                { label: 'Utilisateurs', value: users.length.toString(), change: `${users.filter(u => u.is_active).length} actifs`, icon: Users, color: 'from-purple-500/20 to-purple-500/5' },
              ].map((stat, i) => (
                <div key={i} className={`p-6 bg-gradient-to-br ${stat.color} border border-[#C9A227]/20 rounded-2xl`}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 bg-[#C9A227]/20 rounded-xl flex items-center justify-center">
                      <stat.icon className="w-6 h-6 text-[#C9A227]" />
                    </div>
                    <span className="text-green-400 text-sm font-semibold">{stat.change}</span>
                  </div>
                  <div className="text-3xl font-bold text-gray-900 mb-1">{stat.value}</div>
                  <div className="text-gray-500 text-sm">{stat.label}</div>
                </div>
              ))}
            </div>

            <div className="p-8 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-3xl">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Top <span className="text-[#C9A227]">Produits</span>
                </h2>
                <button onClick={() => setActiveTab('products')} className="text-[#C9A227] hover:text-gray-900 transition-colors">Gérer</button>
              </div>
              <div className="space-y-4">
                {[...products].sort((a, b) => b.sales_count - a.sales_count).slice(0, 5).map(p => (
                  <div key={p.id} className="flex items-center justify-between p-4 bg-gray-50/50 rounded-xl">
                    <div className="flex-grow">
                      <h3 className="text-gray-900 font-semibold mb-1">{p.title}</h3>
                      <div className="flex items-center gap-4 text-sm text-gray-500">
                        <span>{p.sales_count} ventes</span>
                        <span className="text-[#C9A227]">{p.price}€</span>
                      </div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${p.is_active ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                      {p.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </div>
                ))}
                {products.length === 0 && <p className="text-gray-500 text-center py-4">Aucun produit</p>}
              </div>
            </div>

            <div className="p-8 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-3xl">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  Dernières <span className="text-[#C9A227]">Commandes</span>
                </h2>
                <button onClick={() => setActiveTab('coupons')} className="text-[#C9A227] hover:text-gray-900 transition-colors">Voir tout</button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-500 border-b border-[#C9A227]/20">
                      <th className="text-left py-3 px-2">N°</th>
                      <th className="text-left py-3 px-2">Statut</th>
                      <th className="text-right py-3 px-2">Montant</th>
                      <th className="text-right py-3 px-2">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 5).map(o => (
                      <tr key={o.id} className="border-b border-gray-100">
                        <td className="py-3 px-2 font-medium text-gray-900">{o.order_number}</td>
                        <td className="py-3 px-2">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            o.status === 'completed' ? 'bg-green-500/20 text-green-500' :
                            o.status === 'cancelled' ? 'bg-red-500/20 text-red-400' :
                            'bg-yellow-500/20 text-yellow-500'
                          }`}>{o.status}</span>
                        </td>
                        <td className="py-3 px-2 text-right text-gray-900">{o.total_amount}€</td>
                        <td className="py-3 px-2 text-right text-gray-500">{new Date(o.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                    {orders.length === 0 && <tr><td colSpan={4} className="text-center py-4 text-gray-500">Aucune commande</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* === PRODUCTS === */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">
                Gestion des <span className="text-[#C9A227]">Produits</span>
              </h2>
              <button onClick={() => openProductModal()} className="flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                <Plus className="w-4 h-4" /> Ajouter un Produit
              </button>
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
            ) : (
              <div className="grid gap-4">
                {products.map(p => (
                  <div key={p.id} className="p-6 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl">
                    <div className="flex items-center gap-6">
                      {p.image ? (
                        <img loading="lazy" src={p.image} alt={p.title} className="w-24 h-24 object-cover rounded-xl" />
                      ) : (
                        <div className="w-24 h-24 bg-[#C9A227]/10 rounded-xl flex items-center justify-center">
                          <Package className="w-8 h-8 text-[#C9A227]" />
                        </div>
                      )}
                      <div className="flex-grow">
                        <h3 className="text-xl font-bold text-gray-900 mb-2">{p.title}</h3>
                        <div className="flex items-center gap-4 text-sm text-gray-500 flex-wrap">
                          <span>Type: {p.type}</span><span>•</span>
                          <span>Prix: <span className="text-[#C9A227] font-semibold">{p.price}€</span></span>
                          {p.compare_price && <span className="line-through text-gray-400">{p.compare_price}€</span>}<span>•</span>
                          <span>{p.sales_count} ventes</span><span>•</span>
                          <span className={p.is_active ? 'text-green-500' : 'text-red-400'}>{p.is_active ? 'Actif' : 'Inactif'}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button onClick={() => openProductModal(p)} className="p-3 bg-[#C9A227]/10 hover:bg-[#C9A227]/20 rounded-xl transition-colors">
                          <Edit className="w-4 h-4 text-[#C9A227]" />
                        </button>
                        <button onClick={() => handleDeleteProduct(p.slug)} className="p-3 bg-red-500/10 hover:bg-red-500/20 rounded-xl transition-colors">
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* === CATEGORIES === */}
        {activeTab === 'categories' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">
                Gestion des <span className="text-[#C9A227]">Catégories</span>
              </h2>
              <button onClick={() => { setEditingCategory(null); setCategoryName(''); setCategoryDescription(''); setShowCategoryModal(true); }}
                className="flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                <Plus className="w-4 h-4" /> Nouvelle Catégorie
              </button>
            </div>
            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {categories.map(c => (
                  <div key={c.id} className="p-6 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-bold text-gray-900">{c.name}</h3>
                      <div className="flex items-center gap-2">
                        <button onClick={() => { setEditingCategory(c); setCategoryName(c.name); setCategoryDescription(''); setShowCategoryModal(true); }}
                          className="p-2 bg-[#C9A227]/10 hover:bg-[#C9A227]/20 rounded-xl transition-colors">
                          <Edit className="w-4 h-4 text-[#C9A227]" />
                        </button>
                        <button onClick={() => handleDeleteCategory(c.id)} className="p-2 bg-red-500/10 hover:bg-red-500/20 rounded-xl transition-colors">
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </div>
                    <p className="text-gray-500 text-sm">{c.product_count} produit(s)</p>
                  </div>
                ))}
              </div>
            )}
            {showCategoryModal && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowCategoryModal(false)}>
                <div className="bg-white rounded-3xl p-8 max-w-md w-full" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center justify-between mb-6">
                    <h3 className="text-xl font-bold text-gray-900">{editingCategory ? 'Modifier' : 'Nouvelle'} Catégorie</h3>
                    <button onClick={() => setShowCategoryModal(false)} className="p-2 hover:bg-gray-100 rounded-xl"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="space-y-4">
                    <input value={categoryName} onChange={e => setCategoryName(e.target.value)} placeholder="Nom de la catégorie"
                      className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                    <textarea value={categoryDescription} onChange={e => setCategoryDescription(e.target.value)} placeholder="Description (optionnelle)"
                      className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] resize-none h-24" />
                    <button onClick={handleSaveCategory} className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                      <Save className="w-4 h-4" /> {editingCategory ? 'Mettre à jour' : 'Créer'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === USERS === */}
        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">
                Gestion des <span className="text-[#C9A227]">Utilisateurs</span>
              </h2>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input value={userSearch} onChange={e => setUserSearch(e.target.value)} placeholder="Rechercher..."
                  className="pl-10 pr-4 py-2 bg-gray-50 border border-[#C9A227]/30 rounded-full text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-500 border-b border-[#C9A227]/20">
                      <th className="text-left py-3 px-3">Utilisateur</th>
                      <th className="text-left py-3 px-3">Email</th>
                      <th className="text-center py-3 px-3">Statut</th>
                      <th className="text-center py-3 px-3">Rôle</th>
                      <th className="text-center py-3 px-3">Achats</th>
                      <th className="text-center py-3 px-3">Fidélité</th>
                      <th className="text-right py-3 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(u => (
                      <tr key={u.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                        <td className="py-4 px-3">
                          <button onClick={() => openUserModal(u)} className="font-semibold text-gray-900 hover:text-[#C9A227] transition-colors">
                            {u.full_name || '—'}
                          </button>
                        </td>
                        <td className="py-4 px-3 text-gray-500">{u.email}</td>
                        <td className="py-4 px-3 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            u.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-400'
                          }`}>{u.is_active ? 'Actif' : 'Inactif'}</span>
                        </td>
                        <td className="py-4 px-3 text-center">
                          {u.is_superuser ? (
                            <span className="px-2 py-1 bg-purple-500/20 text-purple-500 rounded-full text-xs font-semibold">Super Admin</span>
                          ) : u.is_staff ? (
                            <span className="px-2 py-1 bg-blue-500/20 text-blue-500 rounded-full text-xs font-semibold">Staff</span>
                          ) : <span className="text-gray-400 text-xs">Client</span>}
                        </td>
                        <td className="py-4 px-3 text-center text-gray-900">{u.total_purchases}</td>
                        <td className="py-4 px-3 text-center">
                          <span className={`text-xs font-semibold ${
                            u.loyalty_tier === 'platinum' ? 'text-purple-500' :
                            u.loyalty_tier === 'gold' ? 'text-[#C9A227]' :
                            u.loyalty_tier === 'silver' ? 'text-gray-400' : 'text-[#B87333]'
                          }`}>{u.loyalty_tier}</span>
                        </td>
                        <td className="py-4 px-3">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openUserModal(u)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title="Voir la fiche">
                              <Search className="w-4 h-4 text-gray-500" />
                            </button>
                            <button onClick={() => handleToggleUserStatus(u)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title={u.is_active ? 'Désactiver' : 'Activer'}>
                              <RefreshCw className="w-4 h-4 text-gray-500" />
                            </button>
                            <button onClick={() => handleToggleUserStaff(u)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title={u.is_staff ? 'Retirer staff' : 'Ajouter staff'}>
                              <ShieldAlert className="w-4 h-4 text-gray-500" />
                            </button>
                            <button onClick={() => handleDeleteUser(u.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                              <Trash2 className="w-4 h-4 text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredUsers.length === 0 && <p className="text-center py-12 text-gray-500">Aucun utilisateur trouvé</p>}
              </div>
            )}

            {userModalOpen && userForm && (
              <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setUserModalOpen(false)}>
                <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                  <div className="flex items-center justify-between p-6 border-b border-gray-100">
                    <h3 className="text-xl font-bold text-gray-900">
                      Fiche <span className="text-[#C9A227]">utilisateur</span>
                    </h3>
                    <button onClick={() => setUserModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-xl"><X className="w-5 h-5" /></button>
                  </div>

                  <div className="p-6 space-y-6">
                    <div className="flex items-center gap-4 flex-wrap">
                      <div className="w-16 h-16 rounded-full overflow-hidden bg-[#FBF7EF] flex items-center justify-center border border-[#C9A227]/20 shrink-0">
                        {userForm.avatar
                          ? <img src={userForm.avatar} alt="" className="w-full h-full object-cover" />
                          : <Users className="w-7 h-7 text-[#C9A227]/60" />}
                      </div>
                      <div className="flex-grow min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-gray-900 text-lg">{userForm.full_name || userForm.email}</span>
                          {userForm.is_superuser && <span className="px-2 py-0.5 bg-purple-500/20 text-purple-500 rounded-full text-xs font-semibold">Super Admin</span>}
                          {!userForm.is_superuser && userForm.is_staff && <span className="px-2 py-0.5 bg-blue-500/20 text-blue-500 rounded-full text-xs font-semibold">Staff</span>}
                          {userForm.is_verified
                            ? <span className="px-2 py-0.5 bg-green-500/20 text-green-600 rounded-full text-xs font-semibold">Email vérifié</span>
                            : <span className="px-2 py-0.5 bg-orange-500/20 text-orange-500 rounded-full text-xs font-semibold">Email non vérifié</span>}
                        </div>
                        <p className="text-sm text-gray-500">{userForm.email}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          Inscrit le {userForm.date_joined ? new Date(userForm.date_joined).toLocaleDateString('fr-FR') : '—'}
                          {userForm.last_login && ` · Dernière connexion : ${new Date(userForm.last_login).toLocaleString('fr-FR')}`}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="p-3 bg-[#C9A227]/5 border border-[#C9A227]/20 rounded-xl text-center">
                        <div className="text-xl font-bold text-gray-900">{userForm.total_purchases}</div>
                        <div className="text-xs text-gray-500">Achats</div>
                      </div>
                      <div className="p-3 bg-[#C9A227]/5 border border-[#C9A227]/20 rounded-xl text-center">
                        <div className="text-xl font-bold text-gray-900">{userForm.loyalty_points ?? 0}</div>
                        <div className="text-xs text-gray-500">Points</div>
                      </div>
                      <div className="p-3 bg-[#C9A227]/5 border border-[#C9A227]/20 rounded-xl text-center">
                        <div className="text-xl font-bold capitalize text-gray-900">{userForm.loyalty_tier}</div>
                        <div className="text-xs text-gray-500">Palier</div>
                      </div>
                      <div className="p-3 bg-[#C9A227]/5 border border-[#C9A227]/20 rounded-xl text-center">
                        <div className={`text-xl font-bold ${userForm.is_active ? 'text-green-600' : 'text-red-400'}`}>{userForm.is_active ? 'Actif' : 'Inactif'}</div>
                        <div className="text-xs text-gray-500">Compte</div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Prénom</label>
                          <input value={userForm.first_name || ''} onChange={e => setUserField('first_name', e.target.value)} placeholder="Prénom"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Nom</label>
                          <input value={userForm.last_name || ''} onChange={e => setUserField('last_name', e.target.value)} placeholder="Nom"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Téléphone</label>
                          <input value={userForm.phone_number || ''} onChange={e => setUserField('phone_number', e.target.value)} placeholder="+229..."
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Ville</label>
                          <input value={userForm.city || ''} onChange={e => setUserField('city', e.target.value)} placeholder="Ville"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Pays</label>
                          <input value={userForm.country || ''} onChange={e => setUserField('country', e.target.value)} placeholder="Pays"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Adresse</label>
                          <input value={userForm.address_line1 || ''} onChange={e => setUserField('address_line1', e.target.value)} placeholder="Adresse"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Langue</label>
                          <select value={userForm.language_preference || 'fr'} onChange={e => setUserField('language_preference', e.target.value)}
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 focus:outline-none focus:border-[#C9A227]">
                            <option value="fr">Français</option>
                            <option value="en">Anglais</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-xs text-gray-500 font-medium">Code postal</label>
                          <input value={userForm.postal_code || ''} onChange={e => setUserField('postal_code', e.target.value)} placeholder="Code postal"
                            className="w-full px-4 py-2.5 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-gray-100 pt-5">
                      <label className="text-xs text-gray-500 font-medium mb-3 block">Permissions</label>
                      <div className="flex flex-wrap gap-6">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={userForm.is_active} onChange={e => setUserField('is_active', e.target.checked)}
                            className="w-4 h-4 accent-[#C9A227]" />
                          <span className="text-sm text-gray-700">Compte actif</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={userForm.is_staff} onChange={e => setUserField('is_staff', e.target.checked)}
                            className="w-4 h-4 accent-[#C9A227]" />
                          <span className="text-sm text-gray-700">Staff (accès admin)</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={userForm.is_superuser} onChange={e => setUserField('is_superuser', e.target.checked)}
                            className="w-4 h-4 accent-[#C9A227]" />
                          <span className="text-sm text-gray-700">Super Admin</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" checked={!!userForm.newsletter_subscribed} onChange={e => setUserField('newsletter_subscribed', e.target.checked)}
                            className="w-4 h-4 accent-[#C9A227]" />
                          <span className="text-sm text-gray-700">Newsletter</span>
                        </label>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-3">
                      <button onClick={() => setUserModalOpen(false)} className="px-6 py-3 border border-gray-200 rounded-full font-semibold text-gray-600 hover:bg-gray-50 transition-all">
                        Annuler
                      </button>
                      <button onClick={handleSaveUser} disabled={savingUser}
                        className="flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all disabled:opacity-50">
                        <Save className="w-4 h-4" /> {savingUser ? 'Enregistrement...' : 'Enregistrer'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === COUPONS === */}
        {activeTab === 'coupons' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">
                Gestion des <span className="text-[#C9A227]">Coupons</span>
              </h2>
              <button onClick={() => openCouponModal()} className="flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                <Plus className="w-4 h-4" /> Créer un Coupon
              </button>
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
            ) : coupons.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-6">
                {coupons.map(coupon => {
                  const discount = coupon.discount_type === 'percent' ? `${coupon.discount_percent}%` : `${coupon.discount_amount}€`
                  const usage = Math.min(100, coupon.max_uses > 0 ? (coupon.used_count / coupon.max_uses) * 100 : 0)
                  return (
                    <div key={coupon.id} className="p-6 bg-gradient-to-br from-[#C9A227]/10 to-transparent border border-[#C9A227]/30 rounded-2xl">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-[#C9A227] rounded-xl flex items-center justify-center">
                            <Tag className="w-6 h-6 text-[#0D1B2A]" />
                          </div>
                          <div>
                            <div className="text-xl font-bold text-gray-900">{coupon.code}</div>
                            <div className="text-[#C9A227] font-semibold">{discount} de réduction</div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button onClick={() => openCouponModal(coupon)} className="p-2 hover:bg-[#C9A227]/10 rounded-lg transition-colors">
                            <Edit className="w-4 h-4 text-gray-500" />
                          </button>
                          <button onClick={() => handleDeleteCoupon(coupon.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm text-gray-600">
                          <span>Utilisations</span>
                          <span className="text-gray-900 font-semibold">{coupon.used_count} / {coupon.max_uses || '∞'}</span>
                        </div>
                        {coupon.max_uses > 0 && (
                          <div className="w-full bg-gray-50 rounded-full h-2 overflow-hidden">
                            <div className="bg-[#C9A227] h-full rounded-full transition-all" style={{ width: `${usage}%` }} />
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-center py-12 text-gray-500">Aucun coupon pour le moment</p>
            )}
          </div>
        )}

        {/* === AVIS === */}
        {activeTab === 'reviews' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold text-gray-900">
                Gestion des <span className="text-[#C9A227]">Avis</span>
              </h2>
              <span className="text-sm text-gray-500">{reviews.length} avis</span>
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
            ) : reviews.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-500 border-b border-[#C9A227]/20">
                      <th className="text-left py-3 px-3">Produit</th>
                      <th className="text-left py-3 px-3">Utilisateur</th>
                      <th className="text-center py-3 px-3">Note</th>
                      <th className="text-left py-3 px-3">Commentaire</th>
                      <th className="text-center py-3 px-3">Date</th>
                      <th className="text-right py-3 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reviews.map((r: AdminReview) => (
                      <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                        <td className="py-4 px-3">
                          <a href={`/produit/${r.product_slug}`} target="_blank" className="text-gray-900 font-semibold hover:text-[#C9A227]">{r.product_title}</a>
                        </td>
                        <td className="py-4 px-3">
                          <div className="font-semibold text-gray-900">{r.user_name}</div>
                          <div className="text-gray-400 text-xs">{r.user_email}</div>
                        </td>
                        <td className="py-4 px-3 text-center">
                          <div className="flex items-center justify-center gap-0.5">
                            {[1, 2, 3, 4, 5].map(i => (
                              <Star key={i} className={`w-3.5 h-3.5 ${i <= r.rating ? 'fill-[#C9A227] text-[#C9A227]' : 'text-gray-300'}`} />
                            ))}
                          </div>
                        </td>
                        <td className="py-4 px-3 max-w-xs">
                          <p className="text-gray-600 truncate">{r.comment || <span className="text-gray-400 italic">Aucun commentaire</span>}</p>
                        </td>
                        <td className="py-4 px-3 text-center text-gray-500 text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleDateString('fr-FR')}</td>
                        <td className="py-4 px-3 text-right">
                          <button onClick={() => handleDeleteReview(r.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-center py-12 text-gray-500">Aucun avis pour le moment</p>
            )}
          </div>
        )}

        {/* === ORDERS === */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <h2 className="text-2xl font-bold text-gray-900">
                Gestion des <span className="text-[#C9A227]">Commandes</span>
              </h2>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input value={orderSearch} onChange={e => setOrderSearch(e.target.value)} placeholder="Rechercher..."
                    className="pl-10 pr-4 py-2 bg-gray-50 border border-[#C9A227]/30 rounded-full text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <select value={orderStatusFilter} onChange={e => setOrderStatusFilter(e.target.value)}
                  className="px-4 py-2 bg-gray-50 border border-[#C9A227]/30 rounded-full text-gray-900 focus:outline-none focus:border-[#C9A227]">
                  <option value="all">Tous les statuts</option>
                  <option value="pending">En attente</option>
                  <option value="completed">Terminée</option>
                  <option value="cancelled">Annulée</option>
                  <option value="refunded">Remboursée</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map(o => {
                  const detail = orderDetails[o.id]
                  const expanded = expandedOrder === o.id
                  return (
                    <div key={o.id} className="bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl overflow-hidden">
                      <div className="flex items-center gap-4 p-4 sm:p-5 cursor-pointer" onClick={() => handleExpandOrder(o)}>
                        <div className="flex-grow flex items-center gap-4 flex-wrap">
                          <div>
                            <div className="font-bold text-gray-900">{o.order_number}</div>
                            <div className="text-sm text-gray-500">{o.items_count} article(s) · {PAYMENT_LABELS[o.payment_method] || o.payment_method}</div>
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold ${ORDER_STATUS_COLORS[o.status] || 'bg-gray-500/20 text-gray-500'}`}>
                          {ORDER_STATUS_LABELS[o.status] || o.status}
                        </span>
                        <span className="font-bold text-[#C9A227] whitespace-nowrap">{o.total_amount}€</span>
                        <div className="hidden md:block text-sm text-gray-500 whitespace-nowrap">{new Date(o.created_at).toLocaleDateString('fr-FR')}</div>
                        {expanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />}
                      </div>

                      {expanded && detail && (
                        <div className="border-t border-[#C9A227]/15 bg-white/60 p-4 sm:p-6">
                          <div className="grid sm:grid-cols-3 gap-4 mb-6">
                            <div>
                              <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Client</div>
                              <div className="font-semibold text-gray-900">{detail.billing_name || '—'}</div>
                              {detail.billing_email && <div className="text-sm text-gray-500">{detail.billing_email}</div>}
                              {detail.billing_address && <div className="text-sm text-gray-500">{detail.billing_address}</div>}
                            </div>
                            <div>
                              <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Statut</div>
                              <select
                                value={o.status}
                                disabled={updatingOrder === o.id}
                                onChange={e => handleUpdateOrderStatus(o, e.target.value)}
                                className="px-3 py-2 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 focus:outline-none focus:border-[#C9A227] disabled:opacity-50"
                              >
                                <option value="pending">En attente</option>
                                <option value="completed">Terminée</option>
                                <option value="cancelled">Annulée</option>
                                <option value="refunded">Remboursée</option>
                              </select>
                            </div>
                            <div>
                              <div className="text-xs text-gray-400 uppercase tracking-wide mb-1">Paiement</div>
                              <div className="font-semibold text-gray-900">{PAYMENT_LABELS[o.payment_method] || o.payment_method}</div>
                              {detail.discount_amount && parseFloat(detail.discount_amount) > 0 && (
                                <div className="text-sm text-green-600">Réduction : -{detail.discount_amount}€</div>
                              )}
                            </div>
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="text-gray-500 border-b border-[#C9A227]/20">
                                  <th className="text-left py-2 px-2">Produit</th>
                                  <th className="text-right py-2 px-2">Prix unitaire</th>
                                  <th className="text-center py-2 px-2">Qté</th>
                                  <th className="text-right py-2 px-2">Sous-total</th>
                                </tr>
                              </thead>
                              <tbody>
                                {detail.items.map(item => (
                                  <tr key={item.id} className="border-b border-gray-100">
                                    <td className="py-3 px-2 font-medium text-gray-900">{item.product_title}</td>
                                    <td className="py-3 px-2 text-right text-gray-600">{item.product_price}€</td>
                                    <td className="py-3 px-2 text-center text-gray-600">{item.quantity}</td>
                                    <td className="py-3 px-2 text-right font-semibold text-gray-900">{item.total_price}€</td>
                                  </tr>
                                ))}
                              </tbody>
                              <tfoot>
                                <tr>
                                  <td colSpan={3} className="py-3 px-2 text-right text-gray-500 font-medium">Total</td>
                                  <td className="py-3 px-2 text-right font-bold text-[#C9A227]">{detail.total_amount}€</td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
                {filteredOrders.length === 0 && <p className="text-center py-12 text-gray-500">Aucune commande trouvée</p>}
              </div>
            )}
          </div>
        )}

        {/* === NEWSLETTER === */}
        {activeTab === 'newsletter' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">
                  Newsletter <span className="text-[#C9A227]">{subscribers.length}</span>
                </h2>
                <p className="text-sm text-gray-500">
                  {subscribers.filter(s => s.is_active).length} abonné(s) actif(s)
                </p>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input value={subscriberSearch} onChange={e => setSubscriberSearch(e.target.value)} placeholder="Rechercher un email..."
                    className="pl-10 pr-4 py-2 bg-gray-50 border border-[#C9A227]/30 rounded-full text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <button onClick={handleExportSubscribers} disabled={exporting || subscribers.length === 0}
                  className="flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all disabled:opacity-50">
                  <Download className="w-4 h-4" /> {exporting ? 'Export...' : 'Export CSV'}
                </button>
              </div>
            </div>

            {loading ? (
              <div className="flex justify-center py-12"><div className="animate-spin w-12 h-12 border-4 border-[#C9A227] border-t-transparent rounded-full" /></div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-500 border-b border-[#C9A227]/20">
                      <th className="text-left py-3 px-3">Email</th>
                      <th className="text-center py-3 px-3">Statut</th>
                      <th className="text-left py-3 px-3">Inscrit le</th>
                      <th className="text-right py-3 px-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubscribers.map(s => (
                      <tr key={s.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                        <td className="py-4 px-3 font-medium text-gray-900">{s.email}</td>
                        <td className="py-4 px-3 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${s.is_active ? 'bg-green-500/20 text-green-600' : 'bg-red-500/20 text-red-500'}`}>
                            {s.is_active ? 'Actif' : 'Inactif'}
                          </span>
                        </td>
                        <td className="py-4 px-3 text-gray-500">{new Date(s.created_at).toLocaleDateString('fr-FR')}</td>
                        <td className="py-4 px-3">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => handleToggleSubscriber(s)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors" title={s.is_active ? 'Désactiver' : 'Activer'}>
                              <RefreshCw className="w-4 h-4 text-gray-500" />
                            </button>
                            <button onClick={() => handleDeleteSubscriber(s.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                              <Trash2 className="w-4 h-4 text-red-400" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {filteredSubscribers.length === 0 && <p className="text-center py-12 text-gray-500">Aucun abonné trouvé</p>}
              </div>
            )}
          </div>
        )}

        {/* === FIDÉLITÉ === */}
        {activeTab === 'loyalty' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between flex-wrap gap-4">
              <h2 className="text-2xl font-bold text-gray-900">
                Programme de <span className="text-[#C9A227]">Fidélité</span>
              </h2>
              {loyaltySubTab === 'rewards' && (
                <button onClick={() => openRewardModal()} className="flex items-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                  <Plus className="w-4 h-4" /> Nouvelle Récompense
                </button>
              )}
            </div>

            <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
              {([['rewards', 'Récompenses'], ['transactions', 'Transactions'], ['redemptions', 'Échanges']] as const).map(([id, label]) => (
                <button key={id} onClick={() => setLoyaltySubTab(id)}
                  className={`flex items-center gap-2 px-6 py-3 rounded-full font-semibold whitespace-nowrap transition-all ${
                    loyaltySubTab === id
                      ? 'bg-[#C9A227] text-[#0D1B2A]'
                      : 'bg-[#C9A227]/10 text-gray-600 hover:bg-[#C9A227]/20 hover:text-gray-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {loyaltySubTab === 'rewards' && (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {rewards.map(r => (
                  <div key={r.id} className="p-6 bg-gradient-to-br from-[#C9A227]/5 to-transparent border border-[#C9A227]/20 rounded-2xl">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 bg-[#C9A227]/10 flex items-center justify-center">
                          {r.image ? (
                            <img loading="lazy" src={r.image} alt={r.name} className="w-full h-full object-cover" />
                          ) : (
                            <Award className="w-6 h-6 text-[#C9A227]" />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-gray-900">{r.name}</div>
                          <div className="text-[#C9A227] font-semibold text-sm">{r.points_required} pts</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openRewardModal(r)} className="p-2 hover:bg-[#C9A227]/10 rounded-lg transition-colors">
                          <Edit className="w-4 h-4 text-gray-500" />
                        </button>
                        <button onClick={() => handleDeleteReward(r.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors">
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </div>
                    {r.description && <p className="text-sm text-gray-500 mb-3 line-clamp-2">{r.description}</p>}
                    <div className="flex items-center justify-between text-sm text-gray-600">
                      <span>Stock : <span className="font-semibold text-gray-900">{r.stock === 0 ? 'Illimité' : r.stock}</span></span>
                      <span className={`px-2 py-1 rounded-full text-xs font-semibold ${r.is_active ? 'bg-green-500/20 text-green-600' : 'bg-red-500/20 text-red-500'}`}>
                        {r.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                  </div>
                ))}
                {rewards.length === 0 && <p className="col-span-full text-center py-12 text-gray-500">Aucune récompense pour le moment</p>}
              </div>
            )}

            {loyaltySubTab === 'transactions' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-500 border-b border-[#C9A227]/20">
                      <th className="text-left py-3 px-3">Utilisateur</th>
                      <th className="text-center py-3 px-3">Type</th>
                      <th className="text-right py-3 px-3">Points</th>
                      <th className="text-left py-3 px-3">Description</th>
                      <th className="text-right py-3 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map(t => (
                      <tr key={t.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                        <td className="py-4 px-3 font-medium text-gray-900">{t.user_email}</td>
                        <td className="py-4 px-3 text-center">
                          <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                            t.transaction_type === 'earned' ? 'bg-green-500/20 text-green-600' :
                            t.transaction_type === 'redeemed' ? 'bg-[#C9A227]/20 text-[#B8961F]' :
                            'bg-gray-500/20 text-gray-500'
                          }`}>
                            {t.transaction_type}
                          </span>
                        </td>
                        <td className={`py-4 px-3 text-right font-semibold ${t.points >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {t.points >= 0 ? '+' : ''}{t.points}
                        </td>
                        <td className="py-4 px-3 text-gray-600">{t.description}</td>
                        <td className="py-4 px-3 text-right text-gray-500 whitespace-nowrap">{new Date(t.created_at).toLocaleDateString('fr-FR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {transactions.length === 0 && <p className="text-center py-12 text-gray-500">Aucune transaction pour le moment</p>}
              </div>
            )}

            {loyaltySubTab === 'redemptions' && (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-gray-500 border-b border-[#C9A227]/20">
                      <th className="text-left py-3 px-3">Utilisateur</th>
                      <th className="text-left py-3 px-3">Récompense</th>
                      <th className="text-right py-3 px-3">Points</th>
                      <th className="text-right py-3 px-3">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {redemptions.map(r => (
                      <tr key={r.id} className="border-b border-gray-100 hover:bg-gray-50/50">
                        <td className="py-4 px-3 font-medium text-gray-900">{r.user_email}</td>
                        <td className="py-4 px-3 text-gray-600">{r.reward_name}</td>
                        <td className="py-4 px-3 text-right font-semibold text-[#C9A227]">-{r.points_spent}</td>
                        <td className="py-4 px-3 text-right text-gray-500 whitespace-nowrap">{new Date(r.created_at).toLocaleDateString('fr-FR')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {redemptions.length === 0 && <p className="text-center py-12 text-gray-500">Aucun échange pour le moment</p>}
              </div>
            )}
          </div>
        )}

        {/* Product Modal */}
        {showProductModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center p-2 sm:p-4 overflow-y-auto" onClick={() => setShowProductModal(false)}>
            <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 md:p-8 max-w-2xl w-full my-4 sm:my-8" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-4 sm:mb-6">
                <h3 className="text-lg sm:text-xl font-bold text-gray-900">
                  {editingProduct ? 'Modifier' : 'Ajouter'} un Produit
                </h3>
                <button onClick={() => setShowProductModal(false)} className="p-2 hover:bg-gray-100 rounded-xl"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="sm:col-span-2 space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Titre *</label>
                  <input value={productForm.title} onChange={e => setProductForm({...productForm, title: e.target.value})} placeholder="Titre du produit"
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>

                {/* Image principale */}
                <div className="sm:col-span-2 space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Image de couverture</label>
                  <div className="flex items-center gap-4">
                    <label className="flex-shrink-0 cursor-pointer">
                      <div className="w-20 h-20 sm:w-24 sm:h-24 bg-gray-50 border-2 border-dashed border-[#C9A227]/30 rounded-xl flex items-center justify-center hover:border-[#C9A227] transition-colors overflow-hidden">
                        {mainImagePreview ? (
                          <img src={mainImagePreview} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="w-6 h-6 sm:w-8 sm:h-8 text-gray-300" />
                        )}
                      </div>
                      <input type="file" accept="image/*" className="hidden" onChange={e => {
                        const f = e.target.files?.[0]
                        if (f) { setMainImage(f); setMainImagePreview(URL.createObjectURL(f)) }
                      }} />
                    </label>
                    <span className="text-xs text-gray-400">Cliquez pour ajouter une image de couverture</span>
                  </div>
                </div>

                <div className="space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Type</label>
                  <select value={productForm.type} onChange={e => setProductForm({...productForm, type: e.target.value})}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 focus:outline-none focus:border-[#C9A227]">
                    <option value="ebook">Ebook</option>
                    <option value="template">Template</option>
                    <option value="formation">Formation</option>
                  </select>
                </div>
                <div className="space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Catégorie</label>
                  <select value={productForm.category} onChange={e => setProductForm({...productForm, category: e.target.value})}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 focus:outline-none focus:border-[#C9A227]">
                    <option value="">Sélectionner</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div className="space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Prix (€) *</label>
                  <input type="number" step="0.01" value={productForm.price} onChange={e => setProductForm({...productForm, price: e.target.value})} placeholder="29.99"
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Prix barre (€)</label>
                  <input type="number" step="0.01" value={productForm.compare_price} onChange={e => setProductForm({...productForm, compare_price: e.target.value})} placeholder="49.99"
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Format</label>
                  <input value={productForm.format} onChange={e => setProductForm({...productForm, format: e.target.value})} placeholder="PDF, MP4, ZIP..."
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Taille fichier</label>
                  <input value={productForm.file_size} onChange={e => setProductForm({...productForm, file_size: e.target.value})} placeholder="10 MB"
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="sm:col-span-2 space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Fichier téléchargeable</label>
                  {existingFileUrl && !productFile && (
                    <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl text-sm">
                      <Download className="w-4 h-4 text-green-600 shrink-0" />
                      <span className="text-gray-700 truncate flex-grow">Fichier actuel : {editingProduct?.format || 'produit'}</span>
                    </div>
                  )}
                  <label htmlFor={fileInputId} className="flex flex-col items-center justify-center gap-2 p-6 border-2 border-dashed border-[#C9A227]/40 rounded-xl cursor-pointer hover:border-[#C9A227] hover:bg-[#C9A227]/5 transition-all text-center">
                    {productFile ? (
                      <>
                        <FileText className="w-6 h-6 text-[#C9A227]" />
                        <span className="text-sm font-semibold text-gray-900">{productFile.name}</span>
                        <span className="text-xs text-gray-400">{formatFileSize(productFile.size)}</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-6 h-6 text-[#C9A227]" />
                        <span className="text-sm font-medium text-gray-600">
                          {existingFileUrl ? 'Remplacer le fichier actuel' : 'Cliquez pour télécharger un fichier'}
                        </span>
                        <span className="text-xs text-gray-400">PDF, ZIP, MP4, etc.</span>
                      </>
                    )}
                  </label>
                  <input
                    id={fileInputId}
                    type="file"
                    className="hidden"
                    onChange={e => {
                      const f = e.target.files?.[0]
                      if (f) {
                        setProductFile(f)
                        setProductForm({
                          ...productForm,
                          file_size: formatFileSize(f.size),
                          format: f.name.split('.').pop()?.toUpperCase() || '',
                        })
                      }
                    }}
                  />
                  {productFile && (
                    <button onClick={() => { setProductFile(null); if (document.getElementById(fileInputId)) (document.getElementById(fileInputId) as HTMLInputElement).value = '' }}
                      className="text-xs text-red-500 hover:underline">
                      Retirer ce fichier
                    </button>
                  )}
                </div>
                <div className="sm:col-span-2 space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Description courte</label>
                  <textarea value={productForm.short_description} onChange={e => setProductForm({...productForm, short_description: e.target.value})} placeholder="Brève description..."
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] resize-none h-16 sm:h-12" />
                </div>
                <div className="sm:col-span-2 space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Description complète</label>
                  <textarea value={productForm.description} onChange={e => setProductForm({...productForm, description: e.target.value})} placeholder="Description détaillée..."
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] resize-none h-20 sm:h-24" />
                </div>

                <div className="sm:col-span-2 space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Caractéristiques (une par ligne)</label>
                  <textarea value={productForm.features} onChange={e => setProductForm({...productForm, features: e.target.value})} placeholder={'PDF haute qualité\nVidéos 1080p\nMise à jour gratuite'}
                    className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] resize-none h-20 font-mono text-xs sm:text-sm" />
                </div>
                
                {/* Galerie d'images */}
                <div className="sm:col-span-2 space-y-1 sm:space-y-2">
                  <label className="text-xs sm:text-sm text-gray-500 font-medium">Galerie d'images</label>
                  <div className="flex flex-wrap gap-3">
                    {existingGallery.map((img: GalleryImage) => (
                      <div key={img.id} className="relative group w-16 h-16 sm:w-20 sm:h-20">
                        <img loading="lazy" src={img.image} alt="" className="w-full h-full object-cover rounded-lg border border-[#C9A227]/20" />
                        <button onClick={async () => {
                          if (!editingProduct) return
                          try {
                            await productService.adminDeleteGalleryImage(editingProduct.slug, img.id)
                            setExistingGallery(prev => prev.filter(i => i.id !== img.id))
                            toast.success('Image supprimée')
                          } catch { toast.error('Erreur') }
                        }} className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    {galleryPreviews.map((url, idx) => (
                      <div key={idx} className="relative group w-16 h-16 sm:w-20 sm:h-20">
                        <img src={url} alt="" className="w-full h-full object-cover rounded-lg border border-[#C9A227]/20" />
                        <button onClick={() => {
                          setGalleryFiles(prev => prev.filter((_, i) => i !== idx))
                          setGalleryPreviews(prev => prev.filter((_, i) => i !== idx))
                        }} className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center">
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <label className="w-16 h-16 sm:w-20 sm:h-20 bg-gray-50 border-2 border-dashed border-[#C9A227]/30 rounded-lg flex items-center justify-center cursor-pointer hover:border-[#C9A227] transition-colors">
                      <Plus className="w-5 h-5 text-gray-300" />
                      <input type="file" accept="image/*" className="hidden" onChange={e => {
                        const files = Array.from(e.target.files || [])
                        setGalleryFiles(prev => [...prev, ...files])
                        setGalleryPreviews(prev => [...prev, ...files.map(f => URL.createObjectURL(f))])
                      }} />
                    </label>
                  </div>
                </div>

                <div className="sm:col-span-2 flex flex-wrap items-center gap-3 sm:gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={productForm.is_active} onChange={e => setProductForm({...productForm, is_active: e.target.checked})}
                      className="w-4 h-4 accent-[#C9A227]" />
                    <span className="text-xs sm:text-sm text-gray-600">Actif</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={productForm.is_featured} onChange={e => setProductForm({...productForm, is_featured: e.target.checked})}
                      className="w-4 h-4 accent-[#C9A227]" />
                    <span className="text-xs sm:text-sm text-gray-600">Mis en avant</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={productForm.is_digital} onChange={e => setProductForm({...productForm, is_digital: e.target.checked})}
                      className="w-4 h-4 accent-[#C9A227]" />
                    <span className="text-xs sm:text-sm text-gray-600">Digital</span>
                  </label>
                </div>
              </div>

              <button onClick={handleSaveProduct} className="mt-4 sm:mt-6 w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                <Save className="w-4 h-4" /> {editingProduct ? 'Mettre à jour' : 'Créer le produit'}
              </button>
            </div>
          </div>
        )}

        {/* Coupon Modal */}
        {showCouponModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowCouponModal(false)}>
            <div className="bg-white rounded-3xl p-8 max-w-lg w-full" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">
                  {editingCoupon ? 'Modifier' : 'Créer'} un Coupon
                </h3>
                <button onClick={() => setShowCouponModal(false)} className="p-2 hover:bg-gray-100 rounded-xl"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Code *</label>
                  <input value={couponForm.code} onChange={e => setCouponForm({...couponForm, code: e.target.value.toUpperCase()})} placeholder="PROMO10"
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Type</label>
                  <select value={couponForm.discount_type} onChange={e => setCouponForm({...couponForm, discount_type: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 focus:outline-none focus:border-[#C9A227]">
                    <option value="percent">Pourcentage</option>
                    <option value="fixed">Montant fixe</option>
                  </select>
                </div>
                {couponForm.discount_type === 'percent' ? (
                  <div className="space-y-2">
                    <label className="text-sm text-gray-500 font-medium">Réduction (%)</label>
                    <input type="number" value={couponForm.discount_percent} onChange={e => setCouponForm({...couponForm, discount_percent: e.target.value})} placeholder="10"
                      className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="text-sm text-gray-500 font-medium">Réduction (€)</label>
                    <input type="number" step="0.01" value={couponForm.discount_amount} onChange={e => setCouponForm({...couponForm, discount_amount: e.target.value})} placeholder="5.00"
                      className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Achat minimum (€)</label>
                  <input type="number" step="0.01" value={couponForm.min_purchase} onChange={e => setCouponForm({...couponForm, min_purchase: e.target.value})} placeholder="0"
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Utilisations max</label>
                  <input type="number" value={couponForm.max_uses} onChange={e => setCouponForm({...couponForm, max_uses: e.target.value})} placeholder="0 = illimité"
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Valable du</label>
                  <input type="datetime-local" value={couponForm.valid_from} onChange={e => setCouponForm({...couponForm, valid_from: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Valable au *</label>
                  <input type="datetime-local" value={couponForm.valid_to} onChange={e => setCouponForm({...couponForm, valid_to: e.target.value})}
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 focus:outline-none focus:border-[#C9A227]" />
                </div>
                <div className="md:col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={couponForm.is_active} onChange={e => setCouponForm({...couponForm, is_active: e.target.checked})}
                      className="w-4 h-4 accent-[#C9A227]" />
                    <span className="text-sm text-gray-600">Actif</span>
                  </label>
                </div>
              </div>

              <button onClick={handleSaveCoupon} className="mt-6 w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                <Save className="w-4 h-4" /> {editingCoupon ? 'Mettre à jour' : 'Créer le coupon'}
              </button>
            </div>
          </div>
        )}

        {/* Reward Modal */}
        {showRewardModal && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowRewardModal(false)}>
            <div className="bg-white rounded-3xl p-8 max-w-lg w-full" onClick={e => e.stopPropagation()}>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-gray-900">
                  {editingReward ? 'Modifier' : 'Nouvelle'} Récompense
                </h3>
                <button onClick={() => setShowRewardModal(false)} className="p-2 hover:bg-gray-100 rounded-xl"><X className="w-5 h-5" /></button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2 space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Nom *</label>
                  <input value={rewardForm.name} onChange={e => setRewardForm({...rewardForm, name: e.target.value})} placeholder="Goodie, réduction, contenu exclusif..."
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Description</label>
                  <textarea value={rewardForm.description} onChange={e => setRewardForm({...rewardForm, description: e.target.value})} placeholder="Description de la récompense..."
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227] resize-none h-20" />
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Points requis *</label>
                  <input type="number" min="1" value={rewardForm.points_required} onChange={e => setRewardForm({...rewardForm, points_required: e.target.value})} placeholder="100"
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>

                <div className="space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Stock (0 = illimité)</label>
                  <input type="number" min="0" value={rewardForm.stock} onChange={e => setRewardForm({...rewardForm, stock: e.target.value})} placeholder="0"
                    className="w-full px-4 py-3 bg-gray-50 border border-[#C9A227]/30 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:border-[#C9A227]" />
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label className="text-sm text-gray-500 font-medium">Image</label>
                  <div className="flex items-center gap-4">
                    <label className="flex-shrink-0 cursor-pointer">
                      <div className="w-20 h-20 bg-gray-50 border-2 border-dashed border-[#C9A227]/30 rounded-xl flex items-center justify-center hover:border-[#C9A227] transition-colors overflow-hidden">
                        {rewardImagePreview ? (
                          <img src={rewardImagePreview} alt="Preview" className="w-full h-full object-cover" />
                        ) : (
                          <Award className="w-6 h-6 text-gray-300" />
                        )}
                      </div>
                      <input type="file" accept="image/*" className="hidden" onChange={e => {
                        const f = e.target.files?.[0]
                        if (f) { setRewardImage(f); setRewardImagePreview(URL.createObjectURL(f)) }
                      }} />
                    </label>
                    <span className="text-xs text-gray-400">Cliquez pour ajouter une image</span>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={rewardForm.is_active} onChange={e => setRewardForm({...rewardForm, is_active: e.target.checked})}
                      className="w-4 h-4 accent-[#C9A227]" />
                    <span className="text-sm text-gray-600">Actif</span>
                  </label>
                </div>
              </div>

              <button onClick={handleSaveReward} className="mt-6 w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#C9A227] text-[#0D1B2A] rounded-full font-semibold hover:glow-gold transition-all">
                <Save className="w-4 h-4" /> {editingReward ? 'Mettre à jour' : 'Créer la récompense'}
              </button>
            </div>
          </div>
        )}

        {/* === MESSAGES === */}
        {activeTab === 'messages' && (
          <div className="space-y-6">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-[#C9A227]/10 rounded-2xl flex items-center justify-center">
                    <Mail className="w-6 h-6 text-[#C9A227]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Messages de contact</h2>
                    <p className="text-gray-500 text-sm">
                      {messages.filter(m => !m.is_read).length} non lu{messages.filter(m => !m.is_read).length > 1 ? 's' : ''} sur {messages.length}
                    </p>
                  </div>
                </div>
                <div className="flex-1 sm:ml-auto">
                  <div className="relative">
                    <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={messageSearch}
                      onChange={e => setMessageSearch(e.target.value)}
                      placeholder="Rechercher un message..."
                      className="w-full pl-10 pr-4 py-3 bg-gray-50 border border-gray-200 rounded-full focus:outline-none focus:border-[#C9A227] focus:bg-white transition-all"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {filteredMessages.length === 0 && (
                <div className="bg-white rounded-3xl p-12 text-center border border-gray-100 shadow-sm">
                  <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                  <p className="text-gray-500">Aucun message de contact.</p>
                </div>
              )}
              {filteredMessages.map(m => (
                <div key={m.id} className={`bg-white rounded-2xl border shadow-sm transition-all ${m.is_read ? 'border-gray-100' : 'border-[#C9A227]/40'}`}>
                  <button
                    onClick={() => setExpandedMessage(expandedMessage === m.id ? null : m.id)}
                    className="w-full flex items-center gap-4 p-5 text-left"
                  >
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${m.is_read ? 'bg-gray-100 text-gray-500' : 'bg-[#C9A227] text-[#0D1B2A]'}`}>
                      <Mail className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-gray-900 truncate">{m.first_name} {m.last_name}</span>
                        {!m.is_read && <span className="px-2 py-0.5 bg-[#C9A227]/10 text-[#C9A227] text-xs font-semibold rounded-full flex-shrink-0">Nouveau</span>}
                      </div>
                      <div className="text-gray-500 text-sm truncate">{m.subject}</div>
                    </div>
                    <div className="hidden md:block text-right flex-shrink-0">
                      <div className="text-sm text-gray-400">{new Date(m.created_at).toLocaleString('fr-FR')}</div>
                    </div>
                    <ChevronDown className={`w-5 h-5 text-gray-400 flex-shrink-0 transition-transform ${expandedMessage === m.id ? 'rotate-180' : ''}`} />
                  </button>
                  {expandedMessage === m.id && (
                    <div className="px-5 pb-5 pl-[76px]">
                      <div className="mb-4">
                        <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                          <Mail className="w-4 h-4" /> {m.contact}
                        </div>
                        <div className="text-gray-500 text-sm mb-3">{new Date(m.created_at).toLocaleString('fr-FR')}</div>
                        <div className="bg-gray-50 border border-gray-100 rounded-xl p-4 text-gray-700 leading-relaxed whitespace-pre-wrap">{m.message}</div>
                      </div>
                      <div className="flex gap-3">
                        <button onClick={() => handleToggleMessageRead(m)} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full border border-gray-200 text-gray-600 hover:border-[#C9A227] hover:text-[#C9A227] transition-all">
                          <RefreshCw className="w-4 h-4" /> {m.is_read ? 'Marquer non lu' : 'Marquer lu'}
                        </button>
                        <button onClick={() => handleDeleteMessage(m.id)} className="flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-full border border-red-200 text-red-500 hover:bg-red-50 transition-all">
                          <Trash2 className="w-4 h-4" /> Supprimer
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}