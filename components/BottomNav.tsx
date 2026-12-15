'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, ClipboardList, Store, ShoppingBag, User } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';

export default function BottomNav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const { cart, totalItems } = useCart();

  const isActive = (path: string) => {
    if (path === '/') return pathname === '/';
    return pathname.startsWith(path);
  };

  // Hitung badge keranjang dari CartContext
  const itemBadgeCount = typeof totalItems === 'number'
    ? totalItems
    : (Array.isArray(cart) ? cart.reduce((acc, item) => acc + (item.quantity || 0), 0) : 0);

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t-2 border-amber-400/80 shadow-[0_-6px_24px_rgba(28,12,8,0.35)] bg-[#23100b] overflow-visible">
      {/* Lapisan Motif Kain Tenun Ikat Khas NTT (SVG Geometris Kaif & Belah Ketupat) */}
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
              id="ntt-tenun-pattern"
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
          <rect width="100%" height="100%" fill="url(#ntt-tenun-pattern)" />
        </svg>

        {/* Overlay Gradien Tipis agar Ikon & Teks Menu Tetap Tajam Terbaca */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/35 to-black/45" />
      </div>

      {/* Daftar Menu Navigasi */}
      <div className="max-w-lg mx-auto px-2 h-16 flex items-center justify-around relative z-10">
        {/* 1. Menu Home */}
        <Link
          href="/"
          className={`flex flex-col items-center justify-center w-14 h-full transition ${
            isActive('/')
              ? 'text-yellow-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
              : 'text-amber-100/80 hover:text-white'
          }`}
        >
          <Home className={`w-5 h-5 ${isActive('/') ? 'stroke-[2.5px]' : 'stroke-2'}`} />
          <span className="text-[10px] font-bold mt-1 tracking-wide">{t('navHome')}</span>
        </Link>

        {/* 2. Menu Order */}
        <Link
          href="/orders"
          className={`flex flex-col items-center justify-center w-14 h-full transition ${
            isActive('/orders')
              ? 'text-yellow-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
              : 'text-amber-100/80 hover:text-white'
          }`}
        >
          <ClipboardList
            className={`w-5 h-5 ${isActive('/orders') ? 'stroke-[2.5px]' : 'stroke-2'}`}
          />
          <span className="text-[10px] font-bold mt-1 tracking-wide">{t('navOrders')}</span>
        </Link>

        {/* 3. Menu Store (Tengah - Daftar Toko Terdaftar) */}
        <div className="relative -top-5 flex flex-col items-center">
          <Link
            href="/stores"
            aria-label={t('storeDirectoryTitle')}
            className={`w-14 h-14 rounded-full flex items-center justify-center shadow-xl border-[3px] border-amber-300 transition transform active:scale-95 ${
              isActive('/stores')
                ? 'bg-gradient-to-tr from-red-800 via-red-700 to-amber-600 text-yellow-200 shadow-amber-900/60'
                : 'bg-gradient-to-tr from-amber-600 via-amber-500 to-yellow-400 text-red-950 shadow-black/50 hover:from-amber-500 hover:to-yellow-300'
            }`}
          >
            <Store className="w-6 h-6 stroke-[2.3px]" />
          </Link>
          <span
            className={`text-[10px] font-extrabold mt-1 tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
              isActive('/stores') ? 'text-yellow-300' : 'text-amber-200'
            }`}
          >
            {t('navStores')}
          </span>
        </div>

        {/* 4. Menu Cart (Pindahan dari Header Kanan Atas) */}
        <Link
          href="/cart"
          className={`relative flex flex-col items-center justify-center w-14 h-full transition ${
            isActive('/cart')
              ? 'text-yellow-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
              : 'text-amber-100/80 hover:text-white'
          }`}
        >
          <div className="relative">
            <ShoppingBag
              className={`w-5 h-5 ${isActive('/cart') ? 'stroke-[2.5px]' : 'stroke-2'}`}
            />
            {itemBadgeCount > 0 && (
              <span className="absolute -top-1.5 -right-2 bg-red-600 border border-amber-300 text-white text-[9px] font-extrabold rounded-full min-w-[16px] h-4 px-1 flex items-center justify-center shadow">
                {itemBadgeCount}
              </span>
            )}
          </div>
          <span className="text-[10px] font-bold mt-1 tracking-wide">{t('navCart')}</span>
        </Link>

        {/* 5. Menu Account (Berisi Chat di dalamnya) */}
        <Link
          href="/account"
          className={`flex flex-col items-center justify-center w-14 h-full transition ${
            isActive('/account') || isActive('/chat')
              ? 'text-yellow-300 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]'
              : 'text-amber-100/80 hover:text-white'
          }`}
        >
          <User
            className={`w-5 h-5 ${
              isActive('/account') || isActive('/chat') ? 'stroke-[2.5px]' : 'stroke-2'
            }`}
          />
          <span className="text-[10px] font-bold mt-1 tracking-wide">{t('navProfile')}</span>
        </Link>
      </div>
    </nav>
  );
}
