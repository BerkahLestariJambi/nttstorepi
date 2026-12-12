'use client';

import React, { useEffect, useState, useRef } from 'react';
import {
  ShieldCheck,
  Users,
  Package,
  ShoppingBag,
  Coins,
  Search,
  Loader2,
  Trash2,
  Zap,
  Image as ImageIcon,
  RefreshCw,
  Store,
  UserCheck,
  Crown,
  Truck,
  AlertCircle,
  Tags,
  Plus,
  Pencil,
  Check,
  X,
  Wallet,
  ExternalLink,
  RotateCcw,
  Wrench,
  Percent,
  Save,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { apiClient } from '@/lib/apiClient';
import { useLanguage } from '@/context/LanguageContext';

type AdminFeatureSection =
  | 'users'
  | 'categories'
  | 'products'
  | 'orders'
  | 'finance'
  | 'payouts'
  | 'fees';
type UserRole = 'customer' | 'seller' | 'admin';

interface AdminUser {
  id: number;
  name: string;
  username?: string;
  email?: string;
  phone?: string;
  role: UserRole;
  roles?: UserRole[];
  pi_balance?: number;
  created_at?: string;
  seller?: {
    id: number;
    store_name: string;
  } | null;
}

interface AdminCategory {
  id: number;
  name: string;
  slug?: string;
  description?: string | null;
  icon?: string | null;
  products_count?: number;
}

interface AdminProduct {
  id: number;
  name: string;
  price_pi: string | number;
  discount_price_pi?: string | number | null;
  is_flash_sale?: boolean;
  stock: number;
  sisa_stock?: number;
  sold?: number;
  image_url?: string;
  image?: string;
  images?: string[] | string;
  seller?: {
    id: number;
    store_name: string;
    user?: { name: string };
  };
  category?: { name: string };
}

interface AdminOrder {
  id: number;
  order_number: string;
  recipient_name: string;
  total_amount_pi: string | number;
  shipping_cost: string | number;
  courier_company?: string;
  tracking_number?: string;
  status: string;
  created_at: string;
  user?: { name: string; username?: string };
}

interface FinanceHistoryItem {
  id: number;
  order_number: string;
  created_at: string;
  seller_name: string;
  total_amount: number;
  shipping_fee: number;
}

interface AdminA2uPayout {
  id: number;
  seller_id: number;
  order_reference: string;
  network: 'mainnet' | 'testnet';
  recipient_pi_uid: string;
  recipient_wallet_address: string | null;
  gross_amount: string;
  fee_amount: string;
  net_amount: string;
  pi_payment_id: string | null;
  txid: string | null;
  status: 'pending' | 'created' | 'submitted' | 'completed' | 'cancelled' | 'failed';
  memo: string | null;
  error_message: string | null;
  created_at: string;
  seller?: {
    id: number;
    name: string;
    username?: string | null;
  };
}

interface AdminFeeSetting {
  id: number;
  key: string;
  name: string;
  description?: string | null;
  fee_type: 'percent' | 'fixed';
  fee_value: number;
  min_fee_pi: number;
  max_fee_pi: number | null;
  is_active: boolean;
  updated_at?: string;
}

const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v', '.ogg'];

const DATE_LOCALES: Record<string, string> = {
  en: 'en-US',
  id: 'id-ID',
  zh: 'zh-CN',
  ja: 'ja-JP',
  ar: 'ar-SA',
};

const isVideoPath = (url: string): boolean => {
  const clean = url.split('?')[0].toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => clean.endsWith(ext));
};

