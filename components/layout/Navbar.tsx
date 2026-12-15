'use client';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  UserCheck,
  Wallet,
  ShieldCheck,
  ShoppingBag,
  Search,
  Store,
  Package,
  X,
  ArrowUpRight,
  Loader2,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { authService } from '@/services/authService';
import { getEffectivePricePi } from '@/services/productService';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import logoNtt from '@/app/logonttstorepi.ico';

const CLIENT_ID = 'I3j4kvxCJb0ZixCLzM5tgTV8TaKuN5oq1qQNAk14s9s';

interface SearchProductItem {
  id: number;
  slug?: string;
  name: string;
  description?: string;
  price_pi: string | number;
  discount_price_pi?: string | number | null;
  image_url?: string;
  image?: string;
  images?: string[] | string;
  seller?: {
    id?: number;
    store_name?: string;
    slug?: string;
  };
}

export default function Navbar() {
  const router = useRouter();
  const { piUser, setPiUser, fetchCart } = useCart();
  const { t } = useLanguage();

  const [isPiBrowser, setIsPiBrowser] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  // State pencarian produk & toko
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [allProducts, setAllProducts] = useState<SearchProductItem[]>([]);
  const [loadingSearchData, setLoadingSearchData] = useState(false);
  const [hasLoadedProducts, setHasLoadedProducts] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL || 'https://nttstorepi.mejatika.com/api';
  const DOMAIN_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

  // Deteksi & inisialisasi Pi Browser Native SDK
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const userAgent = navigator.userAgent || '';
      const isPiUA = /PiBrowser/i.test(userAgent);
      if ((window as any).Pi && isPiUA) {
        try {
          (window as any).Pi.init({ version: '2.0', sandbox: false });
          setIsPiBrowser(true);
        } catch (err) {
          console.error('Pi SDK Init error:', err);
        }
      }
    }
  }, []);

  // Refresh data keranjang agar badge di BottomNav tetap sinkron
  useEffect(() => {
    if (fetchCart) {
      fetchCart();
    }
  }, [fetchCart]);

  // Tutup panel hasil pencarian saat klik di luar area search bar
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setSearchFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Ambil daftar produk & toko saat kolom pencarian mulai difokuskan atau diketik
  const ensureSearchCatalogLoaded = useCallback(async () => {
    if (hasLoadedProducts || loadingSearchData) return;
    setLoadingSearchData(true);
    try {
      const res = await fetch(`${API_BASE_URL}/products?per_page=300`, {
        headers: { Accept: 'application/json' },
      });
      const json = await res.json();
      const list = json?.data?.data || json?.data || json;
      if (Array.isArray(list)) {
        setAllProducts(list);
      }
      setHasLoadedProducts(true);
    } catch (err) {
      console.warn('Gagal memuat data pencarian produk & toko:', err);
    } finally {
      setLoadingSearchData(false);
    }
  }, [API_BASE_URL, hasLoadedProducts, loadingSearchData]);

  // Helper resolusi URL gambar produk ke /public/storage/products/{nama_file}
  const resolveThumbUrl = (item: SearchProductItem): string => {
    const raw =
      item.image_url ||
      item.image ||
      (Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : '');
    if (!raw || typeof raw !== 'string') return '';
    const clean = raw.trim().replace(/\\/g, '/');
    if (
      (clean.startsWith('http://') || clean.startsWith('https://')) &&
      !clean.includes('nttstorepi.mejatika.com') &&
      !clean.includes('localhost') &&
      !clean.includes('127.0.0.1')
    ) {
      return clean;
    }
    const fileName = clean.split('?')[0].split('/').filter(Boolean).pop();
    return fileName ? `${DOMAIN_BASE_URL}/public/storage/products/${fileName}` : '';
  };

  // Hasil filter instan untuk Toko & Produk
  const { matchedStores, matchedProducts } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return { matchedStores: [], matchedProducts: [] };
    }

    const storeMap = new Map<
      string,
      { id?: number; store_name: string; productCount: number }
    >();

    const productsFound: SearchProductItem[] = [];

    allProducts.forEach((p) => {
      const storeName = p.seller?.store_name?.trim() || '';
      if (storeName) {
        const key = storeName.toLowerCase();
        if (key.includes(q)) {
          const existing = storeMap.get(key);
          if (existing) {
            existing.productCount += 1;
          } else {
            storeMap.set(key, {
              id: p.seller?.id,
              store_name: storeName,
              productCount: 1,
            });
          }
        }
      }

      const nameMatch = p.name?.toLowerCase().includes(q);
      const descMatch = p.description?.toLowerCase().includes(q);
      const sellerMatch = storeName.toLowerCase().includes(q);

      if (nameMatch || descMatch || sellerMatch) {
        productsFound.push(p);
      }
    });

    return {
      matchedStores: Array.from(storeMap.values()).slice(0, 4),
      matchedProducts: productsFound.slice(0, 6),
    };
  }, [allProducts, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchFocused(false);
    if (!q) {
      router.push('/products');
      return;
    }
    router.push(`/products?search=${encodeURIComponent(q)}`);
  };

  const handleAuthenticate = useCallback(async () => {
    setAuthLoading(true);

    const userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isPiUA = /PiBrowser/i.test(userAgent);

    // ALUR 1: Jika dibuka di aplikasi Pi Browser resmi (Native SDK Flow)
    if (typeof window !== 'undefined' && (window as any).Pi && isPiUA) {
      try {
        const scopes = ['username', 'payments', 'wallet_address'];
        const auth = await (window as any).Pi.authenticate(scopes, (payment: any) => {
          console.log('Incomplete payment found:', payment);
        });

        setPiUser({
          username: auth.user.username,
          accessToken: auth.accessToken,
          uid: auth.user.uid,
        });

        try {
          const apiRes = await authService.loginWithPi(auth.accessToken);
          if (apiRes.access_token) {
            localStorage.setItem('nttstorepi_token', apiRes.access_token);
          }
        } catch (backendErr: any) {
          console.warn('Gagal sync token ke backend Laravel:', backendErr.message);
        }
      } catch (error: any) {
        alert(`Autentikasi Pi Browser gagal: ${error.message}`);
      } finally {
        setAuthLoading(false);
      }
      return;
    }

    // ALUR 2: Jika dibuka di Chrome/Safari/Browser Luar (Pi OAuth Flow)
    try {
      const state =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : Math.random().toString(36).substring(2) + Date.now().toString(36);

      sessionStorage.setItem('pi_oauth_state', state);

      const redirectUri = `${window.location.origin}/auth/callback`;
      const authorizeUrl = new URL('https://accounts.pinet.com/oauth/authorize');
      authorizeUrl.searchParams.set('response_type', 'token');
      authorizeUrl.searchParams.set('client_id', CLIENT_ID);
      authorizeUrl.searchParams.set('redirect_uri', redirectUri);
      authorizeUrl.searchParams.set('scope', 'username wallet_address');
      authorizeUrl.searchParams.set('state', state);

      const rawOauthUrl = authorizeUrl.toString();
      const isAndroid = /Android/i.test(userAgent);

      if (isAndroid) {
        const directPiOAuthIntent = `intent://accounts.pinet.com/oauth/authorize?response_type=token&client_id=${encodeURIComponent(CLIENT_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=username%20wallet_address&state=${encodeURIComponent(state)}#Intent;scheme=https;package=org.pinetwork.pi;S.browser_fallback_url=${encodeURIComponent(rawOauthUrl)};end;`;
        window.location.href = directPiOAuthIntent;
      } else {
        window.location.assign(rawOauthUrl);
      }
    } catch (err: any) {
      alert(`Gagal menginisiasi Pi Sign-in: ${err.message}`);
      setAuthLoading(false);
    }
  }, [setPiUser]);

  const showSearchDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <nav className="sticky top-0 z-50 border-b-2 border-amber-400/80 shadow-[0_6px_24px_rgba(28,12,8,0.35)] bg-[#23100b] relative">
      {/* Lapisan Motif Kain Tenun Ikat Khas NTT (Senada dengan BottomNav) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none opacity-95 overflow-hidden"
      >
        <svg
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
          width="100%"
          height="100%"
        >
          <defs>
            <pattern
              id="ntt-tenun-navbar-pattern"
              x="0"
              y="0"
              width="64"
              height="64"
              patternUnits="userSpaceOnUse"
            >
              {/* Warna Dasar Benang Tenun (Merah Marun & Hitam Soga) */}
              <rect width="64" height="64" fill="#2c110b" />

              {/* Garis Lajur Pakan Horizontal Tipis Khas Tenun */}
              <line x1="0" y1="4" x2="64" y2="4" stroke="#7c2d12" strokeWidth="1.5" />
              <line x1="0" y1="8" x2="64" y2="8" stroke="#d97706" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="0" y1="56" x2="64" y2="56" stroke="#d97706" strokeWidth="1" strokeDasharray="3 3" />
              <line x1="0" y1="60" x2="64" y2="60" stroke="#7c2d12" strokeWidth="1.5" />

              {/* Motif Belah Ketupat Utama (Kaif Timor / Sumba) */}
              <polygon
                points="32,12 52,32 32,52 12,32"
                fill="none"
                stroke="#b91c1c"
                strokeWidth="3"
              />
              <polygon
                points="32,17 47,32 32,47 17,32"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="1.5"
              />
              {/* Inti Motif Emas & Putih Gading */}
              <polygon
                points="32,24 40,32 32,40 24,32"
                fill="#991b1b"
                stroke="#fef3c7"
                strokeWidth="1.2"
              />
              <circle cx="32" cy="32" r="2.2" fill="#fbbf24" />

              {/* Ornamen Kait Samping (Kiri & Kanan) */}
              <polyline
                points="0,20 8,32 0,44"
                fill="none"
                stroke="#ea580c"
                strokeWidth="1.8"
              />
              <polyline
                points="64,20 56,32 64,44"
                fill="none"
                stroke="#ea580c"
                strokeWidth="1.8"
              />

              {/* Titik-titik Sulaman Benang Putih Gading */}
              <circle cx="12" cy="14" r="1.2" fill="#fde68a" opacity="0.8" />
              <circle cx="52" cy="14" r="1.2" fill="#fde68a" opacity="0.8" />
              <circle cx="12" cy="50" r="1.2" fill="#fde68a" opacity="0.8" />
              <circle cx="52" cy="50" r="1.2" fill="#fde68a" opacity="0.8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#ntt-tenun-navbar-pattern)" />
        </svg>

        {/* Overlay Gradien Tipis agar Konten Header Tetap Tajam */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/35 to-black/55" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-3 sm:px-4 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand Logo */}
        <Link href="/" className="flex items-center gap-2 shrink-0 group">
          <div className="p-0.5 rounded-xl bg-amber-300/90 shadow-md">
            <img
              src={logoNtt.src}
              alt="NTTStorePi Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-[10px] object-contain bg-white"
            />
          </div>
          <span className="hidden sm:inline text-xl font-black tracking-tight text-yellow-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] group-hover:text-amber-200 transition">
            NTTStorePi
          </span>
        </Link>

        {/* Kolom Pencarian Produk & Toko */}
        <div ref={searchContainerRef} className="relative flex-1 max-w-md">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <Search className="w-4 h-4 text-amber-700 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => {
                setSearchFocused(true);
                ensureSearchCatalogLoaded();
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
                ensureSearchCatalogLoaded();
              }}
              placeholder={t('searchPlaceholder') || 'Cari produk atau toko...'}
              className="w-full pl-9 pr-8 py-1.5 sm:py-2 text-xs sm:text-sm bg-white/95 text-gray-900 placeholder:text-gray-500 border border-amber-300/80 rounded-full shadow-inner focus:outline-none focus:ring-2 focus:ring-yellow-400 focus:bg-white transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 text-gray-400 hover:text-gray-600 p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </form>

          {/* Dropdown Hasil Pencarian Instan (Toko & Produk) */}
          {showSearchDropdown && (
            <div className="absolute left-0 right-0 mt-2 bg-white border border-amber-200 rounded-2xl shadow-2xl overflow-hidden z-50 max-h-[75vh] overflow-y-auto">
              {loadingSearchData ? (
                <div className="p-4 flex items-center justify-center gap-2 text-xs text-gray-500">
                  <Loader2 className="w-4 h-4 animate-spin text-amber-600" />
                  <span>Mencari produk & toko...</span>
                </div>
              ) : matchedStores.length === 0 && matchedProducts.length === 0 ? (
                <div className="p-5 text-center text-xs text-gray-500">
                  Tidak ditemukan produk atau toko untuk &ldquo;{searchQuery}&rdquo;
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {/* Bagian Hasil Toko */}
                  {matchedStores.length > 0 && (
                    <div className="p-2.5">
                      <p className="px-2 pb-1.5 text-[10px] font-black uppercase tracking-wider text-purple-700 flex items-center gap-1">
                        <Store className="w-3 h-3" /> Toko ({matchedStores.length})
                      </p>
                      <div className="space-y-1">
                        {matchedStores.map((store) => (
                          <Link
                            key={store.store_name}
                            href={`/products?search=${encodeURIComponent(store.store_name)}`}
                            onClick={() => setSearchFocused(false)}
                            className="flex items-center justify-between px-2.5 py-2 rounded-xl hover:bg-purple-50 transition"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                                <Store className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-900 truncate">
                                  {store.store_name}
                                </p>
                                <p className="text-[10px] text-gray-500">
                                  {store.productCount} produk tersedia
                                </p>
                              </div>
                            </div>
                            <ArrowUpRight className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bagian Hasil Produk */}
                  {matchedProducts.length > 0 && (
                    <div className="p-2.5">
                      <p className="px-2 pb-1.5 text-[10px] font-black uppercase tracking-wider text-amber-700 flex items-center gap-1">
                        <Package className="w-3 h-3" /> Produk ({matchedProducts.length})
                      </p>
                      <div className="space-y-1">
                        {matchedProducts.map((product) => {
                          const thumb = resolveThumbUrl(product);
                          const price = getEffectivePricePi(product);
                          return (
                            <Link
                              key={product.id}
                              href={`/products/${product.slug || product.id}`}
                              onClick={() => setSearchFocused(false)}
                              className="flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl hover:bg-amber-50 transition"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-lg bg-gray-100 overflow-hidden shrink-0 border border-gray-200 flex items-center justify-center">
                                  {thumb ? (
                                    <img
                                      src={thumb}
                                      alt={product.name}
                                      className="w-full h-full object-cover"
                                      onError={(e) => {
                                        const target = e.currentTarget;
                                        if (!target.dataset.fallbackTried) {
                                          target.dataset.fallbackTried = '1';
                                          const fname = target.src.split('/').pop();
                                          if (fname) {
                                            target.src = `${DOMAIN_BASE_URL}/public/products/${fname}`;
                                            return;
                                          }
                                        }
                                        target.style.display = 'none';
                                      }}
                                    />
                                  ) : (
                                    <Package className="w-4 h-4 text-gray-400" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-gray-900 truncate">
                                    {product.name}
                                  </p>
                                  <p className="text-[10px] text-gray-500 truncate">
                                    {product.seller?.store_name || t('defaultSellerName')}
                                  </p>
                                </div>
                              </div>
                              <span className="text-xs font-extrabold text-amber-700 shrink-0">
                                π {price}
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Lihat semua hasil */}
                  <div className="p-2 bg-gray-50">
                    <Link
                      href={`/products?search=${encodeURIComponent(searchQuery.trim())}`}
                      onClick={() => setSearchFocused(false)}
                      className="block w-full text-center text-xs font-bold text-amber-700 hover:text-amber-800 py-1.5"
                    >
                      Lihat semua hasil untuk &ldquo;{searchQuery.trim()}&rdquo; →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Action Area (Kanan Atas: Explore + Status User Tanpa Dropdown + Pemilih Bahasa) */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Tombol Explore Products */}
          <Link
            href="/products"
            className="hidden lg:inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-red-950 font-extrabold px-3 py-1.5 rounded-full text-xs transition shadow-md border border-amber-200"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{t('exploreProducts')}</span>
          </Link>

          {/* Status Akun Terhubung (Tanpa Dropdown — seluruh menu tersedia di BottomNav Profil) */}
          {piUser ? (
            <Link
              href="/account"
              title={`${t('connectedAs')}: @${piUser.username}`}
              className="flex items-center gap-1.5 bg-amber-950/85 border border-amber-300/80 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold text-yellow-200 hover:bg-amber-900 transition shadow-sm"
            >
              <UserCheck className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
              <span className="max-w-[72px] sm:max-w-[110px] truncate">
                @{piUser.username}
              </span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={handleAuthenticate}
              disabled={authLoading}
              className="flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-red-950 font-extrabold px-2.5 sm:px-3 py-1.5 rounded-full text-xs transition shadow-md border border-amber-200 cursor-pointer disabled:opacity-50"
            >
              {isPiBrowser ? (
                <Wallet className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-red-900 shrink-0" />
              )}
              <span className="truncate max-w-[90px] sm:max-w-none">
                {authLoading
                  ? t('redirecting')
                  : isPiBrowser
                  ? t('connectPiWallet')
                  : t('signInWithPi')}
              </span>
            </button>
          )}

          {/* Pemilih 5 Bahasa di Header Paling Atas Kanan */}
          <LanguageSwitcher />
        </div>
      </div>
    </nav>
  );
}
