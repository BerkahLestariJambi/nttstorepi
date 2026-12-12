'use client';
import Link from 'next/link';
import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Package,
  Plus,
  ShoppingBag,
  Coins,
  TrendingUp,
  Edit,
  Trash2,
  Search,
  Loader2,
  Image as ImageIcon,
  CheckCircle2,
  X,
  Zap,
  Tag,
  Clock,
  Layers,
  Upload,
  Radio,
  Wallet,
  ExternalLink,
  RefreshCw,
  ArrowUpRight,
  History,
  Info,
  Sparkles,
  Filter,
  ArrowDownLeft,
  ShieldCheck,
  Store,
  ChevronDown,
  ChevronUp,
  LayoutGrid,
} from 'lucide-react';
import { productService } from '@/services/productService';
import Swal from 'sweetalert2';

interface SellerProduct {
  id: number;
  name: string;
  slug: string;
  description: string;
  price_pi: string | number;
  discount_price_pi?: string | number | null;
  is_flash_sale?: boolean;
  flash_sale_ends_at?: string | null;
  flash_sale_quota?: number | null;
  stock: number;
  sisa_stock?: number;
  sold?: number;
  image_url: string;
  images?: string[];
  category_id?: number;
  category?: { id?: number; name: string };
}

interface PiA2uPayout {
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
}

interface FeeSettingItem {
  id: number;
  key: string;
  name: string;
  description?: string | null;
  fee_type: 'percent' | 'fixed';
  fee_value: number;
  min_fee_pi: number;
  max_fee_pi: number | null;
  is_active: boolean;
}

interface BalanceHistoryItem {
  id: number;
  user_id: number;
  amount: string | number;
  type: string;
  reference_id?: number | null;
  description: string;
  created_at: string;
}

interface NewImageItem {
  file: File;
  preview: string;
}

type FeatureSectionKey = 'products' | 'withdraw' | 'ledger' | 'payouts';

// Helper format datetime from API to datetime-local input format (YYYY-MM-DDTHH:mm)
const toDateTimeLocal = (dateStr?: string | null): string => {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
};

