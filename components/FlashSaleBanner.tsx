'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { productService } from '@/services/productService';
import { cartService } from '@/services/cartService';
import { useLanguage } from '@/context/LanguageContext';
import {
  Zap,
  ShoppingCart,
  Flame,
  X,
  Check,
  Clock,
} from 'lucide-react';

export interface FlashSaleProduct {
  id: number;
  slug?: string;
  name: string;
  price_pi: number | string;
  discount_price_pi?: number | string | null;
  effective_price_pi?: number | string;
  discount_percentage?: number;
  is_flash_sale?: boolean;
  flash_sale_ends_at?: string | null;
  flash_sale_quota?: number | null;
  sold?: number;
  sold_count?: number;
  stock: number;
  image_url?: string;
  image?: string;
  images?: string[] | string;
  seller?: {
    id?: number;
    store_name?: string;
  };
}

interface FlashSaleBannerProps {
  initialProducts?: FlashSaleProduct[];
  logoUrl?: string;
  embedded?: boolean;
}

const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v', '.ogg'];

const isVideoPath = (url: string): boolean => {
  const clean = url.split('?')[0].toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => clean.endsWith(ext));
};

export default function FlashSaleBanner({
  initialProducts,
  logoUrl = 'https://nttstorepi.mejatika.com/public/storage/products/7ldSzGcQPdUz4HXTKpXuIZ1XwnQ4BwcQiKMZ8acV.jpg',
  embedded = false,
}: FlashSaleBannerProps) {
  const { t } = useLanguage();

  const [products, setProducts] = useState<FlashSaleProduct[]>(initialProducts || []);
  const [loading, setLoading] = useState<boolean>(!initialProducts);
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [addedId, setAddedId] = useState<number | null>(null);
  const [logoSrc, setLogoSrc] = useState<string>(logoUrl);
  const [logoFallbackTried, setLogoFallbackTried] = useState<boolean>(false);
  const [logoError, setLogoError] = useState<boolean>(false);

  const [timeLeft, setTimeLeft] = useState({
    hours: 0,
    minutes: 0,
    seconds: 0,
    totalMs: 0,
  });
  const [tickPulse, setTickPulse] = useState(false);

  const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    'https://nttstorepi.mejatika.com/api';
  const DOMAIN_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

  const resolveProductImage = (product: FlashSaleProduct): string => {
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
      !clean.includes('nttstorepi.mejatika.com') &&
      !clean.includes('localhost') &&
      !clean.includes('127.0.0.1')
    ) {
      return clean;
    }

    const fileName = clean.split('?')[0].split('/').filter(Boolean).pop();
    if (!fileName) return '';

    return `${DOMAIN_BASE_URL}/public/storage/products/${fileName}`;
  };

  useEffect(() => {
    setLogoSrc(logoUrl);
    setLogoFallbackTried(false);
    setLogoError(false);
  }, [logoUrl]);

  useEffect(() => {
    if (!embedded) return;

    if (initialProducts && initialProducts.length > 0) {
      setProducts(initialProducts);
      setLoading(false);
      return;
    }

    const fetchFlashSales = async () => {
      setLoading(true);
      try {
        const res: any =
          typeof (productService as any).getFlashSales === 'function'
            ? await (productService as any).getFlashSales()
            : await productService.getProducts();

        const list = Array.isArray(res) ? res : res?.data || [];
        setProducts(Array.isArray(list) ? list : []);
      } catch (err) {
        console.error('Gagal memuat Flash Sale:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchFlashSales();
  }, [initialProducts, embedded]);

  const activeProducts = products.filter((p) => {
    const orig = Number(p.price_pi || 0);
    const disc = Number(p.discount_price_pi || 0);
    if (!disc || disc >= orig || p.stock <= 0) return false;
    if (p.flash_sale_ends_at && new Date(p.flash_sale_ends_at).getTime() <= Date.now()) {
      return false;
    }
    return true;
  });

  const targetEndTimestamp = (() => {
    const timestamps = activeProducts
      .map((p) => (p.flash_sale_ends_at ? new Date(p.flash_sale_ends_at).getTime() : 0))
      .filter((ts) => ts > Date.now())
      .sort((a, b) => a - b);

    if (timestamps.length > 0) return timestamps[0];

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    return endOfDay.getTime();
  })();

  useEffect(() => {
    if (!embedded || activeProducts.length === 0) return;

    const updateCountdown = () => {
      const diff = targetEndTimestamp - Date.now();
      if (diff <= 0) {
        setTimeLeft({ hours: 0, minutes: 0, seconds: 0, totalMs: 0 });
        return;
      }

      setTimeLeft({
        hours: Math.floor(diff / (1000 * 60 * 60)),
        minutes: Math.floor((diff / (1000 * 60)) % 60),
        seconds: Math.floor((diff / 1000) % 60),
        totalMs: diff,
      });

      setTickPulse(true);
      setTimeout(() => setTickPulse(false), 250);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [targetEndTimestamp, activeProducts.length, embedded]);

  const handleQuickAdd = async (e: React.MouseEvent, productId: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (addingId === productId) return;

    setAddingId(productId);
    try {
      await cartService.addToCart(productId, 1);
      setAddedId(productId);
      setTimeout(() => setAddedId(null), 1500);
    } catch (err: any) {
      alert(err?.message || t('addToCartError'));
    } finally {
      setAddingId(null);
    }
  };

  // Hanya tampil jika dipanggil secara eksplisit dengan prop `embedded` (di dalam HeroProductShowcase.tsx)
  if (!embedded || loading || activeProducts.length === 0) return null;

  const pad = (n: number) => String(n).padStart(2, '0');
  const isUrgent = timeLeft.totalMs > 0 && timeLeft.totalMs < 15 * 60 * 1000;

  return (
    <>
      {/* 1. BADGE FLASH SALE STATIS DI DALAM HERO PRODUCT SHOWCASE */}
      <div className="relative z-20 inline-flex flex-col items-center select-none">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Flash Sale NTTStorePi"
          className="group relative flex flex-col items-center justify-center focus:outline-none cursor-pointer"
        >
          {/* Efek Cincin Cahaya Berdenyut (Pulse Halo) */}
          <span
            className={`absolute inset-0 w-14 h-14 sm:w-16 sm:h-16 rounded-full blur-md opacity-75 transition-opacity group-hover:opacity-100 animate-pulse pointer-events-none ${
              isUrgent
                ? 'bg-gradient-to-tr from-red-600 via-orange-500 to-yellow-400'
                : 'bg-gradient-to-tr from-amber-500 via-orange-500 to-red-600'
            }`}
          />

          {/* Lingkaran Utama dengan Background Logo NTTStorePi */}
          <div
            className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-[3px] shadow-xl transition-transform duration-300 group-hover:scale-105 bg-white flex items-center justify-center ${
              isUrgent ? 'border-red-500' : 'border-amber-400'
            }`}
          >
            {!logoError ? (
              <img
                src={logoSrc}
                alt="NTTStorePi Flash Sale"
                draggable={false}
                onError={() => {
                  if (!logoFallbackTried) {
                    setLogoFallbackTried(true);
                    const fileName = logoSrc.split('/').pop();
                    if (fileName) {
                      setLogoSrc(`${DOMAIN_BASE_URL}/public/products/${fileName}`);
                      return;
                    }
                  }
                  setLogoError(true);
                }}
                className="w-full h-full object-cover p-1 pointer-events-none"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-amber-500 via-orange-600 to-red-600 flex items-center justify-center text-white font-black text-xs pointer-events-none">
                NTT π
              </div>
            )}

            {/* Overlay Gradien Tipis + Ikon Petir di Sudut Bawah */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent pointer-events-none" />
            <span className="absolute bottom-1 flex items-center gap-0.5 text-[8px] sm:text-[9px] font-black uppercase tracking-wider text-yellow-300 drop-shadow pointer-events-none">
              <Zap className="w-2.5 h-2.5 fill-yellow-300 text-yellow-300 animate-bounce" />
              FLASH
            </span>
          </div>

          {/* Badge Jumlah Produk Promo di Pojok Kiri Atas Lingkaran */}
          <span className="absolute -top-1 -left-1 flex h-5 min-w-5 items-center justify-center px-1.5 rounded-full bg-red-600 text-white text-[10px] font-black border-2 border-white shadow-md pointer-events-none">
            {activeProducts.length}
          </span>

          {/* Pill Live Countdown Timer Menempel di Bawah Lingkaran */}
          <div
            className={`-mt-2 relative z-10 flex items-center gap-0.5 px-2 py-0.5 rounded-full font-mono font-black text-[10px] text-white shadow-lg border border-yellow-300/80 pointer-events-none ${
              isUrgent
                ? 'bg-red-700 animate-pulse'
                : 'bg-gradient-to-r from-amber-600 via-orange-600 to-red-600'
            }`}
          >
            <span>{pad(timeLeft.hours)}</span>
            <span className="text-yellow-300">:</span>
            <span>{pad(timeLeft.minutes)}</span>
            <span className="text-yellow-300">:</span>
            <span
              className={`inline-block transition-transform duration-200 ${
                tickPulse ? 'scale-125 text-yellow-300' : 'scale-100 text-white'
              }`}
            >
              {pad(timeLeft.seconds)}
            </span>
          </div>
        </button>
      </div>

      {/* 2. POP-UP DRAWER / MODAL DAFTAR PRODUK FLASH SALE SAAT TOMBOL DIKLIK */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4 animate-fadeIn text-left text-gray-900"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg max-h-[82vh] bg-white rounded-t-3xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Modal */}
            <div className="bg-gradient-to-r from-amber-600 via-orange-600 to-red-600 px-5 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-yellow-300 text-red-800 rounded-xl">
                  <Zap className="w-5 h-5 fill-red-700 animate-bounce" />
                </div>
                <div>
                  <h3 className="font-black text-base sm:text-lg uppercase tracking-wide">
                    {t('flashSaleTitle')}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-amber-100 mt-0.5">
                    <Clock className="w-3.5 h-3.5 text-yellow-300" />
                    <span>{t('endsInLabel')}:</span>
                    <span className="font-mono font-black bg-black/25 px-2 py-0.5 rounded text-yellow-200">
                      {pad(timeLeft.hours)}:{pad(timeLeft.minutes)}:{pad(timeLeft.seconds)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-full bg-white/15 hover:bg-white/25 transition text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Daftar Produk Promo */}
            <div className="p-4 overflow-y-auto space-y-3 divide-y divide-gray-100">
              {activeProducts.map((product) => {
                const originalPrice = Number(product.price_pi);
                const promoPrice = Number(product.discount_price_pi);
                const discountPct =
                  product.discount_percentage ||
                  Math.round(((originalPrice - promoPrice) / originalPrice) * 100);
                const soldCount = Number(product.sold ?? product.sold_count ?? 0);
                const isAdded = addedId === product.id;
                const productImg = resolveProductImage(product);

                return (
                  <Link
                    key={product.id}
                    href={`/products/${product.slug || product.id}`}
                    onClick={() => setIsOpen(false)}
                    className="flex items-center gap-3.5 pt-3 first:pt-0 group"
                  >
                    <div className="relative w-20 h-20 rounded-2xl bg-gray-100 overflow-hidden shrink-0 border border-gray-100">
                      {productImg ? (
                        <img
                          src={productImg}
                          alt={product.name}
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
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-gray-400">
                          {t('noImage')}
                        </div>
                      )}
                      <span className="absolute top-1 left-1 bg-red-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-lg shadow">
                        -{discountPct}%
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-gray-400 truncate">
                        {product.seller?.store_name || t('defaultSellerName')}
                      </p>
                      <h4 className="font-bold text-sm text-gray-900 line-clamp-1 group-hover:text-amber-700">
                        {product.name}
                      </h4>

                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-base font-black text-red-600">{promoPrice} π</span>
                        <span className="text-xs text-gray-400 line-through">{originalPrice} π</span>
                      </div>

                      <div className="flex items-center justify-between mt-1.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600">
                          <Flame className="w-3 h-3 fill-orange-500" />
                          {t('sold')} {soldCount} • {t('stock')}: {product.stock}
                        </span>

                        <button
                          type="button"
                          onClick={(e) => handleQuickAdd(e, product.id)}
                          disabled={product.stock <= 0 || addingId === product.id}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1 transition cursor-pointer ${
                            isAdded
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 hover:bg-amber-600 text-white'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> {t('addedToCart')}
                            </>
                          ) : (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" /> {t('grabDealBtn')}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
