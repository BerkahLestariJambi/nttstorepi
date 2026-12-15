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
    <div className="relative min-h-screen space-y-8 pb-24 text-amber-50">
      {/* Lapisan Latar Motif Kain Tenun NTT yang Menyatu Penuh dengan Navbar & BottomNav */}
      <div
        aria-hidden="true"
        className="fixed inset-0 -z-10 pointer-events-none bg-[#23100b]"
      >
        <svg
          className="w-full h-full opacity-95"
          xmlns="http://www.w3.org/2000/svg"
          width="100%"
          height="100%"
        >
          <defs>
            <pattern
              id="ntt-tenun-seamless-pattern"
              x="0"
              y="0"
              width="64"
              height="64"
              patternUnits="userSpaceOnUse"
            >
              {/* Warna Dasar Benang Tenun Identik dengan Navbar & BottomNav */}
              <rect width="64" height="64" fill="#2c110b" />

              {/* Garis Lajur Pakan Horizontal Tipis Khas Tenun */}
              <line x1="0" y1="4" x2="64" y2="4" stroke="#7c2d12" strokeWidth="1.5" />
              <line
                x1="0"
                y1="8"
                x2="64"
                y2="8"
                stroke="#d97706"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
              <line
                x1="0"
                y1="56"
                x2="64"
                y2="56"
                stroke="#d97706"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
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

              {/* Ornamen Kait Samping */}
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
          <rect width="100%" height="100%" fill="url(#ntt-tenun-seamless-pattern)" />
        </svg>

        {/* Overlay Gelap Halus agar Kartu Produk Putih & Judul Tetap Kontras */}
        <div className="absolute inset-0 bg-black/45" />
      </div>

      {/* Hero Banner Murni Video-Style Product Slider (sudah memuat FlashSaleBanner statis di dalamnya) */}
      <HeroProductShowcase products={showcaseProducts} />

      {/* Katalog Produk Unggulan */}
      <section className="relative z-10">
        <div className="flex items-center gap-2.5 mb-6">
          <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-yellow-300 to-amber-500" />
          <h2 className="text-xl sm:text-2xl font-extrabold text-yellow-300 tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
            {t('featuredProducts')}
          </h2>
        </div>
        <ProductGrid />
      </section>
    </div>
  );
}