export default function AdminDashboardPage() {
  const { t, language } = useLanguage();

  // Default null: semua panel fitur tertutup rapi (collapse) sampai salah satu card/tombol menu diklik
  const [expandedFeature, setExpandedFeature] = useState<AdminFeatureSection | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const collapsePanelRef = useRef<HTMLDivElement | null>(null);

  // Data States
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [categories, setCategories] = useState<AdminCategory[]>([]);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [financeHistory, setFinanceHistory] = useState<FinanceHistoryItem[]>([]);
  const [financeSummary, setFinanceSummary] = useState({
    total_product: 0,
    total_shipping: 0,
    total_revenue: 0,
  });
  const [payouts, setPayouts] = useState<AdminA2uPayout[]>([]);

  // Fee Settings States
  const [feeSettings, setFeeSettings] = useState<AdminFeeSetting[]>([]);
  const [feeDrafts, setFeeDrafts] = useState<
    Record<
      string,
      {
        name: string;
        description: string;
        fee_type: 'percent' | 'fixed';
        fee_value: string;
        min_fee_pi: string;
        max_fee_pi: string;
        is_active: boolean;
      }
    >
  >({});
  const [savingFeeKey, setSavingFeeKey] = useState<string | null>(null);

  // Form State Tambah / Edit Kategori
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [categoryIcon, setCategoryIcon] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<number | null>(null);
  const [savingCategory, setSavingCategory] = useState<boolean>(false);
  const [categorySearch, setCategorySearch] = useState('');

  // Filter & Search States lainnya
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [financeSellerSearch, setFinanceSellerSearch] = useState('');
  const [payoutSearch, setPayoutSearch] = useState('');

  // Loading aksi per baris
  const [updatingRoleId, setUpdatingRoleId] = useState<number | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [retryingPayoutId, setRetryingPayoutId] = useState<number | null>(null);
  const [cleaningStuck, setCleaningStuck] = useState<boolean>(false);

  const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL || 'https://nttstorepi.mejatika.com/api';
  const DOMAIN_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

  const toggleFeatureSection = (section: AdminFeatureSection) => {
    setExpandedFeature((prev) => {
      const next = prev === section ? null : section;
      if (next) {
        setTimeout(() => {
          collapsePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 180);
      }
      return next;
    });
  };

  // Helper normalisasi URL gambar produk ke /public/products/{nama_file}
  const resolveProductImageUrl = (product: AdminProduct): string => {
    const candidates: string[] = [];

    if (product.image_url) candidates.push(String(product.image_url));
    if (product.image) candidates.push(String(product.image));

    if (Array.isArray(product.images)) {
      candidates.push(...product.images.map(String));
    } else if (typeof product.images === 'string' && product.images.trim().startsWith('[')) {
      try {
        const parsed = JSON.parse(product.images);
        if (Array.isArray(parsed)) candidates.push(...parsed.map(String));
      } catch {
        // Abaikan jika bukan JSON array valid
      }
    }

    const chosenRaw =
      candidates.find((c) => c && c.trim() !== '' && !isVideoPath(c)) ||
      candidates.find((c) => c && c.trim() !== '');

    if (!chosenRaw) return '';

    const clean = chosenRaw.trim().replace(/\\/g, '/');
    if (
      (clean.startsWith('http://') || clean.startsWith('https://')) &&
      !clean.includes('nttstorepi.mejatika.com')
    ) {
      return clean;
    }

    const fileName = clean.split('/').filter(Boolean).pop();
    if (!fileName) return '';
    return `${DOMAIN_BASE_URL}/public/products/${fileName}`;
  };

  const getUserRoles = (u: AdminUser): UserRole[] => {
    if (Array.isArray(u.roles) && u.roles.length > 0) return u.roles;
    if (typeof u.roles === 'string') {
      try {
        const parsed = JSON.parse(u.roles);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      } catch {
        // Fallback ke role tunggal
      }
    }
    return u.role ? [u.role] : ['customer'];
  };

  const getRoleLabel = (role: UserRole): string => {
    if (role === 'admin') return t('roleAdmin');
    if (role === 'seller') return t('roleSeller');
    return t('roleCustomer');
  };

  const syncFeeDrafts = (list: AdminFeeSetting[]) => {
    const nextDrafts: Record<
      string,
      {
        name: string;
        description: string;
        fee_type: 'percent' | 'fixed';
        fee_value: string;
        min_fee_pi: string;
        max_fee_pi: string;
        is_active: boolean;
      }
    > = {};

    list.forEach((item) => {
      nextDrafts[item.key] = {
        name: item.name || '',
        description: item.description || '',
        fee_type: item.fee_type || 'percent',
        fee_value: String(item.fee_value ?? 0),
        min_fee_pi: String(item.min_fee_pi ?? 0),
        max_fee_pi:
          item.max_fee_pi !== null && item.max_fee_pi !== undefined ? String(item.max_fee_pi) : '',
        is_active: Boolean(item.is_active),
      };
    });

    setFeeDrafts(nextDrafts);
  };

  const fetchAllAdminData = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const [
        usersJson,
        categoriesJson,
        productsJson,
        ordersJson,
        financeJson,
        payoutsJson,
        feesJson,
      ]: any[] = await Promise.all([
        apiClient('/admin/users'),
        apiClient('/admin/categories').catch(() => ({ success: false, data: [] })),
        apiClient('/admin/products'),
        apiClient('/admin/orders'),
        apiClient('/admin/finance'),
        apiClient('/pi/a2u/history').catch(() => ({ success: false, data: [] })),
        apiClient('/fee-settings').catch(() => ({ success: false, data: [] })),
      ]);

      if (usersJson?.success) setUsers(usersJson.data || []);
      else if (Array.isArray(usersJson)) setUsers(usersJson);

      if (categoriesJson?.success) setCategories(categoriesJson.data || []);
      else if (Array.isArray(categoriesJson)) setCategories(categoriesJson);

      if (productsJson?.success) setProducts(productsJson.data || []);
      else if (Array.isArray(productsJson)) setProducts(productsJson);

      if (ordersJson?.success) setOrders(ordersJson.data || []);
      else if (Array.isArray(ordersJson)) setOrders(ordersJson);

      if (financeJson?.success && financeJson.data) {
        setFinanceHistory(financeJson.data.history || []);
        setFinanceSummary(
          financeJson.data.summary || {
            total_product: 0,
            total_shipping: 0,
            total_revenue: 0,
          }
        );
      }

      const payoutList = payoutsJson?.data?.data || payoutsJson?.data || [];
      setPayouts(Array.isArray(payoutList) ? payoutList : []);

      const feeList = feesJson?.data || (Array.isArray(feesJson) ? feesJson : []);
      if (Array.isArray(feeList)) {
        setFeeSettings(feeList);
        syncFeeDrafts(feeList);
      }
    } catch (error: any) {
      console.error('Admin Dashboard fetch error:', error);
      setFetchError(error?.message || t('serverLoadErrorTitle'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllAdminData();
  }, []);

  // --- HANDLER UPDATE FEE SETTING ---
  const handleUpdateFeeDraft = (
    key: string,
    field:
      | 'name'
      | 'description'
      | 'fee_type'
      | 'fee_value'
      | 'min_fee_pi'
      | 'max_fee_pi'
      | 'is_active',
    value: string | boolean
  ) => {
    setFeeDrafts((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
  };

  const handleSaveFeeSetting = async (key: string) => {
    const draft = feeDrafts[key];
    if (!draft) return;

    const numericFeeValue = parseFloat(draft.fee_value);
    if (isNaN(numericFeeValue) || numericFeeValue < 0) {
      Swal.fire('Validation Error', 'Fee value must be 0 or greater.', 'warning');
      return;
    }

    if (draft.fee_type === 'percent' && numericFeeValue > 100) {
      Swal.fire('Validation Error', 'Percentage fee cannot exceed 100%.', 'warning');
      return;
    }

    setSavingFeeKey(key);
    try {
      const payload = {
        name: draft.name.trim() || key,
        description: draft.description.trim() || null,
        fee_type: draft.fee_type,
        fee_value: numericFeeValue,
        min_fee_pi: draft.min_fee_pi !== '' ? Math.max(0, parseFloat(draft.min_fee_pi) || 0) : 0,
        max_fee_pi:
          draft.max_fee_pi !== '' && parseFloat(draft.max_fee_pi) > 0
            ? parseFloat(draft.max_fee_pi)
            : null,
        is_active: draft.is_active,
      };

      const json: any = await apiClient(`/admin/fee-settings/${key}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });

      if (json && json.success === false) {
        throw new Error(json.message || 'Failed to update fee setting.');
      }

      if (json?.data) {
        setFeeSettings((prev) =>
          prev.map((item) => (item.key === key ? { ...item, ...json.data } : item))
        );
      }

      Swal.fire({
        icon: 'success',
        title: 'Fee Setting Saved',
        text: json?.message || 'Service fee settings have been updated successfully.',
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire('Failed', err?.message || 'Failed to save fee setting.', 'error');
    } finally {
      setSavingFeeKey(null);
    }
  };

  // --- HANDLER RETRY DISBURSE & CLEANUP STUCK A2U ---
  const handleRetryDisburse = async (item: AdminA2uPayout) => {
    const confirm = await Swal.fire({
      title: t('retryPayoutConfirmTitle'),
      text: `${t('retryPayoutConfirmText')} π ${parseFloat(item.net_amount).toFixed(4)} (#${item.order_reference})`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#059669',
      cancelButtonColor: '#6b7280',
      confirmButtonText: t('yesRetryPayoutBtn'),
      cancelButtonText: t('cancel'),
    });

    if (!confirm.isConfirmed) return;

    setRetryingPayoutId(item.id);
    try {
      const json: any = await apiClient('/pi/a2u/disburse', {
        method: 'POST',
        body: JSON.stringify({
          seller_id: item.seller_id,
          order_reference: item.order_reference,
          gross_amount: parseFloat(item.gross_amount),
        }),
      });

      if (json && json.success === false) {
        throw new Error(json.message || t('retryPayoutFailedText'));
      }

      Swal.fire(t('successTitle'), json?.message || t('retryPayoutSuccessText'), 'success');
      fetchAllAdminData();
    } catch (err: any) {
      Swal.fire(t('failedTitle'), err?.message || t('retryPayoutFailedText'), 'error');
    } finally {
      setRetryingPayoutId(null);
    }
  };

  const handleCleanupStuckPayouts = async () => {
    setCleaningStuck(true);
    try {
      const json: any = await apiClient('/pi/a2u/cleanup-stuck', {
        method: 'POST',
      });

      if (json && json.success === false) {
        throw new Error(json.message || t('cleanupStuckFailedText'));
      }

      const logsText =
        Array.isArray(json?.logs) && json.logs.length > 0
          ? json.logs.join('\n')
          : t('noStuckTransactionsFound');

      await Swal.fire(t('cleanupStuckDoneTitle'), logsText, 'info');
      fetchAllAdminData();
    } catch (err: any) {
      Swal.fire(t('failedTitle'), err?.message || t('cleanupStuckFailedText'), 'error');
    } finally {
      setCleaningStuck(false);
    }
  };

  // --- HANDLER TAMBAH / EDIT KATEGORI ---
  const resetCategoryForm = () => {
    setCategoryName('');
    setCategoryDescription('');
    setCategoryIcon('');
    setEditingCategoryId(null);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryName.trim()) return;

    setSavingCategory(true);
    try {
      const payload = {
        name: categoryName.trim(),
        description: categoryDescription.trim() || null,
        icon: categoryIcon.trim() || null,
      };

      const json: any = editingCategoryId
        ? await apiClient(`/admin/categories/${editingCategoryId}`, {
            method: 'PUT',
            body: JSON.stringify(payload),
          })
        : await apiClient('/admin/categories', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      if (json && json.success === false) {
        throw new Error(json.message || t('categorySaveError'));
      }

      if (editingCategoryId) {
        setCategories((prev) =>
          prev.map((c) => (c.id === editingCategoryId ? { ...c, ...(json.data || payload) } : c))
        );
      } else if (json?.data) {
        setCategories((prev) => [...prev, json.data].sort((a, b) => a.name.localeCompare(b.name)));
      }

      resetCategoryForm();
      Swal.fire({
        icon: 'success',
        title: t('successTitle'),
        text: json?.message || t('categorySavedSuccess'),
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire(t('failedTitle'), err?.message || t('categorySaveError'), 'error');
    } finally {
      setSavingCategory(false);
    }
  };

  const handleEditCategoryClick = (cat: AdminCategory) => {
    setEditingCategoryId(cat.id);
    setCategoryName(cat.name);
    setCategoryDescription(cat.description || '');
    setCategoryIcon(cat.icon || '');
  };

  const handleDeleteCategory = async (cat: AdminCategory) => {
    const confirm = await Swal.fire({
      title: t('confirmDeleteCategoryTitle'),
      text: `"${cat.name}" ${t('confirmDeleteCategoryText')}`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: t('deleteProduct'),
      cancelButtonText: t('cancel'),
    });

    if (!confirm.isConfirmed) return;

    try {
      const json: any = await apiClient(`/admin/categories/${cat.id}`, {
        method: 'DELETE',
      });

      if (json && json.success === false) {
        throw new Error(json.message || t('categoryDeleteError'));
      }

      setCategories((prev) => prev.filter((c) => c.id !== cat.id));
      if (editingCategoryId === cat.id) resetCategoryForm();

      Swal.fire({
        icon: 'success',
        title: t('successTitle'),
        text: t('categoryDeletedSuccess'),
        timer: 1400,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire(t('failedTitle'), err?.message || t('categoryDeleteError'), 'error');
    }
  };

  // --- HANDLER TOGGLE MULTI-ROLE UNTUK 1 USER ID ---
  const handleToggleUserRole = async (user: AdminUser, targetRole: UserRole) => {
    const currentRoles = getUserRoles(user);
    const exists = currentRoles.includes(targetRole);

    if (exists && currentRoles.length === 1) {
      Swal.fire(t('roleCannotBeEmptyTitle'), t('roleCannotBeEmptyText'), 'warning');
      return;
    }

    const updatedRoles: UserRole[] = exists
      ? currentRoles.filter((r) => r !== targetRole)
      : [...currentRoles, targetRole];

    setUpdatingRoleId(user.id);
    try {
      const json: any = await apiClient(`/admin/users/${user.id}/role`, {
        method: 'PUT',
        body: JSON.stringify({ roles: updatedRoles }),
      });

      if (json && json.success === false) {
        throw new Error(json.message || t('failedTitle'));
      }

      setUsers((prev) =>
        prev.map((u) =>
          u.id === user.id
            ? {
                ...u,
                ...(json?.data || {}),
                roles: updatedRoles,
                role: json?.data?.role || u.role,
              }
            : u
        )
      );

      Swal.fire({
        icon: 'success',
        title: t('roleUpdatedTitle'),
        text: json?.message || `${user.name}: ${updatedRoles.map(getRoleLabel).join(', ')}`,
        timer: 1400,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire(t('failedTitle'), err?.message || t('failedTitle'), 'error');
    } finally {
      setUpdatingRoleId(null);
    }
  };

  // --- HANDLER HAPUS PRODUK OLEH ADMIN ---
  const handleDeleteProduct = async (product: AdminProduct) => {
    const confirm = await Swal.fire({
      title: t('confirmDeleteProductTitle'),
      text: `${product.name} - ${t('confirmDeleteProductText')}`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: t('deleteProduct'),
      cancelButtonText: t('cancel'),
    });

    if (!confirm.isConfirmed) return;

    try {
      const json: any = await apiClient(`/admin/products/${product.id}`, {
        method: 'DELETE',
      });

      if (json && json.success === false) {
        throw new Error(json.message || t('failedTitle'));
      }

      setProducts((prev) => prev.filter((p) => p.id !== product.id));
      Swal.fire(t('successTitle'), t('productDeletedSuccess'), 'success');
    } catch (err: any) {
      Swal.fire(t('failedTitle'), err?.message || t('failedTitle'), 'error');
    }
  };

  // --- HANDLER UBAH STATUS ORDER OLEH ADMIN ---
  const handleOrderStatusChange = async (orderId: number, newStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      const json: any = await apiClient(`/admin/orders/${orderId}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      });

      if (json && json.success === false) {
        throw new Error(json.message || t('failedTitle'));
      }

      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
      );

      Swal.fire({
        icon: 'success',
        title: t('statusUpdatedTitle'),
        text: `${t('orderStatusUpdated')} (${newStatus})`,
        timer: 1400,
        showConfirmButton: false,
      });
    } catch (err: any) {
      Swal.fire(t('failedTitle'), err?.message || t('failedTitle'), 'error');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Filter Data
  const filteredUsers = users.filter((u) => {
    const userRoles = getUserRoles(u);
    const matchRole = roleFilter === 'all' || userRoles.includes(roleFilter);
    const keyword = userSearch.toLowerCase();
    const matchSearch =
      u.name?.toLowerCase().includes(keyword) ||
      u.username?.toLowerCase().includes(keyword) ||
      u.email?.toLowerCase().includes(keyword) ||
      u.seller?.store_name?.toLowerCase().includes(keyword);
    return matchRole && matchSearch;
  });

  const filteredCategories = categories.filter((c) =>
    c.name?.toLowerCase().includes(categorySearch.toLowerCase())
  );

  const filteredProducts = products.filter((p) =>
    p.name?.toLowerCase().includes(productSearch.toLowerCase())
  );

  const filteredOrders = orders.filter(
    (o) =>
      o.order_number?.toLowerCase().includes(orderSearch.toLowerCase()) ||
      o.recipient_name?.toLowerCase().includes(orderSearch.toLowerCase())
  );

  const filteredFinance = financeHistory.filter((f) =>
    f.seller_name?.toLowerCase().includes(financeSellerSearch.toLowerCase())
  );

  const filteredPayouts = payouts.filter((p) => {
    const q = payoutSearch.toLowerCase();
    return (
      p.order_reference?.toLowerCase().includes(q) ||
      p.seller?.name?.toLowerCase().includes(q) ||
      p.seller?.username?.toLowerCase().includes(q) ||
      p.status?.toLowerCase().includes(q)
    );
  });

  const totalAdmins = users.filter((u) => getUserRoles(u).includes('admin')).length;
  const totalSellers = users.filter((u) => getUserRoles(u).includes('seller')).length;
  const totalCustomers = users.filter((u) => getUserRoles(u).includes('customer')).length;

  const totalDisbursedNet = payouts
    .filter((p) => p.status === 'completed')
    .reduce((sum, p) => sum + (parseFloat(p.net_amount) || 0), 0);
  const totalPlatformFee = payouts
    .filter((p) => p.status === 'completed')
    .reduce((sum, p) => sum + (parseFloat(p.fee_amount) || 0), 0);
  const pendingActionCount = payouts.filter(
    (p) => p.status !== 'completed' && p.status !== 'cancelled'
  ).length;

  const getOrderStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
        return 'bg-emerald-100 text-emerald-700';
      case 'completed':
        return 'bg-blue-100 text-blue-700';
      case 'shipped':
      case 'processing':
        return 'bg-amber-100 text-amber-700';
      case 'cancelled':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getPayoutStatusBadge = (status: AdminA2uPayout['status']) => {
    const styles: Record<string, string> = {
      completed: 'bg-emerald-100 text-emerald-700',
      submitted: 'bg-blue-100 text-blue-700',
      created: 'bg-amber-100 text-amber-700',
      pending: 'bg-gray-100 text-gray-700',
      failed: 'bg-red-100 text-red-700',
      cancelled: 'bg-rose-100 text-rose-700',
    };
    return styles[status] || styles.pending;
  };

  // Konfigurasi 7 Tombol/Card Menu Fitur (Collapsed by default)
  const adminFeatureLaunchers: {
    key: AdminFeatureSection;
    title: string;
    subtitle: string;
    badge: string;
    icon: React.ReactNode;
    accentBg: string;
    accentText: string;
    activeRing: string;
  }[] = [
    {
      key: 'users',
      title: t('adminTabUsers'),
      subtitle: 'Atur hak akses Customer, Seller & Admin',
      badge: `${users.length} Users`,
      icon: <Users className="w-5 h-5" />,
      accentBg: 'bg-purple-500/10',
      accentText: 'text-purple-700',
      activeRing: 'border-purple-600 ring-4 ring-purple-500/15 bg-purple-50/30',
    },
    {
      key: 'categories',
      title: t('adminTabCategories'),
      subtitle: 'Tambah, ubah & kelola kategori produk',
      badge: `${categories.length} Categories`,
      icon: <Tags className="w-5 h-5" />,
      accentBg: 'bg-amber-500/10',
      accentText: 'text-amber-600',
      activeRing: 'border-amber-500 ring-4 ring-amber-500/15 bg-amber-50/30',
    },
    {
      key: 'products',
      title: t('adminTabProducts'),
      subtitle: 'Moderasi seluruh katalog produk toko',
      badge: `${products.length} Items`,
      icon: <Package className="w-5 h-5" />,
      accentBg: 'bg-orange-500/10',
      accentText: 'text-orange-600',
      activeRing: 'border-orange-500 ring-4 ring-orange-500/15 bg-orange-50/30',
    },
    {
      key: 'orders',
      title: t('adminTabOrders'),
      subtitle: 'Pantau status pesanan & resi pengiriman',
      badge: `${orders.length} Orders`,
      icon: <ShoppingBag className="w-5 h-5" />,
      accentBg: 'bg-emerald-500/10',
      accentText: 'text-emerald-600',
      activeRing: 'border-emerald-600 ring-4 ring-emerald-500/15 bg-emerald-50/30',
    },
    {
      key: 'finance',
      title: t('adminTabFinance'),
      subtitle: 'Rekap omzet produk & ongkos kirim',
      badge: `π ${Number(financeSummary.total_revenue || 0).toFixed(2)}`,
      icon: <Coins className="w-5 h-5" />,
      accentBg: 'bg-sky-500/10',
      accentText: 'text-sky-600',
      activeRing: 'border-sky-600 ring-4 ring-sky-500/15 bg-sky-50/30',
    },
    {
      key: 'payouts',
      title: t('adminTabA2uPayouts'),
      subtitle: 'Kontrol pencairan & retry Pi A2U',
      badge: `${payouts.length} A2U`,
      icon: <Wallet className="w-5 h-5" />,
      accentBg: 'bg-teal-500/10',
      accentText: 'text-teal-700',
      activeRing: 'border-teal-600 ring-4 ring-teal-500/15 bg-teal-50/30',
    },
    {
      key: 'fees',
      title: 'Fee Settings',
      subtitle: 'Atur komisi withdraw & biaya batal order',
      badge: `${feeSettings.length} Rules`,
      icon: <Percent className="w-5 h-5" />,
      accentBg: 'bg-indigo-500/10',
      accentText: 'text-indigo-700',
      activeRing: 'border-indigo-600 ring-4 ring-indigo-500/15 bg-indigo-50/30',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-gray-900 pb-24">
      {/* Top Hero Super Admin Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#23113A] via-[#3B1764] to-[#1E1438] text-white">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-indigo-400/15 blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <div className="p-3.5 bg-white/10 backdrop-blur-md border border-white/15 rounded-2xl shrink-0">
                <ShieldCheck className="w-8 h-8 text-amber-300" />
              </div>
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 bg-amber-400 text-purple-950 text-[10px] font-black uppercase rounded-full tracking-wider">
                  <Sparkles className="w-3 h-3" />
                  <span>{t('superAdminBadge')}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
                  {t('adminControlCenterTitle')}
                </h1>
                <p className="text-xs sm:text-sm text-purple-200/85 max-w-2xl">
                  {t('adminControlCenterSubtitle')}
                </p>
              </div>
            </div>

            <button
              onClick={fetchAllAdminData}
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 bg-white/15 hover:bg-white/25 border border-white/15 text-white font-bold px-4 py-2.5 rounded-2xl transition text-xs self-start sm:self-center cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{t('refreshDataBtn')}</span>
            </button>
          </div>

          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-7">
            <div
              onClick={() => toggleFeatureSection('users')}
              className="p-4 sm:p-5 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
                  {t('totalUsersCard')}
                </span>
                <div className="w-8 h-8 rounded-xl bg-purple-400/20 text-purple-200 flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white">{users.length}</h3>
              <p className="text-[11px] text-purple-200/75 mt-1">
                {totalCustomers} {t('roleCustomer')} • {totalSellers} {t('roleSeller')} •{' '}
                {totalAdmins} {t('roleAdmin')}
              </p>
            </div>

            <div
              onClick={() => toggleFeatureSection('products')}
              className="p-4 sm:p-5 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  {t('totalProductsCard')}
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-amber-300">{products.length}</h3>
              <p className="text-[11px] text-purple-200/75 mt-1">
                {products.filter((p) => p.is_flash_sale).length}{' '}
                {t('activeFlashSaleCountSuffix')}
              </p>
            </div>

            <div
              onClick={() => toggleFeatureSection('orders')}
              className="p-4 sm:p-5 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  {t('totalOrdersCard')}
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-400/20 text-emerald-300 flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-white">{orders.length}</h3>
              <p className="text-[11px] text-purple-200/75 mt-1">
                {orders.filter((o) => o.status === 'paid' || o.status === 'completed').length}{' '}
                {t('paidTransactionsSuffix')}
              </p>
            </div>

            <div
              onClick={() => toggleFeatureSection('finance')}
              className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-amber-400/25 to-purple-500/20 hover:from-amber-400/35 hover:to-purple-500/30 backdrop-blur-md border border-amber-300/35 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  {t('totalPiRevenueCard')}
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-400/25 text-amber-200 flex items-center justify-center">
                  <Coins className="w-4 h-4" />
                </div>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-amber-300">
                π {Number(financeSummary.total_revenue || 0).toFixed(2)}
              </h3>
              <p className="text-[11px] text-amber-100/80 mt-1">
                {t('a2uPlatformFeeSummaryPrefix')}: π {totalPlatformFee.toFixed(4)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTAINER */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 space-y-6 relative z-20">
        {/* Banner Diagnosa Error API */}
        {fetchError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-5 py-4 rounded-2xl text-xs flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
            <div>
              <p className="font-bold">{t('serverLoadErrorTitle')}</p>
              <p className="mt-0.5">{fetchError}</p>
            </div>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-3xl p-16 border border-gray-100 shadow-sm flex flex-col items-center justify-center gap-3 text-gray-400">
            <Loader2 className="w-9 h-9 animate-spin text-purple-700" />
            <span className="text-sm font-medium">{t('loadingSystemData')}</span>
          </div>
        ) : (
          <>
            {/* FEATURE LAUNCHER CARDS (Hanya tombol/card menu yang tampil di awal; klik untuk membuka/menutup panel) */}
            <div className="bg-white rounded-3xl border border-gray-200/80 shadow-sm p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <LayoutGrid className="w-4 h-4 text-purple-700" />
                  <span className="text-xs font-black uppercase tracking-wider text-gray-500">
                    Menu Kontrol Admin (Klik kartu fitur untuk membuka / menutup)
                  </span>
                </div>
                {expandedFeature && (
                  <button
                    type="button"
                    onClick={() => setExpandedFeature(null)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:text-gray-900 px-3 py-1 rounded-full bg-gray-100 hover:bg-gray-200 transition cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Tutup Panel</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {adminFeatureLaunchers.map((item) => {
                  const isOpen = expandedFeature === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => toggleFeatureSection(item.key)}
                      aria-expanded={isOpen}
                      className={`text-left p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-3 cursor-pointer group ${
                        isOpen
                          ? item.activeRing
                          : 'border-gray-200/90 bg-white hover:border-gray-300 hover:shadow-md hover:-translate-y-0.5'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`w-11 h-11 rounded-2xl ${item.accentBg} ${item.accentText} flex items-center justify-center shrink-0 group-hover:scale-105 transition`}
                        >
                          {item.icon}
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-gray-100 text-gray-700">
                          {item.badge}
                        </span>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-black text-gray-900 text-sm">{item.title}</h3>
                          <ChevronDown
                            className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-300 ${
                              isOpen ? 'rotate-180 text-gray-900' : ''
                            }`}
                          />
                        </div>
                        <p className="text-[11px] text-gray-500 mt-0.5">{item.subtitle}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* COLLAPSIBLE FEATURE PANEL CONTAINER (Muncul hanya setelah diklik) */}
            <div ref={collapsePanelRef}>
              {/* ========================================================= */}
              {/* COLLAPSE 1: MANAJEMEN PENGGUNA & MULTI-ROLE               */}
              {/* ========================================================= */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  expandedFeature === 'users'
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="bg-white rounded-3xl border border-purple-200/80 shadow-md overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-purple-50/60 to-white">
                      <div>
                        <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                          <Users className="w-5 h-5 text-purple-700" />{' '}
                          {t('userManagementHeading')}
                        </h2>
                        <p className="text-xs text-gray-500">{t('userManagementHint')}</p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <select
                          value={roleFilter}
                          onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                          className="px-3 py-2 bg-white border border-gray-200 rounded-xl text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-purple-600"
                        >
                          <option value="all">
                            {t('allRolesFilter')} ({users.length})
                          </option>
                          <option value="customer">
                            {t('roleCustomer')} ({totalCustomers})
                          </option>
                          <option value="seller">
                            {t('roleSeller')} ({totalSellers})
                          </option>
                          <option value="admin">
                            {t('roleAdmin')} ({totalAdmins})
                          </option>
                        </select>

                        <div className="relative w-full sm:w-64">
                          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            placeholder={t('searchUserPlaceholder')}
                            value={userSearch}
                            onChange={(e) => setUserSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedFeature(null)}
                          className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer self-end sm:self-auto"
                          title="Tutup panel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                            <th className="p-4 pl-6">{t('colUser')}</th>
                            <th className="p-4">{t('colStoreContact')}</th>
                            <th className="p-4">{t('colActiveRoles')}</th>
                            <th className="p-4 pr-6 text-right">{t('colManageMultiRole')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                          {filteredUsers.length === 0 ? (
                            <tr>
                              <td colSpan={4} className="p-10 text-center text-gray-400">
                                {t('noUsersDisplayed')}
                              </td>
                            </tr>
                          ) : (
                            filteredUsers.map((u) => {
                              const userRoles = getUserRoles(u);

                              return (
                                <tr key={u.id} className="hover:bg-gray-50/50 transition">
                                  <td className="p-4 pl-6">
                                    <div className="font-bold text-gray-900">
                                      {u.name}{' '}
                                      <span className="text-[10px] text-gray-400 font-normal">
                                        (ID: {u.id})
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-gray-400">
                                      @{u.username || `user_${u.id}`} {u.email ? `• ${u.email}` : ''}
                                    </div>
                                  </td>
                                  <td className="p-4">
                                    {u.seller?.store_name ? (
                                      <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                                        <Store className="w-3.5 h-3.5" /> {u.seller.store_name}
                                      </span>
                                    ) : (
                                      <span className="text-gray-400">{u.phone || '-'}</span>
                                    )}
                                  </td>
                                  <td className="p-4">
                                    <div className="flex items-center gap-1 flex-wrap">
                                      {userRoles.map((r) => (
                                        <span
                                          key={r}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${
                                            r === 'admin'
                                              ? 'bg-purple-100 text-purple-800 border-purple-200'
                                              : r === 'seller'
                                              ? 'bg-amber-100 text-amber-800 border-amber-200'
                                              : 'bg-sky-100 text-sky-800 border-sky-200'
                                          }`}
                                        >
                                          {r === 'admin' && <Crown className="w-2.5 h-2.5" />}
                                          {r === 'seller' && <Store className="w-2.5 h-2.5" />}
                                          {r === 'customer' && <UserCheck className="w-2.5 h-2.5" />}
                                          {getRoleLabel(r)}
                                        </span>
                                      ))}
                                    </div>
                                  </td>
                                  <td className="p-4 pr-6 text-right">
                                    <div className="inline-flex items-center justify-end gap-1.5 flex-wrap">
                                      {updatingRoleId === u.id && (
                                        <Loader2 className="w-4 h-4 animate-spin text-purple-700 mr-1" />
                                      )}

                                      {(['customer', 'seller', 'admin'] as UserRole[]).map(
                                        (roleOption) => {
                                          const isChecked = userRoles.includes(roleOption);
                                          const activeColors: Record<UserRole, string> = {
                                            customer: 'bg-sky-600 text-white border-sky-600',
                                            seller: 'bg-amber-500 text-white border-amber-500',
                                            admin: 'bg-purple-700 text-white border-purple-700',
                                          };
                                          const labelText = getRoleLabel(roleOption);

                                          return (
                                            <button
                                              key={roleOption}
                                              type="button"
                                              disabled={updatingRoleId === u.id}
                                              onClick={() => handleToggleUserRole(u, roleOption)}
                                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold uppercase border transition cursor-pointer disabled:opacity-50 ${
                                                isChecked
                                                  ? activeColors[roleOption]
                                                  : 'bg-white text-gray-400 border-gray-200 hover:border-gray-400 hover:text-gray-600'
                                              }`}
                                            >
                                              {isChecked ? `✓ ${labelText}` : labelText}
                                            </button>
                                          );
                                        }
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* COLLAPSE 2: TAMBAH & KELOLA KATEGORI PRODUK               */}
              {/* ========================================================= */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  expandedFeature === 'categories'
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Form Tambah / Edit Kategori */}
                    <div className="bg-white rounded-3xl border border-amber-200/80 shadow-md p-6 h-fit">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                            <Tags className="w-5 h-5 text-purple-700" />
                            {editingCategoryId
                              ? t('editCategoryTitle')
                              : t('addNewCategoryTitle')}
                          </h2>
                          <p className="text-xs text-gray-500 mt-1">{t('addCategoryFormHint')}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedFeature(null)}
                          className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer lg:hidden"
                          title="Tutup panel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <form onSubmit={handleSaveCategory} className="space-y-4 mt-5">
                        <div>
                          <label className="block text-xs font-bold text-gray-700 mb-1.5">
                            {t('categoryNameField')} <span className="text-red-500">*</span>
                          </label>
                          <input
                            type="text"
                            required
                            placeholder={t('categoryNamePlaceholder')}
                            value={categoryName}
                            onChange={(e) => setCategoryName(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-gray-700 mb-1.5">
                            {t('categoryIconField')}
                          </label>
                          <input
                            type="text"
                            placeholder={t('categoryIconPlaceholder')}
                            value={categoryIcon}
                            onChange={(e) => setCategoryIcon(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-gray-700 mb-1.5">
                            {t('categoryDescriptionField')}
                          </label>
                          <textarea
                            rows={3}
                            placeholder={t('categoryDescriptionPlaceholder')}
                            value={categoryDescription}
                            onChange={(e) => setCategoryDescription(e.target.value)}
                            className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="submit"
                            disabled={savingCategory || !categoryName.trim()}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 bg-purple-700 hover:bg-purple-800 text-white font-bold py-2.5 px-4 rounded-xl text-xs transition disabled:opacity-50 cursor-pointer"
                          >
                            {savingCategory ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : editingCategoryId ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <Plus className="w-4 h-4" />
                            )}
                            <span>
                              {editingCategoryId
                                ? t('saveCategoryChangesBtn')
                                : t('addCategoryBtn')}
                            </span>
                          </button>

                          {editingCategoryId && (
                            <button
                              type="button"
                              onClick={resetCategoryForm}
                              className="inline-flex items-center justify-center gap-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2.5 px-3 rounded-xl text-xs transition cursor-pointer"
                            >
                              <X className="w-4 h-4" />
                              <span>{t('cancel')}</span>
                            </button>
                          )}
                        </div>
                      </form>
                    </div>

                    {/* Daftar Kategori Tersimpan */}
                    <div className="lg:col-span-2 bg-white rounded-3xl border border-amber-200/80 shadow-md overflow-hidden">
                      <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-amber-50/50 to-white">
                        <div>
                          <h3 className="font-bold text-gray-900 text-base">
                            {t('activeCategoriesListHeading')} ({categories.length})
                          </h3>
                          <p className="text-xs text-gray-500">{t('activeCategoriesListHint')}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <div className="relative w-full sm:w-56">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                              type="text"
                              placeholder={t('searchCategoryPlaceholder')}
                              value={categorySearch}
                              onChange={(e) => setCategorySearch(e.target.value)}
                              className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedFeature(null)}
                            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer hidden lg:inline-flex"
                            title="Tutup panel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                              <th className="p-4 pl-6">{t('colCategoryName')}</th>
                              <th className="p-4">{t('colSlugDescription')}</th>
                              <th className="p-4">{t('colProductCount')}</th>
                              <th className="p-4 pr-6 text-right">{t('colAction')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 text-xs">
                            {filteredCategories.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="p-10 text-center text-gray-400">
                                  {t('noCategoriesSaved')}
                                </td>
                              </tr>
                            ) : (
                              filteredCategories.map((cat) => (
                                <tr key={cat.id} className="hover:bg-gray-50/50 transition">
                                  <td className="p-4 pl-6">
                                    <div className="font-bold text-gray-900 flex items-center gap-2">
                                      {cat.icon && <span className="text-base">{cat.icon}</span>}
                                      <span>{cat.name}</span>
                                    </div>
                                  </td>
                                  <td className="p-4">
                                    {cat.slug && (
                                      <span className="text-[11px] font-mono text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                                        {cat.slug}
                                      </span>
                                    )}
                                    {cat.description && (
                                      <p className="text-[11px] text-gray-400 mt-1 line-clamp-1">
                                        {cat.description}
                                      </p>
                                    )}
                                  </td>
                                  <td className="p-4">
                                    <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700">
                                      {cat.products_count ?? 0} {t('productsCountSuffix')}
                                    </span>
                                  </td>
                                  <td className="p-4 pr-6 text-right">
                                    <div className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleEditCategoryClick(cat)}
                                        className="p-2 text-gray-500 hover:text-amber-600 hover:bg-amber-50 rounded-xl transition cursor-pointer"
                                        title={t('editCategoryTooltip')}
                                      >
                                        <Pencil className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteCategory(cat)}
                                        className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                        title={t('deleteCategoryTooltip')}
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* COLLAPSE 3: SEMUA PRODUK                                  */}
              {/* ========================================================= */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  expandedFeature === 'products'
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="bg-white rounded-3xl border border-orange-200/80 shadow-md overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-orange-50/50 to-white">
                      <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                        <Package className="w-5 h-5 text-amber-500" />{' '}
                        {t('allMarketplaceProductsHeading')}
                      </h2>

                      <div className="flex items-center gap-2">
                        <div className="relative w-full sm:w-64">
                          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            placeholder={t('searchProductNamePlaceholder')}
                            value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedFeature(null)}
                          className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                          title="Tutup panel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                            <th className="p-4 pl-6">{t('colProduct')}</th>
                            <th className="p-4">{t('colStoreSeller')}</th>
                            <th className="p-4">{t('colPricePi')}</th>
                            <th className="p-4">{t('colRemainingStock')}</th>
                            <th className="p-4 pr-6 text-right">{t('colAction')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                          {filteredProducts.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="p-10 text-center text-gray-400">
                                {t('noProductsDisplayed')}
                              </td>
                            </tr>
                          ) : (
                            filteredProducts.map((p) => {
                              const sisa =
                                p.sisa_stock !== undefined && p.sisa_stock !== null
                                  ? p.sisa_stock
                                  : Math.max(0, Number(p.stock || 0) - Number(p.sold || 0));
                              const thumbUrl = resolveProductImageUrl(p);

                              return (
                                <tr key={p.id} className="hover:bg-gray-50/50 transition">
                                  <td className="p-4 pl-6 flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-xl bg-gray-100 overflow-hidden flex-shrink-0 border border-gray-100 flex items-center justify-center">
                                      {thumbUrl ? (
                                        <img
                                          src={thumbUrl}
                                          alt={p.name}
                                          onError={(e) => {
                                            const target = e.currentTarget;
                                            if (!target.dataset.fallbackTried) {
                                              target.dataset.fallbackTried = '1';
                                              const fileName = target.src.split('/').pop();
                                              if (fileName) {
                                                target.src = `${DOMAIN_BASE_URL}/public/products/${fileName}`;
                                              }
                                            }
                                          }}
                                          className="w-full h-full object-cover"
                                        />
                                      ) : (
                                        <ImageIcon className="w-4 h-4 text-gray-400" />
                                      )}
                                    </div>
                                    <div>
                                      <div className="flex items-center gap-1.5">
                                        <span className="font-bold text-gray-900">{p.name}</span>
                                        {p.is_flash_sale && (
                                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-orange-100 text-orange-700">
                                            <Zap className="w-2.5 h-2.5" /> {t('flashSaleTag')}
                                          </span>
                                        )}
                                      </div>
                                      <span className="text-[11px] text-gray-400">
                                        {p.category?.name || t('allCategories')}
                                      </span>
                                    </div>
                                  </td>
                                  <td className="p-4 font-medium text-gray-600">
                                    {p.seller?.store_name ||
                                      p.seller?.user?.name ||
                                      t('defaultSellerName')}
                                  </td>
                                  <td className="p-4 font-bold text-amber-600">
                                    {p.discount_price_pi && Number(p.discount_price_pi) > 0 ? (
                                      <div>
                                        <span className="text-orange-600">
                                          π {p.discount_price_pi}
                                        </span>
                                        <span className="block text-[10px] text-gray-400 line-through">
                                          π {p.price_pi}
                                        </span>
                                      </div>
                                    ) : (
                                      `π ${p.price_pi}`
                                    )}
                                  </td>
                                  <td className="p-4">
                                    <span className="font-bold text-gray-800">
                                      {sisa} / {p.stock}
                                    </span>
                                    <span className="block text-[10px] text-gray-400">
                                      {t('sold')}: {p.sold ?? 0}
                                    </span>
                                  </td>
                                  <td className="p-4 pr-6 text-right">
                                    <button
                                      onClick={() => handleDeleteProduct(p)}
                                      className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                                      title={t('deleteProduct')}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* COLLAPSE 4: SEMUA PESANAN                                 */}
              {/* ========================================================= */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  expandedFeature === 'orders'
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="bg-white rounded-3xl border border-emerald-200/80 shadow-md overflow-hidden">
                    <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-emerald-50/50 to-white">
                      <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                        <ShoppingBag className="w-5 h-5 text-emerald-600" />{' '}
                        {t('allOrderTransactionsHeading')}
                      </h2>

                      <div className="flex items-center gap-2">
                        <div className="relative w-full sm:w-64">
                          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                          <input
                            type="text"
                            placeholder={t('searchOrderRecipientPlaceholder')}
                            value={orderSearch}
                            onChange={(e) => setOrderSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedFeature(null)}
                          className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                          title="Tutup panel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                            <th className="p-4 pl-6">{t('colOrderNo')}</th>
                            <th className="p-4">{t('colBuyerRecipient')}</th>
                            <th className="p-4">{t('colCourierTracking')}</th>
                            <th className="p-4">{t('colTotalPi')}</th>
                            <th className="p-4">{t('colStatus')}</th>
                            <th className="p-4 pr-6 text-right">{t('colChangeStatus')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs">
                          {filteredOrders.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="p-10 text-center text-gray-400">
                                {t('noOrdersDisplayed')}
                              </td>
                            </tr>
                          ) : (
                            filteredOrders.map((o) => (
                              <tr key={o.id} className="hover:bg-gray-50/50 transition">
                                <td className="p-4 pl-6 font-bold text-gray-900">
                                  {o.order_number}
                                </td>
                                <td className="p-4">
                                  <div className="font-semibold text-gray-800">
                                    {o.recipient_name}
                                  </div>
                                  <div className="text-[11px] text-gray-400">
                                    {t('colUser')}: {o.user?.name || '-'}
                                  </div>
                                </td>
                                <td className="p-4">
                                  <span className="inline-flex items-center gap-1 font-semibold text-gray-700 uppercase">
                                    <Truck className="w-3.5 h-3.5 text-gray-400" />
                                    {o.courier_company || '-'}
                                  </span>
                                  <span className="block text-[10px] text-gray-400">
                                    {o.tracking_number || t('trackingNotAvailable')}
                                  </span>
                                </td>
                                <td className="p-4 font-bold text-purple-700">
                                  π {o.total_amount_pi}
                                </td>
                                <td className="p-4">
                                  <span
                                    className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${getOrderStatusBadge(
                                      o.status
                                    )}`}
                                  >
                                    {o.status}
                                  </span>
                                </td>
                                <td className="p-4 pr-6 text-right">
                                  <div className="inline-flex items-center gap-2">
                                    {updatingOrderId === o.id && (
                                      <Loader2 className="w-4 h-4 animate-spin text-purple-700" />
                                    )}
                                    <select
                                      value={o.status}
                                      disabled={updatingOrderId === o.id}
                                      onChange={(e) =>
                                        handleOrderStatusChange(o.id, e.target.value)
                                      }
                                      className="px-3 py-1.5 rounded-xl border border-gray-200 bg-white font-bold text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-purple-600"
                                    >
                                      <option value="pending">Pending</option>
                                      <option value="paid">Paid</option>
                                      <option value="processing">Processing</option>
                                      <option value="shipped">Shipped</option>
                                      <option value="completed">Completed</option>
                                      <option value="cancelled">Cancelled</option>
                                    </select>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* COLLAPSE 5: LAPORAN KEUANGAN                              */}
              {/* ========================================================= */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  expandedFeature === 'finance'
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white p-5 rounded-2xl border border-sky-200/70 shadow-sm">
                        <span className="text-xs font-bold text-gray-400 uppercase">
                          {t('totalProductRevenueCard')}
                        </span>
                        <h3 className="text-2xl font-black text-gray-900 mt-1">
                          π {Number(financeSummary.total_product).toFixed(2)}
                        </h3>
                      </div>
                      <div className="bg-white p-5 rounded-2xl border border-sky-200/70 shadow-sm">
                        <span className="text-xs font-bold text-gray-400 uppercase">
                          {t('totalShippingRevenueCard')}
                        </span>
                        <h3 className="text-2xl font-black text-amber-600 mt-1">
                          π {Number(financeSummary.total_shipping).toFixed(2)}
                        </h3>
                      </div>
                      <div className="bg-white p-5 rounded-2xl border border-sky-200/70 shadow-sm">
                        <span className="text-xs font-bold text-gray-400 uppercase">
                          {t('totalNetRevenueCard')}
                        </span>
                        <h3 className="text-2xl font-black text-emerald-600 mt-1">
                          π {Number(financeSummary.total_revenue).toFixed(2)}
                        </h3>
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl border border-sky-200/80 shadow-md overflow-hidden">
                      <div className="p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-sky-50/50 to-white">
                        <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                          <Coins className="w-5 h-5 text-purple-700" />{' '}
                          {t('storeFinanceHistoryHeading')}
                        </h2>

                        <div className="flex items-center gap-2">
                          <div className="relative w-full sm:w-64">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                              type="text"
                              placeholder={t('filterStoreNamePlaceholder')}
                              value={financeSellerSearch}
                              onChange={(e) => setFinanceSellerSearch(e.target.value)}
                              className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedFeature(null)}
                            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                            title="Tutup panel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                              <th className="p-4 pl-6">{t('colOrderNo')}</th>
                              <th className="p-4">{t('colStoreSeller')}</th>
                              <th className="p-4">{t('colProductAmount')}</th>
                              <th className="p-4 pr-6 text-right">{t('colShippingFee')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 text-xs">
                            {filteredFinance.length === 0 ? (
                              <tr>
                                <td colSpan={4} className="p-10 text-center text-gray-400">
                                  {t('noFinanceHistoryDisplayed')}
                                </td>
                              </tr>
                            ) : (
                              filteredFinance.map((item) => (
                                <tr key={item.id} className="hover:bg-gray-50/50 transition">
                                  <td className="p-4 pl-6 font-bold text-gray-900">
                                    {item.order_number}
                                  </td>
                                  <td className="p-4 font-semibold text-gray-700">
                                    {item.seller_name}
                                  </td>
                                  <td className="p-4 font-bold text-purple-700">
                                    π {Number(item.total_amount).toFixed(2)}
                                  </td>
                                  <td className="p-4 pr-6 text-right font-semibold text-amber-600">
                                    π {Number(item.shipping_fee).toFixed(2)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* COLLAPSE 6: MANAJEMEN PENCAIRAN DANA PI (A2U PAYOUTS)     */}
              {/* ========================================================= */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  expandedFeature === 'payouts'
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="bg-white p-5 rounded-2xl border border-teal-200/70 shadow-sm">
                        <span className="text-xs font-bold text-gray-400 uppercase">
                          {t('totalDisbursedNetCard')}
                        </span>
                        <h3 className="text-2xl font-black text-emerald-600 mt-1">
                          π {totalDisbursedNet.toFixed(4)}
                        </h3>
                      </div>
                      <div className="bg-white p-5 rounded-2xl border border-teal-200/70 shadow-sm">
                        <span className="text-xs font-bold text-gray-400 uppercase">
                          {t('totalPlatformFeeCard')}
                        </span>
                        <h3 className="text-2xl font-black text-purple-700 mt-1">
                          π {totalPlatformFee.toFixed(4)}
                        </h3>
                      </div>
                      <div className="bg-white p-5 rounded-2xl border border-teal-200/70 shadow-sm">
                        <span className="text-xs font-bold text-gray-400 uppercase">
                          {t('pendingActionPayoutsCard')}
                        </span>
                        <h3 className="text-2xl font-black text-amber-600 mt-1">
                          {pendingActionCount} {t('transactionsCountSuffix')}
                        </h3>
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl border border-teal-200/80 shadow-md overflow-hidden">
                      <div className="p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-teal-50/50 to-white">
                        <div>
                          <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                            <Wallet className="w-5 h-5 text-emerald-600" />{' '}
                            {t('a2uPayoutControlHeading')}
                          </h2>
                          <p className="text-xs text-gray-500">{t('a2uPayoutControlSubtitle')}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative w-full sm:w-56">
                            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                              type="text"
                              placeholder={t('searchA2uPayoutPlaceholder')}
                              value={payoutSearch}
                              onChange={(e) => setPayoutSearch(e.target.value)}
                              className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-600"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={handleCleanupStuckPayouts}
                            disabled={cleaningStuck}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition cursor-pointer disabled:opacity-50"
                          >
                            {cleaningStuck ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Wrench className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {cleaningStuck
                                ? t('resolvingStuckPaymentsBtn')
                                : t('resolveStuckPaymentsBtn')}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setExpandedFeature(null)}
                            className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                            title="Tutup panel"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                              <th className="p-4 pl-6">{t('colOrderRef')}</th>
                              <th className="p-4">{t('colRecipientAccount')}</th>
                              <th className="p-4">{t('colNetwork')}</th>
                              <th className="p-4">{t('colGrossFeePi')}</th>
                              <th className="p-4">{t('colNetAmountPi')}</th>
                              <th className="p-4">{t('colStatus')}</th>
                              <th className="p-4">{t('colBlockchainTxid')}</th>
                              <th className="p-4 pr-6 text-right">{t('colAction')}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 text-xs">
                            {filteredPayouts.length === 0 ? (
                              <tr>
                                <td colSpan={8} className="p-10 text-center text-gray-400">
                                  {t('noA2uPayoutsDisplayed')}
                                </td>
                              </tr>
                            ) : (
                              filteredPayouts.map((item) => (
                                <tr key={item.id} className="hover:bg-gray-50/50 transition">
                                  <td className="p-4 pl-6">
                                    <span className="font-bold text-gray-900 block">
                                      #{item.order_reference}
                                    </span>
                                    <span className="text-[10px] text-gray-400">
                                      {new Date(item.created_at).toLocaleString(
                                        DATE_LOCALES[language] || 'en-US'
                                      )}
                                    </span>
                                  </td>

                                  <td className="p-4">
                                    <div className="font-semibold text-gray-800">
                                      {item.seller?.name ||
                                        `${t('roleSeller')} #${item.seller_id}`}
                                    </div>
                                    {item.seller?.username && (
                                      <div className="text-[10px] text-gray-400">
                                        @{item.seller.username}
                                      </div>
                                    )}
                                  </td>

                                  <td className="p-4">
                                    <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-purple-50 text-purple-700">
                                      {item.network}
                                    </span>
                                  </td>

                                  <td className="p-4 text-gray-600">
                                    <div>
                                      {t('grossLabel')}: π {parseFloat(item.gross_amount).toFixed(4)}
                                    </div>
                                    <div className="text-[10px] text-gray-400">
                                      {t('feeLabel')}: -π {parseFloat(item.fee_amount).toFixed(4)}
                                    </div>
                                  </td>

                                  <td className="p-4 font-extrabold text-emerald-600">
                                    π {parseFloat(item.net_amount).toFixed(4)}
                                  </td>

                                  <td className="p-4">
                                    <span
                                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${getPayoutStatusBadge(
                                        item.status
                                      )}`}
                                    >
                                      {item.status}
                                    </span>
                                    {item.error_message && (
                                      <p
                                        className="text-[10px] text-red-600 mt-1 max-w-[160px] truncate"
                                        title={item.error_message}
                                      >
                                        {item.error_message}
                                      </p>
                                    )}
                                  </td>

                                  <td className="p-4 font-mono text-[11px]">
                                    {item.txid ? (
                                      <a
                                        href={`https://blockexplorer.minepi.com/${
                                          item.network === 'testnet' ? 'testnet/' : ''
                                        }tx/${item.txid}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 text-blue-600 hover:underline font-semibold"
                                      >
                                        <span>
                                          {item.txid.slice(0, 8)}...{item.txid.slice(-5)}
                                        </span>
                                        <ExternalLink className="w-3 h-3" />
                                      </a>
                                    ) : (
                                      <span className="text-gray-400">-</span>
                                    )}
                                  </td>

                                  <td className="p-4 pr-6 text-right">
                                    {item.status !== 'completed' && (
                                      <button
                                        type="button"
                                        disabled={retryingPayoutId === item.id}
                                        onClick={() => handleRetryDisburse(item)}
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                                      >
                                        {retryingPayoutId === item.id ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <RotateCcw className="w-3.5 h-3.5" />
                                        )}
                                        <span>
                                          {retryingPayoutId === item.id
                                            ? t('retryingPayoutBtn')
                                            : t('retryPayoutBtn')}
                                        </span>
                                      </button>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* COLLAPSE 7: FEE SETTINGS                                  */}
              {/* ========================================================= */}
              <div
                className={`grid transition-all duration-300 ease-in-out ${
                  expandedFeature === 'fees'
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="bg-white rounded-3xl border border-indigo-200/80 shadow-md p-6">
                    <div className="flex items-start justify-between gap-2 pb-4 border-b border-gray-100">
                      <div>
                        <h2 className="font-bold text-gray-900 text-lg flex items-center gap-2">
                          <Percent className="w-5 h-5 text-indigo-600" /> Marketplace Fee Settings
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Configure dynamic service fees deducted during seller Pi withdrawals and buyer order cancellations.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedFeature(null)}
                        className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                        title="Tutup panel"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {feeSettings.length === 0 ? (
                      <div className="p-10 text-center text-gray-400 text-xs">
                        No fee settings found in database. Make sure the <code>fee_settings</code> migration and seeder have been executed.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-5">
                        {feeSettings.map((setting) => {
                          const draft = feeDrafts[setting.key];
                          if (!draft) return null;
                          const isSaving = savingFeeKey === setting.key;

                          return (
                            <div
                              key={setting.key}
                              className="p-5 rounded-2xl border border-gray-200 bg-gray-50/50 space-y-4 text-xs"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <span className="inline-block px-2.5 py-0.5 rounded-md font-mono text-[10px] font-bold bg-indigo-100 text-indigo-800 mb-1">
                                    {setting.key}
                                  </span>
                                  <h3 className="font-extrabold text-gray-900 text-base">
                                    {draft.name || setting.name}
                                  </h3>
                                </div>

                                <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                                  <input
                                    type="checkbox"
                                    checked={draft.is_active}
                                    onChange={(e) =>
                                      handleUpdateFeeDraft(
                                        setting.key,
                                        'is_active',
                                        e.target.checked
                                      )
                                    }
                                    className="sr-only peer"
                                  />
                                  <div className="relative w-10 h-5 bg-gray-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
                                  <span className="text-[11px] font-bold text-gray-700">
                                    {draft.is_active ? 'Active' : 'Disabled'}
                                  </span>
                                </label>
                              </div>

                              <div>
                                <label className="block font-bold text-gray-700 mb-1">
                                  Setting Label
                                </label>
                                <input
                                  type="text"
                                  value={draft.name}
                                  onChange={(e) =>
                                    handleUpdateFeeDraft(setting.key, 'name', e.target.value)
                                  }
                                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-gray-700 mb-1">
                                  Description
                                </label>
                                <input
                                  type="text"
                                  value={draft.description}
                                  onChange={(e) =>
                                    handleUpdateFeeDraft(
                                      setting.key,
                                      'description',
                                      e.target.value
                                    )
                                  }
                                  placeholder="Optional fee description..."
                                  className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                />
                              </div>

                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="block font-bold text-gray-700 mb-1">
                                    Fee Type
                                  </label>
                                  <select
                                    value={draft.fee_type}
                                    onChange={(e) =>
                                      handleUpdateFeeDraft(
                                        setting.key,
                                        'fee_type',
                                        e.target.value as 'percent' | 'fixed'
                                      )
                                    }
                                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl font-bold text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                  >
                                    <option value="percent">Percentage (%)</option>
                                    <option value="fixed">Fixed Amount (π Pi)</option>
                                  </select>
                                </div>

                                <div>
                                  <label className="block font-bold text-gray-700 mb-1">
                                    {draft.fee_type === 'percent'
                                      ? 'Fee Rate (%)'
                                      : 'Fixed Fee (π Pi)'}
                                  </label>
                                  <input
                                    type="number"
                                    step="0.0000001"
                                    min="0"
                                    max={draft.fee_type === 'percent' ? 100 : undefined}
                                    value={draft.fee_value}
                                    onChange={(e) =>
                                      handleUpdateFeeDraft(setting.key, 'fee_value', e.target.value)
                                    }
                                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl font-bold text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                  />
                                </div>
                              </div>

                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <label className="block font-bold text-gray-700 mb-1">
                                    Minimum Fee (π Pi)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.0000001"
                                    min="0"
                                    value={draft.min_fee_pi}
                                    onChange={(e) =>
                                      handleUpdateFeeDraft(
                                        setting.key,
                                        'min_fee_pi',
                                        e.target.value
                                      )
                                    }
                                    placeholder="0"
                                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                  />
                                </div>

                                <div>
                                  <label className="block font-bold text-gray-700 mb-1">
                                    Maximum Fee Cap (π Pi)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.0000001"
                                    min="0"
                                    value={draft.max_fee_pi}
                                    onChange={(e) =>
                                      handleUpdateFeeDraft(
                                        setting.key,
                                        'max_fee_pi',
                                        e.target.value
                                      )
                                    }
                                    placeholder="No limit"
                                    className="w-full px-3.5 py-2 bg-white border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-600"
                                  />
                                </div>
                              </div>

                              <div className="pt-2 flex justify-end">
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleSaveFeeSetting(setting.key)}
                                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold transition cursor-pointer"
                                >
                                  {isSaving ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Save className="w-4 h-4" />
                                  )}
                                  <span>{isSaving ? 'Saving...' : 'Save Fee Setting'}</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
```[cite: 4]