// Automatic browser image compression (max 1280px, JPEG 82%) to stay within server upload limits
async function compressImageFile(file: File, maxDimension = 1280, quality = 0.82): Promise<File> {
  if (!file.type.startsWith('image/') || file.size <= 350 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width > height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const cleanName = file.name.replace(/\.[^.]+$/, '') + '.jpg';
          resolve(new File([blob], cleanName, { type: 'image/jpeg', lastModified: Date.now() }));
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

export default function SellerDashboard() {
  // Default null: semua panel fitur tertutup rapi (collapse) sampai user mengklik tombol/card fiturnya
  const [expandedFeature, setExpandedFeature] = useState<FeatureSectionKey | null>(null);

  const [products, setProducts] = useState<SellerProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [productFilter, setProductFilter] = useState<'all' | 'flash' | 'low' | 'out'>('all');

  // Seller Balance & Withdraw States
  const [storeName, setStoreName] = useState<string>('');
  const [piBalance, setPiBalance] = useState<number>(0);
  const [feeSetting, setFeeSetting] = useState<FeeSettingItem | null>(null);
  const [balanceHistories, setBalanceHistories] = useState<BalanceHistoryItem[]>([]);
  const [loadingBalance, setLoadingBalance] = useState<boolean>(true);
  const [withdrawAmount, setWithdrawAmount] = useState<string>('');
  const [withdrawing, setWithdrawing] = useState<boolean>(false);

  // Pi A2U Payout History States
  const [payouts, setPayouts] = useState<PiA2uPayout[]>([]);
  const [loadingPayouts, setLoadingPayouts] = useState<boolean>(false);

  // Product Modal States (Add & Edit)
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<SellerProduct | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [compressing, setCompressing] = useState<boolean>(false);

  // Multi-Image Gallery States (retained existing images + newly selected images)
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<NewImageItem[]>([]);

  const collapsePanelRef = useRef<HTMLDivElement | null>(null);
  const withdrawInputRef = useRef<HTMLInputElement | null>(null);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price_pi: '',
    discount_price_pi: '',
    is_flash_sale: false,
    flash_sale_ends_at: '',
    flash_sale_quota: '',
    stock: '',
    category_id: '1',
  });

  const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL || 'https://nttstorepi.mejatika.com/api';
  const DOMAIN_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

  // Retrieve Sanctum token from localStorage
  const getAuthToken = (): string | null => {
    if (typeof window === 'undefined') return null;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const val = window.localStorage.getItem(key);
      if (!val || val === 'null' || val === 'undefined') continue;
      const clean = val.trim();
      if (/^\d+\|[A-Za-z0-9]{20,}$/.test(clean) || clean.startsWith('eyJ')) {
        return clean.replace(/^Bearer\s+/i, '');
      }
      if (clean.startsWith('{')) {
        try {
          const parsed = JSON.parse(clean);
          const token = parsed?.token || parsed?.access_token || parsed?.data?.token;
          if (typeof token === 'string' && token.length > 15) {
            return token.replace(/^Bearer\s+/i, '');
          }
        } catch {
          // ignore
        }
      }
    }
    return null;
  };

  const resolveProductImageUrl = (url?: string | null): string => {
    if (!url || typeof url !== 'string' || url.trim() === '') return '';
    const clean = url.trim().replace(/\\/g, '/');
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

  const formatPiPrice = (rawVal?: string | number | null): string => {
    if (rawVal === null || rawVal === undefined || rawVal === '') return '0';
    const str = String(rawVal).trim();
    const parts = str.split('.');
    const intPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return parts.length > 1 ? `${intPart}.${parts[1]}` : intPart;
  };

  const formatCleanPi = (val: number): string => {
    if (!Number.isFinite(val) || val <= 0) return '0';
    return val.toFixed(7).replace(/\.?0+$/, '') || '0';
  };

  const loadSellerProducts = async () => {
    try {
      setLoading(true);
      const res: any = await productService.getSellerProducts();
      const productList = res?.data?.data || res?.data || res || [];
      setProducts(Array.isArray(productList) ? productList : []);
    } catch (err) {
      console.error('Failed to load seller products:', err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  const loadSellerBalance = useCallback(async () => {
    setLoadingBalance(true);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${API_BASE_URL}/seller/balance`, {
        method: 'GET',
        headers,
        credentials: 'include',
      });

      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setStoreName(json.data.store_name || '');
        setPiBalance(Number(json.data.pi_balance || 0));
        setFeeSetting(json.data.fee_setting || null);
        setBalanceHistories(Array.isArray(json.data.histories) ? json.data.histories : []);
        if (Array.isArray(json.data.withdraws)) {
          setPayouts(json.data.withdraws);
        }
      }
    } catch (err) {
      console.error('Failed to load seller balance summary:', err);
    } finally {
      setLoadingBalance(false);
    }
  }, [API_BASE_URL]);

  const loadPayoutHistory = useCallback(async () => {
    setLoadingPayouts(true);
    try {
      const token = getAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${API_BASE_URL}/pi/a2u/history`, {
        method: 'GET',
        headers,
        credentials: 'include',
      });

      const json = await res.json();
      if (res.ok) {
        const list = json?.data?.data || json?.data || [];
        setPayouts(Array.isArray(list) ? list : []);
      }
    } catch (err) {
      console.error('Failed to load Pi A2U payout history:', err);
    } finally {
      setLoadingPayouts(false);
    }
  }, [API_BASE_URL]);

  useEffect(() => {
    loadSellerProducts();
    loadSellerBalance();
    loadPayoutHistory();
  }, [loadSellerBalance, loadPayoutHistory]);

  // Toggle collapse feature panel saat tombol/card fitur diklik
  const toggleFeatureSection = (section: FeatureSectionKey, forceOpen = false) => {
    setExpandedFeature((prev) => {
      const next = !forceOpen && prev === section ? null : section;
      if (next) {
        if (next === 'withdraw' || next === 'ledger') {
          loadSellerBalance();
        } else if (next === 'payouts') {
          loadPayoutHistory();
        }
        setTimeout(() => {
          collapsePanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          if (next === 'withdraw') {
            withdrawInputRef.current?.focus();
          }
        }, 180);
      }
      return next;
    });
  };

  // Calculate live withdrawal breakdown preview based on fee_settings
  const calculateWithdrawPreview = (grossInput: number) => {
    if (!Number.isFinite(grossInput) || grossInput <= 0) {
      return { gross: 0, fee: 0, net: 0 };
    }

    if (!feeSetting) {
      const fallbackFee = Number((grossInput * 0.05).toFixed(7));
      return {
        gross: Number(grossInput.toFixed(7)),
        fee: fallbackFee,
        net: Math.max(0, Number((grossInput - fallbackFee).toFixed(7))),
      };
    }

    if (!feeSetting.is_active || Number(feeSetting.fee_value) <= 0) {
      return {
        gross: Number(grossInput.toFixed(7)),
        fee: 0,
        net: Number(grossInput.toFixed(7)),
      };
    }

    let rawFee =
      feeSetting.fee_type === 'fixed'
        ? Number(feeSetting.fee_value)
        : grossInput * (Number(feeSetting.fee_value) / 100);

    if (Number(feeSetting.min_fee_pi) > 0 && rawFee < Number(feeSetting.min_fee_pi)) {
      rawFee = Number(feeSetting.min_fee_pi);
    }

    if (
      feeSetting.max_fee_pi !== null &&
      Number(feeSetting.max_fee_pi) > 0 &&
      rawFee > Number(feeSetting.max_fee_pi)
    ) {
      rawFee = Number(feeSetting.max_fee_pi);
    }

    const fee = Number(Math.min(grossInput, Math.max(0, rawFee)).toFixed(7));
    const net = Number(Math.max(0, grossInput - fee).toFixed(7));

    return {
      gross: Number(grossInput.toFixed(7)),
      fee,
      net,
    };
  };

  const parsedWithdrawInput = parseFloat(withdrawAmount) || 0;
  const withdrawPreview = calculateWithdrawPreview(parsedWithdrawInput);

  // Quick percentage helper
  const handleQuickWithdrawPercent = (ratio: number) => {
    if (piBalance <= 0) return;
    const raw = ratio === 1 ? piBalance : Number((piBalance * ratio).toFixed(4));
    setWithdrawAmount(formatCleanPi(raw));
  };

  // Execute Seller Withdrawal (Requests wallet_address scope in Pi Browser first)
  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!Number.isFinite(parsedWithdrawInput) || parsedWithdrawInput < 0.01) {
      Swal.fire('Invalid Amount', 'Minimum withdrawal amount is π 0.01.', 'warning');
      return;
    }

    if (parsedWithdrawInput > piBalance) {
      Swal.fire(
        'Insufficient Balance',
        `Your available store balance is π ${formatCleanPi(piBalance)}.`,
        'warning'
      );
      return;
    }

    if (withdrawPreview.net <= 0) {
      Swal.fire(
        'Net Amount Too Low',
        'Net payout after service fee deduction must be greater than 0 Pi.',
        'warning'
      );
      return;
    }

    const confirmResult = await Swal.fire({
      title: 'Confirm Pi Withdrawal',
      html: `
        <div style="text-align:left;font-size:13px;line-height:1.7;">
          <div><strong>Withdrawal Amount:</strong> π ${formatCleanPi(withdrawPreview.gross)}</div>
          <div><strong>Service Fee Deduction:</strong> -π ${formatCleanPi(withdrawPreview.fee)}</div>
          <div style="margin-top:6px;padding-top:6px;border-top:1px solid #e5e7eb;color:#059669;font-size:15px;">
            <strong>Net Received in Pi Wallet:</strong> π ${formatCleanPi(withdrawPreview.net)}
          </div>
        </div>
      `,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#059669',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, Withdraw Now',
      cancelButtonText: 'Cancel',
    });

    if (!confirmResult.isConfirmed) return;

    setWithdrawing(true);
    try {
      // Ensure 'wallet_address' scope is authorized in Pi Browser before server executes A2U payout
      if (typeof window !== 'undefined' && (window as any).Pi) {
        try {
          await (window as any).Pi.authenticate(
            ['username', 'payments', 'wallet_address'],
            () => {}
          );
        } catch {
          throw new Error(
            'Wallet address permission (wallet_address scope) in Pi Browser is required to receive your Pi withdrawal.'
          );
        }
      }

      const token = getAuthToken();
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${API_BASE_URL}/seller/withdraw`, {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify({ amount: parsedWithdrawInput }),
      });

      const json = await res.json();
      if (!res.ok || json.success === false) {
        throw new Error(json.message || 'Failed to process withdrawal.');
      }

      await Swal.fire({
        title: 'Withdrawal Successful!',
        text:
          json.message ||
          `π ${formatCleanPi(withdrawPreview.net)} has been sent to your Pi wallet.`,
        icon: 'success',
        confirmButtonColor: '#059669',
      });

      setWithdrawAmount('');
      await Promise.all([loadSellerBalance(), loadPayoutHistory()]);
    } catch (err: any) {
      Swal.fire(
        'Withdrawal Failed',
        err?.message || 'An error occurred while processing your withdrawal.',
        'error'
      );
    } finally {
      setWithdrawing(false);
    }
  };

  const cleanupNewPreviews = (items: NewImageItem[]) => {
    items.forEach((item) => URL.revokeObjectURL(item.preview));
  };

  // Open Modal in Add Mode
  const openAddModal = () => {
    cleanupNewPreviews(newImages);
    setEditingProduct(null);
    setExistingImages([]);
    setNewImages([]);
    setFormData({
      name: '',
      description: '',
      price_pi: '',
      discount_price_pi: '',
      is_flash_sale: false,
      flash_sale_ends_at: '',
      flash_sale_quota: '',
      stock: '',
      category_id: '1',
    });
    setIsModalOpen(true);
  };

  // Open Modal in Edit Mode
  const openEditModal = (product: SellerProduct) => {
    cleanupNewPreviews(newImages);
    setEditingProduct(product);

    const gallery =
      Array.isArray(product.images) && product.images.length > 0
        ? product.images.map(resolveProductImageUrl).filter(Boolean)
        : product.image_url
        ? [resolveProductImageUrl(product.image_url)].filter(Boolean)
        : [];

    setExistingImages(gallery);
    setNewImages([]);
    setFormData({
      name: product.name || '',
      description: product.description || '',
      price_pi: String(product.price_pi || ''),
      discount_price_pi:
        product.discount_price_pi && Number(product.discount_price_pi) > 0
          ? String(product.discount_price_pi)
          : '',
      is_flash_sale: Boolean(product.is_flash_sale),
      flash_sale_ends_at: toDateTimeLocal(product.flash_sale_ends_at),
      flash_sale_quota:
        product.flash_sale_quota !== null && product.flash_sale_quota !== undefined
          ? String(product.flash_sale_quota)
          : '',
      stock: String(product.stock ?? 0),
      category_id: String(product.category_id || product.category?.id || '1'),
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    cleanupNewPreviews(newImages);
    setNewImages([]);
    setIsModalOpen(false);
  };

  const handleToggleFlashSale = (checked: boolean) => {
    setFormData((prev) => ({
      ...prev,
      is_flash_sale: checked,
      flash_sale_ends_at: checked ? prev.flash_sale_ends_at : '',
      flash_sale_quota: checked ? prev.flash_sale_quota : '',
    }));
  };

  // Select & Compress Multi-Images (Max 8 images total)
  const handleSelectMultiImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;

    const totalCurrent = existingImages.length + newImages.length;
    if (totalCurrent + selected.length > 8) {
      Swal.fire('Maximum 8 Photos', 'You can upload up to 8 product images in total.', 'warning');
      e.target.value = '';
      return;
    }

    setCompressing(true);
    try {
      const added: NewImageItem[] = [];
      for (const rawFile of selected) {
        if (rawFile.size > 15 * 1024 * 1024) {
          Swal.fire(
            'File Too Large',
            `File "${rawFile.name}" exceeds the 15MB size limit.`,
            'warning'
          );
          continue;
        }
        const optimizedFile = await compressImageFile(rawFile);
        added.push({
          file: optimizedFile,
          preview: URL.createObjectURL(optimizedFile),
        });
      }

      if (added.length > 0) {
        setNewImages((prev) => [...prev, ...added]);
      }
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleRemoveExistingImage = (index: number) => {
    setExistingImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSetPrimaryExistingImage = (index: number) => {
    if (index === 0) return;
    setExistingImages((prev) => {
      const copy = [...prev];
      const [picked] = copy.splice(index, 1);
      copy.unshift(picked);
      return copy;
    });
  };

  const handleRemoveNewImage = (index: number) => {
    setNewImages((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.preview);
      return prev.filter((_, idx) => idx !== index);
    });
  };

  const handleSetPrimaryNewImage = (index: number) => {
    if (index === 0 && existingImages.length === 0) return;
    setNewImages((prev) => {
      const copy = [...prev];
      const [picked] = copy.splice(index, 1);
      copy.unshift(picked);
      return copy;
    });
  };

  // Delete Product Handler
  const handleDeleteProduct = async (id: number) => {
    const result = await Swal.fire({
      title: 'Delete Product?',
      text: 'Deleted products cannot be recovered!',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#6b7280',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
    });

    if (result.isConfirmed) {
      try {
        await productService.deleteProduct(id);
        setProducts((prev) => prev.filter((p) => p.id !== id));
        Swal.fire('Deleted!', 'Product has been deleted.', 'success');
      } catch (err: any) {
        Swal.fire('Failed', err.message || 'Failed to delete product.', 'error');
      }
    }
  };

  // Discount preview calculation in modal
  const normalPrice = parseFloat(formData.price_pi) || 0;
  const discountPrice = parseFloat(formData.discount_price_pi) || 0;
  const hasValidDiscount = discountPrice > 0 && discountPrice < normalPrice;
  const discountPercentage = hasValidDiscount
    ? Math.round(((normalPrice - discountPrice) / normalPrice) * 100)
    : 0;

  // Submit Handler (Create New OR Update Product)
  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.discount_price_pi && discountPrice >= normalPrice) {
      Swal.fire(
        'Validation Failed',
        'Discount price must be lower than the regular price.',
        'warning'
      );
      return;
    }

    if (formData.is_flash_sale && (!formData.discount_price_pi || discountPrice <= 0)) {
      Swal.fire(
        'Validation Failed',
        'Please enter a Flash Sale price before enabling Flash Sale.',
        'warning'
      );
      return;
    }

    if (
      formData.is_flash_sale &&
      formData.flash_sale_quota &&
      parseInt(formData.flash_sale_quota, 10) > parseInt(formData.stock || '0', 10)
    ) {
      Swal.fire(
        'Validation Failed',
        'Flash Sale quota cannot exceed total product stock.',
        'warning'
      );
      return;
    }

    setSubmitting(true);

    try {
      const data = new FormData();
      data.append('name', formData.name);
      data.append('description', formData.description);
      data.append('price_pi', formData.price_pi);
      data.append('stock', formData.stock);
      data.append('category_id', formData.category_id);

      data.append(
        'discount_price_pi',
        formData.discount_price_pi && discountPrice > 0 ? formData.discount_price_pi : ''
      );
      data.append('is_flash_sale', formData.is_flash_sale ? '1' : '0');
      data.append(
        'flash_sale_ends_at',
        formData.is_flash_sale && formData.flash_sale_ends_at ? formData.flash_sale_ends_at : ''
      );
      data.append(
        'flash_sale_quota',
        formData.is_flash_sale && formData.flash_sale_quota ? formData.flash_sale_quota : ''
      );

      if (editingProduct) {
        existingImages.forEach((url) => {
          data.append('existing_images[]', url);
        });
      }

      if (newImages.length > 0) {
        if (!editingProduct || existingImages.length === 0) {
          data.append('image', newImages[0].file, newImages[0].file.name);
        }
        newImages.forEach((item) => {
          data.append('images[]', item.file, item.file.name);
        });
      }

      if (editingProduct) {
        data.append('_method', 'PUT');
        await productService.updateProduct(editingProduct.id, data);
        Swal.fire('Success!', 'Product details have been updated.', 'success');
      } else {
        await productService.createProduct(data);
        Swal.fire('Success!', 'New product has been added.', 'success');
      }

      cleanupNewPreviews(newImages);
      setNewImages([]);
      setIsModalOpen(false);
      setEditingProduct(null);
      await loadSellerProducts();
      setExpandedFeature('products');
    } catch (err: any) {
      console.error('Error saving product:', err);
      const rawMsg = err?.response?.data?.message || err?.message || '';
      const friendlyMsg = rawMsg.toLowerCase().includes('failed to fetch')
        ? 'Connection to the server was interrupted while uploading images (Failed to fetch). Try uploading 1-2 photos first and check your internet connection.'
        : rawMsg || 'An error occurred while saving the product.';
      Swal.fire('Failed', friendlyMsg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Calculate actual remaining stock per product
  const getRemainingStock = (p: SellerProduct) =>
    p.sisa_stock !== undefined && p.sisa_stock !== null
      ? Number(p.sisa_stock)
      : Math.max(0, (Number(p.stock) || 0) - (Number(p.sold) || 0));

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;

    const sisa = getRemainingStock(p);
    if (productFilter === 'flash') return Boolean(p.is_flash_sale);
    if (productFilter === 'low') return sisa > 0 && sisa <= 5;
    if (productFilter === 'out') return sisa === 0;
    return true;
  });

  const flashSaleCount = products.filter((p) => Boolean(p.is_flash_sale)).length;
  const lowStockCount = products.filter((p) => {
    const sisa = getRemainingStock(p);
    return sisa > 0 && sisa <= 5;
  }).length;
  const outOfStockCount = products.filter((p) => getRemainingStock(p) === 0).length;

  const totalStock = products.reduce((sum, p) => sum + getRemainingStock(p), 0);
  const totalValuePi = products.reduce((sum, p) => {
    const activePrice =
      p.discount_price_pi && Number(p.discount_price_pi) > 0
        ? parseFloat(String(p.discount_price_pi))
        : parseFloat(String(p.price_pi)) || 0;
    return sum + activePrice * getRemainingStock(p);
  }, 0);

  const totalGalleryCount = existingImages.length + newImages.length;

  const getPayoutStatusBadge = (status: PiA2uPayout['status']) => {
    const styles: Record<string, string> = {
      completed: 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
      submitted: 'bg-blue-500/10 text-blue-700 border-blue-500/20',
      created: 'bg-amber-500/10 text-amber-700 border-amber-500/20',
      pending: 'bg-gray-100 text-gray-700 border-gray-200',
      failed: 'bg-red-500/10 text-red-700 border-red-500/20',
      cancelled: 'bg-rose-500/10 text-rose-700 border-rose-500/20',
    };
    return (
      <span
        className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[10px] font-extrabold uppercase rounded-full border ${
          styles[status] || styles.pending
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-current" />
        {status}
      </span>
    );
  };

  const feeRateLabel = feeSetting
    ? feeSetting.is_active && Number(feeSetting.fee_value) > 0
      ? feeSetting.fee_type === 'fixed'
        ? `π ${formatCleanPi(Number(feeSetting.fee_value))} flat fee`
        : `${Number(feeSetting.fee_value)}% service fee`
      : '0% (No fee)'
    : '5% service fee';

  // Konfigurasi 4 Tombol/Card Menu Fitur (Collapsed by default)
  const featureLaunchers: {
    key: FeatureSectionKey;
    title: string;
    subtitle: string;
    badge: string;
    icon: React.ReactNode;
    accentBg: string;
    accentText: string;
    activeRing: string;
  }[] = [
    {
      key: 'products',
      title: 'Product Catalog & Promo',
      subtitle: 'Kelola produk, stok & Flash Sale',
      badge: `${products.length} Items`,
      icon: <ShoppingBag className="w-5 h-5" />,
      accentBg: 'bg-amber-500/10',
      accentText: 'text-amber-600',
      activeRing: 'border-amber-500 ring-4 ring-amber-500/15 bg-amber-50/30',
    },
    {
      key: 'withdraw',
      title: 'Withdraw Pi Earnings',
      subtitle: 'Tarik saldo toko ke dompet Pi',
      badge: `π ${loadingBalance ? '...' : formatCleanPi(piBalance)}`,
      icon: <Wallet className="w-5 h-5" />,
      accentBg: 'bg-emerald-500/10',
      accentText: 'text-emerald-600',
      activeRing: 'border-emerald-600 ring-4 ring-emerald-500/15 bg-emerald-50/30',
    },
    {
      key: 'ledger',
      title: 'Store Balance Ledger',
      subtitle: 'Riwayat mutasi masuk & keluar saldo',
      badge: `${balanceHistories.length} Logs`,
      icon: <History className="w-5 h-5" />,
      accentBg: 'bg-sky-500/10',
      accentText: 'text-sky-600',
      activeRing: 'border-sky-600 ring-4 ring-sky-500/15 bg-sky-50/30',
    },
    {
      key: 'payouts',
      title: 'Pi A2U On-Chain History',
      subtitle: 'Bukti transaksi blockchain App-to-User',
      badge: `${payouts.length} TX`,
      icon: <ShieldCheck className="w-5 h-5" />,
      accentBg: 'bg-purple-500/10',
      accentText: 'text-purple-700',
      activeRing: 'border-purple-600 ring-4 ring-purple-500/15 bg-purple-50/30',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-gray-900 pb-16">
      {/* Top Hero Header */}
      <div className="relative overflow-hidden bg-gradient-to-br from-[#23113A] via-[#341957] to-[#1D1230] text-white">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-amber-400/15 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-[11px] font-bold text-amber-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>NTTStorePi Merchant Studio</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight flex items-center gap-2.5">
                <Store className="w-7 h-7 text-amber-400 shrink-0" />
                <span>{storeName || 'Seller Dashboard'}</span>
              </h1>
              <p className="text-xs sm:text-sm text-purple-200/85 max-w-2xl">
                Pilih salah satu kartu menu di bawah untuk membuka fitur katalog produk, penarikan saldo Pi, buku kas toko, atau riwayat transaksi A2U.
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center justify-center gap-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-gray-950 font-black px-5 py-3 rounded-2xl shadow-lg shadow-amber-500/20 transition transform hover:-translate-y-0.5 active:scale-95 text-xs sm:text-sm cursor-pointer"
              >
                <Plus className="w-4 h-4 stroke-[2.75]" />
                <span>Add Product</span>
              </button>

              <Link
                href="/seller/live"
                className="inline-flex items-center justify-center gap-2 bg-rose-600 hover:bg-rose-500 text-white font-extrabold px-4 py-3 rounded-2xl shadow-lg shadow-rose-600/25 transition transform hover:-translate-y-0.5 text-xs sm:text-sm"
              >
                <Radio className="w-4 h-4 animate-pulse" />
                <span>Go Live</span>
              </Link>
            </div>
          </div>

          {/* 4 Summary KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-7">
            <div
              onClick={() => toggleFeatureSection('products')}
              className="p-4 sm:p-5 rounded-2xl bg-white/10 hover:bg-white/15 backdrop-blur-md border border-white/15 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-purple-200">
                  Total Products
                </span>
                <div className="w-8 h-8 rounded-xl bg-purple-400/20 text-purple-200 flex items-center justify-center">
                  <Package className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-black text-white">{products.length}</div>
              <div className="text-[11px] text-purple-200/75 mt-1">
                {flashSaleCount} active flash sale
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                  Inventory Value
                </span>
                <div className="w-8 h-8 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
                  <Coins className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-black text-amber-300">
                π {totalValuePi.toFixed(2)}
              </div>
              <div className="text-[11px] text-purple-200/75 mt-1">
                Active catalog valuation
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
                  Remaining Stock
                </span>
                <div className="w-8 h-8 rounded-xl bg-sky-400/20 text-sky-300 flex items-center justify-center">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-black text-white">{totalStock} Units</div>
              <div className="text-[11px] text-purple-200/75 mt-1">
                {lowStockCount} low stock items
              </div>
            </div>

            <div
              onClick={() => toggleFeatureSection('withdraw')}
              className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-teal-500/20 hover:from-emerald-500/35 hover:to-teal-500/30 backdrop-blur-md border border-emerald-400/35 transition cursor-pointer"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  Store Balance
                </span>
                <div className="w-8 h-8 rounded-xl bg-emerald-400/25 text-emerald-200 flex items-center justify-center">
                  <Wallet className="w-4 h-4" />
                </div>
              </div>
              <div className="text-xl sm:text-2xl font-black text-emerald-300">
                {loadingBalance ? '...' : `π ${formatCleanPi(piBalance)}`}
              </div>
              <div className="text-[11px] text-emerald-100/80 mt-1">
                Klik untuk tarik dana Pi
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FEATURE LAUNCHER CARDS (Hanya tampil tombol/card menu dulu, klik untuk expand/collapse) */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 space-y-6 relative z-20">
        <div className="bg-white rounded-3xl border border-gray-200/80 shadow-sm p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-purple-700" />
              <span className="text-xs font-black uppercase tracking-wider text-gray-500">
                Menu Fitur Toko (Klik untuk membuka / menutup panel)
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
            {featureLaunchers.map((item) => {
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

        {/* COLLAPSIBLE FEATURE PANEL CONTAINER (Muncul hanya ketika salah satu card diklik) */}
        <div ref={collapsePanelRef}>
          {/* COLLAPSE 1: PRODUCT CATALOG & PROMO */}
          <div
            className={`grid transition-all duration-300 ease-in-out ${
              expandedFeature === 'products'
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="bg-white rounded-3xl border border-amber-200/80 shadow-md overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-gray-100 space-y-4 bg-gradient-to-r from-amber-50/60 to-white">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-black text-gray-900 text-lg flex items-center gap-2">
                        <ShoppingBag className="w-5 h-5 text-amber-500" />
                        <span>Product Catalog & Promo Manager</span>
                      </h2>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Kelola daftar produk toko, harga promo, stok, dan jadwal Flash Sale.
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative w-full sm:w-60">
                        <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Cari nama produk..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => setExpandedFeature(null)}
                        className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                        title="Tutup panel produk"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Interactive Filter Pills */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-gray-400 mr-1">
                      <Filter className="w-3.5 h-3.5" /> Filter:
                    </span>
                    <button
                      type="button"
                      onClick={() => setProductFilter('all')}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                        productFilter === 'all'
                          ? 'bg-gray-900 text-white shadow-xs'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      All ({products.length})
                    </button>

                    <button
                      type="button"
                      onClick={() => setProductFilter('flash')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                        productFilter === 'flash'
                          ? 'bg-orange-500 text-white shadow-xs'
                          : 'bg-orange-50 text-orange-700 hover:bg-orange-100'
                      }`}
                    >
                      <Zap className="w-3 h-3" /> Flash Sale ({flashSaleCount})
                    </button>

                    <button
                      type="button"
                      onClick={() => setProductFilter('low')}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                        productFilter === 'low'
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      Low Stock ({lowStockCount})
                    </button>

                    <button
                      type="button"
                      onClick={() => setProductFilter('out')}
                      className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                        productFilter === 'out'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-red-50 text-red-700 hover:bg-red-100'
                      }`}
                    >
                      Sold Out ({outOfStockCount})
                    </button>
                  </div>
                </div>

                {loading ? (
                  <div className="p-12 text-center text-gray-400 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-8 h-8 animate-spin text-amber-500" />
                    <span className="text-xs font-medium">Loading store catalog...</span>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="p-12 text-center text-gray-400 space-y-3">
                    <Package className="w-12 h-12 mx-auto opacity-30" />
                    <p className="text-sm font-semibold text-gray-600">
                      Tidak ada produk yang cocok.
                    </p>
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition cursor-pointer"
                    >
                      <Plus className="w-4 h-4" /> Tambah Produk Baru
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 max-h-[580px] overflow-y-auto">
                    {filteredProducts.map((p) => {
                      const sisa = getRemainingStock(p);
                      const thumbUrl = resolveProductImageUrl(p.image_url);
                      const photoCount = Array.isArray(p.images) ? p.images.length : thumbUrl ? 1 : 0;
                      const hasPromo =
                        p.discount_price_pi !== null &&
                        p.discount_price_pi !== undefined &&
                        Number(p.discount_price_pi) > 0 &&
                        Number(p.discount_price_pi) < Number(p.price_pi);

                      return (
                        <div
                          key={p.id}
                          className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-amber-50/30 transition group"
                        >
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="relative w-14 h-14 rounded-2xl bg-gray-100 overflow-hidden shrink-0 border border-gray-200/80 flex items-center justify-center">
                              {thumbUrl ? (
                                <img
                                  src={thumbUrl}
                                  alt={p.name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-5 h-5 text-gray-400" />
                              )}
                              {photoCount > 1 && (
                                <span className="absolute bottom-1 right-1 bg-black/75 text-white text-[9px] font-bold px-1.5 rounded-md">
                                  +{photoCount - 1}
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="font-extrabold text-gray-900 text-sm truncate">
                                  {p.name}
                                </h4>
                                {p.is_flash_sale && (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-black bg-orange-100 text-orange-700">
                                    <Zap className="w-2.5 h-2.5" /> Flash Sale
                                  </span>
                                )}
                                {!p.is_flash_sale && hasPromo && (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-600">
                                    Promo
                                  </span>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                {hasPromo ? (
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-black text-orange-600">
                                      π {formatPiPrice(p.discount_price_pi)}
                                    </span>
                                    <span className="text-[11px] text-gray-400 line-through">
                                      π {formatPiPrice(p.price_pi)}
                                    </span>
                                  </div>
                                ) : (
                                  <span className="font-black text-amber-600">
                                    π {formatPiPrice(p.price_pi)}
                                  </span>
                                )}

                                <span className="text-gray-300">•</span>

                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    sisa > 5
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : sisa > 0
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-red-50 text-red-700'
                                  }`}
                                >
                                  Stock: {sisa}/{p.stock}
                                </span>

                                <span className="text-[11px] text-gray-400">
                                  Sold: {Number(p.sold ?? 0)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-end gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditModal(p)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-gray-100 hover:bg-amber-500 text-gray-700 hover:text-white text-xs font-bold transition cursor-pointer"
                              title="Edit Product & Flash Sale"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition cursor-pointer"
                              title="Delete Product"
                            >
                              <Trash2 className="w-4 h-4" />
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

          {/* COLLAPSE 2: INSTANT PI WITHDRAWAL */}
          <div
            className={`grid transition-all duration-300 ease-in-out ${
              expandedFeature === 'withdraw'
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="bg-white rounded-3xl border border-emerald-200/90 shadow-md p-5 sm:p-7 max-w-2xl mx-auto space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-black text-gray-900 text-lg flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-emerald-600" />
                      <span>Withdraw Pi Earnings (App-to-User)</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Cairkan saldo penghasilan toko langsung ke dompet Pi Anda.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={loadSellerBalance}
                      disabled={loadingBalance}
                      className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer disabled:opacity-50"
                      title="Refresh Balance"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingBalance ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedFeature(null)}
                      className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                      title="Tutup panel withdraw"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Available Balance Card */}
                <div className="relative overflow-hidden p-5 rounded-2xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 text-white shadow-md">
                  <div className="absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-white/10 pointer-events-none" />
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-100">
                      Available Store Balance
                    </span>
                    <span className="text-[10px] bg-black/20 px-2.5 py-0.5 rounded-full font-extrabold">
                      {feeRateLabel}
                    </span>
                  </div>
                  <div className="text-3xl font-black tracking-tight mt-2">
                    {loadingBalance ? '...' : `π ${formatCleanPi(piBalance)}`}
                  </div>
                  <p className="text-[11px] text-emerald-100/85 mt-1">
                    Saldo otomatis bertambah setiap pesanan pembeli selesai
                  </p>
                </div>

                {/* Withdrawal Form */}
                <form onSubmit={handleWithdrawSubmit} className="space-y-4 text-xs">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="font-extrabold text-gray-700">
                        Nominal Penarikan (π Pi)
                      </label>
                      <div className="flex items-center gap-1">
                        {[
                          { label: '25%', val: 0.25 },
                          { label: '50%', val: 0.5 },
                          { label: '75%', val: 0.75 },
                          { label: 'MAX', val: 1 },
                        ].map((chip) => (
                          <button
                            key={chip.label}
                            type="button"
                            disabled={piBalance <= 0}
                            onClick={() => handleQuickWithdrawPercent(chip.val)}
                            className="px-2.5 py-1 rounded-md bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white text-[10px] font-black transition disabled:opacity-40 cursor-pointer"
                          >
                            {chip.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-base font-black text-emerald-600">
                        π
                      </span>
                      <input
                        ref={withdrawInputRef}
                        type="number"
                        step="0.0000001"
                        min="0.01"
                        max={piBalance}
                        required
                        value={withdrawAmount}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full pl-9 pr-4 py-3.5 rounded-2xl border border-gray-200 bg-gray-50 focus:bg-white text-base font-black text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
                      />
                    </div>
                  </div>

                  {/* Fee Breakdown */}
                  <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200/80 space-y-2">
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Nominal Penarikan Kotor</span>
                      <span className="font-bold text-gray-900">
                        π {formatCleanPi(withdrawPreview.gross)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-gray-600">
                      <span>Biaya Layanan ({feeRateLabel})</span>
                      <span className="font-bold text-rose-600">
                        -π {formatCleanPi(withdrawPreview.fee)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2.5 border-t border-gray-200 text-sm">
                      <span className="font-extrabold text-gray-900">Terima Bersih di Pi Wallet</span>
                      <span className="font-black text-emerald-600">
                        π {formatCleanPi(withdrawPreview.net)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-50/80 border border-amber-200/80 text-[11px] text-amber-900">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                    <span>
                      Pastikan halaman ini dibuka di <strong>Pi Browser</strong> agar izin{' '}
                      <code>wallet_address</code> terverifikasi sebelum transfer A2U dikirim.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={withdrawing || piBalance <= 0 || parsedWithdrawInput <= 0}
                    className="w-full inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-50 text-white font-black text-sm shadow-md shadow-emerald-600/20 transition cursor-pointer"
                  >
                    {withdrawing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Memproses Transfer Pi A2U...</span>
                      </>
                    ) : (
                      <>
                        <ArrowUpRight className="w-4 h-4" />
                        <span>Withdraw π {formatCleanPi(withdrawPreview.net)} Sekarang</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* COLLAPSE 3: STORE BALANCE LEDGER */}
          <div
            className={`grid transition-all duration-300 ease-in-out ${
              expandedFeature === 'ledger'
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="bg-white rounded-3xl border border-sky-200/90 shadow-md overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-sky-50/60 to-white">
                  <div>
                    <h2 className="font-black text-gray-900 text-lg flex items-center gap-2">
                      <History className="w-5 h-5 text-sky-600" />
                      <span>Store Balance Ledger (Mutasi Saldo Toko)</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Catatan lengkap saldo masuk dari penjualan order dan saldo keluar penarikan.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={loadSellerBalance}
                      disabled={loadingBalance}
                      className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                      title="Refresh Ledger"
                    >
                      <RefreshCw className={`w-4 h-4 ${loadingBalance ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedFeature(null)}
                      className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                      title="Tutup panel ledger"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {loadingBalance ? (
                  <div className="p-12 text-center text-gray-400 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-8 h-8 animate-spin text-sky-600" />
                    <span className="text-xs font-medium">Memuat mutasi saldo...</span>
                  </div>
                ) : balanceHistories.length === 0 ? (
                  <div className="p-12 text-center text-gray-400">
                    <History className="w-12 h-12 mx-auto mb-2 opacity-30" />
                    <p className="text-sm font-semibold text-gray-600">Belum ada riwayat mutasi saldo</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 max-h-[500px] overflow-y-auto">
                    {balanceHistories.map((entry) => {
                      const numAmount = Number(entry.amount);
                      const isCredit = numAmount > 0;
                      return (
                        <div
                          key={entry.id}
                          className="p-4 sm:px-6 flex items-center justify-between gap-4 hover:bg-sky-50/30 transition text-xs"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                                isCredit
                                  ? 'bg-emerald-50 text-emerald-600'
                                  : 'bg-rose-50 text-rose-600'
                              }`}
                            >
                              {isCredit ? (
                                <ArrowDownLeft className="w-4 h-4" />
                              ) : (
                                <ArrowUpRight className="w-4 h-4" />
                              )}
                            </div>
                            <div className="min-w-0 space-y-1">
                              <p className="font-bold text-gray-800">{entry.description}</p>
                              <div className="flex items-center gap-2 text-[11px] text-gray-400">
                                <span className="uppercase font-extrabold text-gray-500">
                                  {entry.type}
                                </span>
                                <span>•</span>
                                <span>
                                  {new Date(entry.created_at).toLocaleString('id-ID', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className={`font-black text-sm shrink-0 ${
                              isCredit ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {isCredit
                              ? `+π ${formatCleanPi(numAmount)}`
                              : `-π ${formatCleanPi(Math.abs(numAmount))}`}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* COLLAPSE 4: PI A2U BLOCKCHAIN PAYOUT HISTORY */}
          <div
            className={`grid transition-all duration-300 ease-in-out ${
              expandedFeature === 'payouts'
                ? 'grid-rows-[1fr] opacity-100'
                : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="bg-white rounded-3xl border border-purple-200/90 shadow-md overflow-hidden">
                <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gradient-to-r from-purple-50/60 to-white">
                  <div>
                    <h2 className="font-black text-gray-900 text-lg flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-purple-700" />
                      <span>Pi App-to-User (A2U) Blockchain Payouts</span>
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Riwayat transfer on-chain resmi dari App Wallet ke Pi Wallet Anda.
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={loadPayoutHistory}
                      disabled={loadingPayouts}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingPayouts ? 'animate-spin' : ''}`} />
                      <span>Refresh</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExpandedFeature(null)}
                      className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition cursor-pointer"
                      title="Tutup panel A2U"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {loadingPayouts ? (
                  <div className="p-12 text-center text-gray-400 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-700" />
                    <span className="text-xs font-medium">Memuat riwayat transaksi Pi A2U...</span>
                  </div>
                ) : payouts.length === 0 ? (
                  <div className="p-12 text-center text-gray-400 space-y-2">
                    <Wallet className="w-12 h-12 mx-auto opacity-30" />
                    <p className="text-sm font-semibold text-gray-600">Belum ada transaksi Pi A2U</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-gray-50/70 text-[11px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                          <th className="p-4 pl-6">Reference</th>
                          <th className="p-4">Network</th>
                          <th className="p-4">Gross / Fee</th>
                          <th className="p-4">Net Received</th>
                          <th className="p-4">Status</th>
                          <th className="p-4 pr-6 text-right">Blockchain TXID</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 text-xs">
                        {payouts.map((item) => (
                          <tr key={item.id} className="hover:bg-purple-50/30 transition">
                            <td className="p-4 pl-6">
                              <span className="font-extrabold text-gray-900 block">
                                #{item.order_reference}
                              </span>
                              <span className="text-[11px] text-gray-400">
                                {new Date(item.created_at).toLocaleString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </td>

                            <td className="p-4">
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-purple-100 text-purple-700">
                                {item.network}
                              </span>
                            </td>

                            <td className="p-4 text-gray-600">
                              <div>Gross: π {parseFloat(item.gross_amount).toFixed(4)}</div>
                              <div className="text-[11px] text-gray-400">
                                Fee: -π {parseFloat(item.fee_amount).toFixed(4)}
                              </div>
                            </td>

                            <td className="p-4">
                              <span className="font-black text-emerald-600 text-sm">
                                +π {parseFloat(item.net_amount).toFixed(4)}
                              </span>
                            </td>

                            <td className="p-4">
                              {getPayoutStatusBadge(item.status)}
                              {item.error_message && (
                                <p
                                  className="text-[10px] text-red-600 mt-1 max-w-[180px] truncate"
                                  title={item.error_message}
                                >
                                  {item.error_message}
                                </p>
                              )}
                            </td>

                            <td className="p-4 pr-6 text-right font-mono text-[11px]">
                              {item.txid ? (
                                <a
                                  href={`https://blockexplorer.minepi.com/${
                                    item.network === 'testnet' ? 'testnet/' : ''
                                  }tx/${item.txid}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold transition"
                                >
                                  <span>
                                    {item.txid.slice(0, 10)}...{item.txid.slice(-6)}
                                  </span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              ) : (
                                <span className="text-gray-400">-</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ADD / EDIT PRODUCT MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-black text-gray-900 flex items-center gap-2">
                {editingProduct ? (
                  <>
                    <Edit className="w-5 h-5 text-amber-500" /> Edit Product & Promo
                  </>
                ) : (
                  <>
                    <Plus className="w-5 h-5 text-amber-500" /> Add New Product
                  </>
                )}
              </h3>
              <button
                onClick={handleCloseModal}
                className="text-gray-400 hover:text-gray-600 p-1.5 rounded-xl hover:bg-gray-100 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-gray-700 mb-1">Product Name</label>
                <input
                  type="text"
                  required
                  placeholder="Example: Authentic NTT Woven Cloth"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Regular Price (π Pi)</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    value={formData.price_pi}
                    onChange={(e) => setFormData({ ...formData, price_pi: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Initial Total Stock
                    {editingProduct && (
                      <span className="font-normal text-gray-400 ml-1">
                        (Sold: {Number(editingProduct.sold ?? 0)})
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    required
                    min={editingProduct ? Number(editingProduct.sold ?? 0) : 0}
                    placeholder="10"
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                  />
                </div>
              </div>

              {/* Promo & Flash Sale Settings */}
              <div className="border border-amber-200 bg-amber-50/50 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 bg-amber-100 text-amber-600 rounded-lg">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-gray-900 text-xs">Promo & Flash Sale</h4>
                      <p className="text-[11px] text-gray-500">
                        Set a discount price or Flash Sale showcase
                      </p>
                    </div>
                  </div>

                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formData.is_flash_sale}
                      onChange={(e) => handleToggleFlashSale(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="relative w-10 h-5 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-orange-500"></div>
                    <span className="text-[11px] font-bold text-gray-700">
                      {formData.is_flash_sale ? 'On' : 'Off'}
                    </span>
                  </label>
                </div>

                <div>
                  <label className="flex items-center justify-between font-bold text-gray-700 mb-1">
                    <span className="inline-flex items-center gap-1">
                      <Tag className="w-3.5 h-3.5 text-orange-600" />
                      {formData.is_flash_sale ? 'Flash Sale Price (π Pi) *' : 'Discount Price (π Pi)'}
                    </span>
                    {hasValidDiscount && (
                      <span className="px-2 py-0.5 bg-red-600 text-white text-[10px] font-extrabold rounded-full">
                        -{discountPercentage}%
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required={formData.is_flash_sale}
                    placeholder="Leave blank if no promo"
                    value={formData.discount_price_pi}
                    onChange={(e) =>
                      setFormData({ ...formData, discount_price_pi: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-amber-200 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500 font-bold text-orange-700"
                  />
                </div>

                {formData.is_flash_sale && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-amber-200/70">
                    <div>
                      <label className="flex items-center gap-1 font-bold text-gray-700 mb-1">
                        <Clock className="w-3.5 h-3.5 text-orange-600" />
                        Ends At
                      </label>
                      <input
                        type="datetime-local"
                        value={formData.flash_sale_ends_at}
                        onChange={(e) =>
                          setFormData({ ...formData, flash_sale_ends_at: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>

                    <div>
                      <label className="flex items-center gap-1 font-bold text-gray-700 mb-1">
                        <Layers className="w-3.5 h-3.5 text-orange-600" />
                        Flash Sale Quota
                      </label>
                      <input
                        type="number"
                        min="1"
                        max={formData.stock || undefined}
                        placeholder="Optional"
                        value={formData.flash_sale_quota}
                        onChange={(e) =>
                          setFormData({ ...formData, flash_sale_quota: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-amber-200 bg-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">Description</label>
                <textarea
                  rows={3}
                  placeholder="Short product description..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
                ></textarea>
              </div>

              {/* Upload & Manage Multi-Image Gallery */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-bold text-gray-700">
                    Product Photos (Max. 8 Photos)
                  </label>
                  <span className="text-[11px] font-semibold text-amber-700">
                    {compressing ? 'Optimizing photos...' : `${totalGalleryCount}/8 photos`}
                  </span>
                </div>

                {totalGalleryCount > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 mb-2">
                    {existingImages.map((url, idx) => {
                      const isPrimary = idx === 0;
                      return (
                        <div
                          key={`existing-${idx}`}
                          className={`relative aspect-square rounded-xl overflow-hidden border-2 bg-gray-100 ${
                            isPrimary ? 'border-amber-500' : 'border-gray-200'
                          }`}
                        >
                          <img
                            src={url}
                            alt={`Product Photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {isPrimary ? (
                            <span className="absolute bottom-1 left-1 bg-amber-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">
                              Main
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetPrimaryExistingImage(idx)}
                              className="absolute bottom-1 left-1 bg-black/70 hover:bg-amber-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full cursor-pointer"
                            >
                              Main
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveExistingImage(idx)}
                            className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full shadow hover:bg-red-700 cursor-pointer"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}

                    {newImages.map((item, idx) => {
                      const isPrimary = existingImages.length === 0 && idx === 0;
                      return (
                        <div
                          key={`new-${idx}`}
                          className={`relative aspect-square rounded-xl overflow-hidden border-2 bg-gray-100 ${
                            isPrimary ? 'border-amber-500' : 'border-emerald-300'
                          }`}
                        >
                          <img
                            src={item.preview}
                            alt={`New Photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {isPrimary ? (
                            <span className="absolute bottom-1 left-1 bg-amber-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full">
                              Main
                            </span>
                          ) : (
                            existingImages.length === 0 && (
                              <button
                                type="button"
                                onClick={() => handleSetPrimaryNewImage(idx)}
                                className="absolute bottom-1 left-1 bg-black/70 hover:bg-amber-600 text-white text-[9px] font-semibold px-1.5 py-0.5 rounded-full cursor-pointer"
                              >
                                Main
                              </button>
                            )
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveNewImage(idx)}
                            className="absolute top-1 right-1 bg-red-600 text-white p-1 rounded-full shadow hover:bg-red-700 cursor-pointer"
                            title="Remove photo"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}

                    {totalGalleryCount < 8 && (
                      <label className="aspect-square border-2 border-dashed border-gray-200 hover:border-amber-500 bg-gray-50 hover:bg-amber-50/40 rounded-xl flex flex-col items-center justify-center cursor-pointer transition p-2 text-center">
                        <Plus className="w-5 h-5 text-amber-600 mb-0.5" />
                        <span className="text-[10px] font-bold text-gray-700">Add</span>
                        <input
                          type="file"
                          accept="image/png, image/jpeg, image/jpg, image/webp"
                          multiple
                          onChange={handleSelectMultiImages}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                ) : (
                  <label className="border-2 border-dashed border-gray-200 hover:border-amber-500 bg-gray-50/60 hover:bg-amber-50/30 rounded-2xl p-4 flex flex-col items-center justify-center cursor-pointer transition">
                    <Upload className="w-5 h-5 text-amber-600 mb-1" />
                    <span className="text-xs font-bold text-gray-700">
                      Select multiple product photos (PNG, JPG, WEBP)
                    </span>
                    <span className="text-[10px] text-gray-400 mt-0.5">
                      Up to 8 photos (automatically compressed)
                    </span>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      multiple
                      onChange={handleSelectMultiImages}
                      className="hidden"
                    />
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 font-bold text-gray-600 hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || compressing}
                  className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{editingProduct ? 'Save Changes' : 'Save Product'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
