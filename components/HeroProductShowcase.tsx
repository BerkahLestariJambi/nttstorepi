'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { getEffectivePricePi } from '@/services/productService';
import { useLanguage } from '@/context/LanguageContext';
import FlashSaleBanner from '@/components/FlashSaleBanner';
import { Sparkles, Zap, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';

interface HeroProductShowcaseProps {
  products?: any[];
}

type TransitionMode = 'shatter' | 'wave' | 'pop' | 'slice';
const TRANSITION_MODES: TransitionMode[] = ['shatter', 'wave', 'pop', 'slice'];

const COLS = 6;
const ROWS = 4;
const TOTAL_TILES = COLS * ROWS;

const VIDEO_EXTENSIONS = ['.mp4', '.webm', '.mov', '.m4v', '.ogg'];

const isVideoPath = (url: string): boolean => {
  const clean = url.split('?')[0].toLowerCase();
  return VIDEO_EXTENSIONS.some((ext) => clean.endsWith(ext));
};

export default function HeroProductShowcase({
  products = [],
}: HeroProductShowcaseProps) {
  const { t } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevProduct, setPrevProduct] = useState<any>(null);
  const [transitionMode, setTransitionMode] = useState<TransitionMode>('shatter');
  const [transitionKey, setTransitionKey] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [useLegacyFallback, setUseLegacyFallback] = useState(false);

  const API_BASE_URL =
    process.env.NEXT_PUBLIC_API_BASE_URL || 'https://nttstorepi.mejatika.com/api';
  const DOMAIN_BASE_URL = API_BASE_URL.replace(/\/api\/?$/, '');

  // Ekstrak dan normalisasi URL foto utama produk ke /public/storage/products/{nama_file} (fallback ke /public/products)
  const resolveProductImageUrl = (product: any, legacyFolder = false): string => {
    if (!product) return '';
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

    const folder = legacyFolder ? 'public/products' : 'public/storage/products';
    return `${DOMAIN_BASE_URL}/${folder}/${fileName}`;
  };

  // Acak urutan produk secara dinamis (maksimal 8 produk)
  const shuffledProducts = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    const withImages = products.filter((p) => resolveProductImageUrl(p) !== '');
    const source = withImages.length > 0 ? withImages : products;
    const copy = [...source];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy.slice(0, 8);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [products]);

  useEffect(() => {
    setCurrentIndex(0);
    setPrevProduct(null);
    setUseLegacyFallback(false);
  }, [shuffledProducts.length]);

  const triggerSlideChange = (nextIdx: number) => {
    if (shuffledProducts.length === 0) return;
    const currentSafe = currentIndex % shuffledProducts.length;
    setPrevProduct(shuffledProducts[currentSafe]);
    setUseLegacyFallback(false);
    const randomMode =
      TRANSITION_MODES[Math.floor(Math.random() * TRANSITION_MODES.length)];
    setTransitionMode(randomMode);
    setTransitionKey((k) => k + 1);
    setCurrentIndex(nextIdx);
  };

  // Auto-play setiap 4.5 detik dengan mode transisi acak
  useEffect(() => {
    if (shuffledProducts.length <= 1 || isPaused) return;
    const timer = setInterval(() => {
      triggerSlideChange((currentIndex + 1) % shuffledProducts.length);
    }, 4500);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shuffledProducts.length, isPaused, currentIndex]);

  // Konfigurasi koordinat & arah lemparan acak tiap kepingan grid
  const tiles = useMemo(() => {
    return Array.from({ length: TOTAL_TILES }, (_, index) => {
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      const posX = (col / (COLS - 1)) * 100;
      const posY = (row / (ROWS - 1)) * 100;
      const randomAngle = ((index * 47) % 90) - 45;
      const randomTx = (((index * 73) % 160) - 80) * 1.5;
      const randomTy = (((index * 31) % 160) - 80) * 1.5;
      const delayMs = (col + row) * 45 + (index % 3) * 25;

      return {
        index,
        col,
        row,
        posX,
        posY,
        randomAngle,
        randomTx,
        randomTy,
        delayMs,
      };
    });
  }, []);

  const safeIndex =
    shuffledProducts.length > 0 ? currentIndex % shuffledProducts.length : 0;
  const activeProduct = shuffledProducts[safeIndex];
  const imgUrl = activeProduct
    ? resolveProductImageUrl(activeProduct, useLegacyFallback)
    : '';
  const prevImgUrl = prevProduct ? resolveProductImageUrl(prevProduct, false) : '';

  const basePrice = Number(activeProduct?.price_pi || 0);
  const effectivePrice = activeProduct ? getEffectivePricePi(activeProduct) : 0;
  const isPromo = effectivePrice > 0 && effectivePrice < basePrice;
  const discountPct =
    activeProduct?.discount_percentage ||
    (isPromo ? Math.round(((basePrice - effectivePrice) / basePrice) * 100) : 0);

  const handlePrev = () => {
    if (shuffledProducts.length === 0) return;
    triggerSlideChange((safeIndex - 1 + shuffledProducts.length) % shuffledProducts.length);
  };

  const handleNext = () => {
    if (shuffledProducts.length === 0) return;
    triggerSlideChange((safeIndex + 1) % shuffledProducts.length);
  };

  const getTileAnimationClass = () => {
    switch (transitionMode) {
      case 'wave':
        return 'animate-tile-wave';
      case 'pop':
        return 'animate-tile-pop';
      case 'slice':
        return 'animate-tile-slice';
      default:
        return 'animate-tile-shatter';
    }
  };

  return (
    <section
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative overflow-hidden bg-gradient-to-r from-amber-800 via-amber-900 to-purple-950 text-white rounded-3xl shadow-xl h-[260px] sm:h-[340px] md:h-[400px] flex flex-col justify-between"
    >
      {/* Lapisan Gambar Sebelumnya (Base Layer saat transisi pecah berlangsung) */}
      {prevProduct && prevImgUrl && (
        <div className="absolute inset-0 z-0 overflow-hidden">
          <img
            src={prevImgUrl}
            alt=""
            className="w-full h-full object-cover object-center opacity-80"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
        </div>
      )}

      {/* Lapisan Utama Gambar Produk Aktif + Efek Ken Burns */}
      {activeProduct && imgUrl && (
        <div className="absolute inset-0 z-[1] overflow-hidden">
          <img
            key={`base-${activeProduct.id}-${transitionKey}-${useLegacyFallback ? 'old' : 'new'}`}
            src={imgUrl}
            alt={activeProduct.name || 'NTT Product'}
            className="w-full h-full object-cover object-center animate-kenburns"
            onError={(e) => {
              if (!useLegacyFallback) {
                setUseLegacyFallback(true);
              } else {
                (e.target as HTMLElement).style.display = 'none';
              }
            }}
          />

          {/* Matriks Kepingan Pecah (24 Tiles) untuk Transisi Interaktif */}
          <div
            key={`grid-${activeProduct.id}-${transitionKey}-${useLegacyFallback ? 'old' : 'new'}`}
            className="absolute inset-0 grid pointer-events-none"
            style={{
              gridTemplateColumns: `repeat(${COLS}, 1fr)`,
              gridTemplateRows: `repeat(${ROWS}, 1fr)`,
            }}
          >
            {tiles.map((tile) => (
              <div
                key={tile.index}
                className={`w-full h-full ${getTileAnimationClass()}`}
                style={
                  {
                    backgroundImage: `url("${imgUrl}")`,
                    backgroundSize: `${COLS * 100}% ${ROWS * 100}%`,
                    backgroundPosition: `${tile.posX}% ${tile.posY}%`,
                    animationDelay: `${tile.delayMs}ms`,
                    '--rot': `${tile.randomAngle}deg`,
                    '--tx': `${tile.randomTx}px`,
                    '--ty': `${tile.randomTy}px`,
                    '--slice-y': tile.col % 2 === 0 ? '-100%' : '100%',
                  } as React.CSSProperties
                }
              />
            ))}
          </div>

          <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-transparent to-black/75" />
        </div>
      )}

      {/* Bagian Atas: Progress Bar Story + Lencana FlashSaleBanner Statis di Dalam Hero */}
      <div className="relative z-20 px-4 sm:px-6 pt-3.5 flex flex-col gap-3">
        {shuffledProducts.length > 1 && (
          <div className="flex items-center gap-1.5">
            {shuffledProducts.map((p, idx) => (
              <button
                key={p.id || idx}
                type="button"
                onClick={() => triggerSlideChange(idx)}
                aria-label={`Slide ${idx + 1}`}
                className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden cursor-pointer"
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    idx === safeIndex
                      ? 'bg-yellow-400 w-full'
                      : idx < safeIndex
                      ? 'bg-white/80 w-full'
                      : 'w-0'
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        {/* FlashSaleBanner Statis Tersemat di Pojok Kanan Atas Hero */}
        <div className="flex justify-end">
          <FlashSaleBanner initialProducts={products} embedded />
        </div>
      </div>

      {/* Bagian Bawah: Info Produk Aktif & Tombol Navigasi Slide */}
      {activeProduct && (
        <div className="relative z-20 px-4 sm:px-6 pb-4 sm:pb-5 flex items-center justify-between gap-3">
          <Link
            key={`pill-${activeProduct.id}-${transitionKey}`}
            href={`/products/${activeProduct.slug || activeProduct.id}`}
            className="group inline-flex items-center gap-3 bg-black/45 hover:bg-black/65 backdrop-blur-md border border-white/20 rounded-2xl px-3.5 py-2 transition animate-slideUpFade max-w-[78%] sm:max-w-md"
          >
            {imgUrl && (
              <img
                src={imgUrl}
                alt={activeProduct.name || 'Product'}
                className="w-10 h-10 rounded-xl object-cover border border-white/25 shrink-0"
                onError={(e) => {
                  const target = e.currentTarget;
                  if (!target.dataset.fallbackTried) {
                    target.dataset.fallbackTried = '1';
                    const fileName = target.src.split('/').pop();
                    if (fileName) {
                      target.src = `${DOMAIN_BASE_URL}/public/products/${fileName}`;
                    }
                  } else {
                    target.style.display = 'none';
                  }
                }}
              />
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {isPromo ? (
                  <span className="inline-flex items-center gap-0.5 bg-red-600 text-white text-[9px] font-black px-1.5 py-0.5 rounded">
                    <Zap className="w-2.5 h-2.5 fill-yellow-300 text-yellow-300" />
                    -{discountPct}%
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-0.5 bg-yellow-400 text-gray-950 text-[9px] font-black px-1.5 py-0.5 rounded">
                    <Sparkles className="w-2.5 h-2.5" />
                    NTT STORE
                  </span>
                )}
                <span className="text-[10px] text-amber-200 truncate">
                  {activeProduct.seller?.store_name || t('defaultSellerName')}
                </span>
              </div>
              <p className="text-xs sm:text-sm font-bold text-white truncate mt-0.5">
                {activeProduct.name}{' '}
                <span className="text-yellow-300 font-extrabold ml-1">
                  π {effectivePrice}
                </span>
              </p>
            </div>
            <ArrowUpRight className="w-4 h-4 text-yellow-300 shrink-0 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </Link>

          {/* Tombol Geser Slide Kiri / Kanan */}
          {shuffledProducts.length > 1 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous slide"
                className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md border border-white/20 flex items-center justify-center transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next slide"
                className="w-8 h-8 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md border border-white/20 flex items-center justify-center transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
