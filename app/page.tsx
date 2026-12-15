'use client';

import { useEffect, useState } from 'react';
import ProductGrid from '@/components/product/ProductGrid';
import HeroProductShowcase from '@/components/HeroProductShowcase';
import { useLanguage } from '@/context/LanguageContext';
import { productService } from '@/services/productService';

export default function HomePage() {
  const { t } = useLanguage();
  const [showcaseProducts, setShowcaseProducts] = useState<any[]>([]);

  // Ambil daftar produk untuk animasi showcase acak di Hero Banner
  useEffect(() => {
    productService
      .getProducts()
      .then((res: any) => {
        const productList = res?.data?.data || res?.data || res;
        setShowcaseProducts(Array.isArray(productList) ? productList : []);
      })
      .catch((err) => {
        console.error('Gagal memuat produk untuk Hero Showcase:', err);
      });
  }, []);

  return (
    <div className="relative min-h-screen space-y-8 pb-24">
      {/* Lapisan Latar Motif Kain Tenun NTT Transparan (Watermark Lembut) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none opacity-[0.07]"
      >
        <svg
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
          width="100%"
          height="100%"
        >
          <defs>
            <pattern
              id="ntt-tenun-bg-soft"
              x="0"
              y="0"
              width="96"
              height="96"
              patternUnits="userSpaceOnUse"
            >
              {/* Lajur Benang Pakan Tenun */}
              <line x1="0" y1="6" x2="96" y2="6" stroke="#7c2d12" strokeWidth="1.5" />
              <line x1="0" y1="12" x2="96" y2="12" stroke="#d97706" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="0" y1="84" x2="96" y2="84" stroke="#d97706" strokeWidth="1" strokeDasharray="4 4" />
              <line x1="0" y1="90" x2="96" y2="90" stroke="#7c2d12" strokeWidth="1.5" />

              {/* Motif Belah Ketupat Utama (Kaif Timor / Sumba) */}
              <polygon
                points="48,18 78,48 48,78 18,48"
                fill="none"
                stroke="#991b1b"
                strokeWidth="3"
              />
              <polygon
                points="48,26 70,48 48,70 26,48"
                fill="none"
                stroke="#b45309"
                strokeWidth="1.5"
              />
              {/* Inti Motif Tenun */}
              <polygon
                points="48,36 60,48 48,60 36,48"
                fill="#7c2d12"
                fillOpacity="0.35"
                stroke="#991b1b"
                strokeWidth="1.2"
              />
              <circle cx="48" cy="48" r="2.5" fill="#b45309" />

              {/* Ornamen Kait Samping */}
              <polyline
                points="0,30 12,48 0,66"
                fill="none"
                stroke="#9a3412"
                strokeWidth="2"
              />
              <polyline
                points="96,30 84,48 96,66"
                fill="none"
                stroke="#9a3412"
                strokeWidth="2"
              />

              {/* Titik-titik Sulaman Sudut */}
              <circle cx="18" cy="20" r="1.5" fill="#b45309" />
              <circle cx="78" cy="20" r="1.5" fill="#b45309" />
              <circle cx="18" cy="76" r="1.5" fill="#b45309" />
              <circle cx="78" cy="76" r="1.5" fill="#b45309" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#ntt-tenun-bg-soft)" />
        </svg>
      </div>

      {/* Hero Banner Murni Video-Style Product Slider (sudah memuat FlashSaleBanner statis di dalamnya) */}
      <HeroProductShowcase products={showcaseProducts} />

      {/* Katalog Produk Unggulan */}
      <section className="relative z-10">
        <h2 className="text-2xl font-bold mb-6 text-gray-900">{t('featuredProducts')}</h2>
        <ProductGrid />
      </section>
    </div>
  );
}
