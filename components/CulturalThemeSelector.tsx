'use client';

import React, { useState } from 'react';
import { Palette, Check, ChevronRight } from 'lucide-react';
import { CULTURAL_THEMES, useCulturalTheme } from '@/context/ThemeContext';
import NttTenunBackground from '@/components/NttTenunBackground';

export default function CulturalThemeSelector() {
  const { themeId, currentTheme, setThemeId } = useCulturalTheme();
  const [isOpen, setIsOpen] = useState(false);

  const nttThemes = CULTURAL_THEMES.filter((t) => t.category === 'Motif Tenun NTT');
  const batikThemes = CULTURAL_THEMES.filter((t) => t.category === 'Motif Batik Nasional');

  const renderGroup = (title: string, items: typeof CULTURAL_THEMES) => (
    <div className="space-y-2">
      <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800">
        {title}
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {items.map((item) => {
          const isSelected = item.id === themeId;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setThemeId(item.id)}
              className={`relative overflow-hidden rounded-xl p-3 text-left border-2 transition cursor-pointer flex items-center justify-between gap-2.5 ${
                isSelected
                  ? 'border-amber-500 ring-2 ring-amber-300 shadow-sm'
                  : 'border-gray-200 hover:border-amber-300'
              }`}
            >
              <NttTenunBackground
                variant="section"
                previewThemeId={item.id}
                overlayClassName="bg-black/40"
              />

              <div className="relative z-10 min-w-0">
                <div className="flex items-center gap-1.5">
                  {item.swatchColors.map((hex, i) => (
                    <span
                      key={i}
                      style={{ backgroundColor: hex }}
                      className="w-2.5 h-2.5 rounded-full border border-white/70 shrink-0"
                    />
                  ))}
                  <p className="text-xs font-extrabold text-yellow-200 truncate drop-shadow">
                    {item.name}
                  </p>
                </div>
                <p className="text-[10px] text-amber-100/90 truncate mt-0.5 drop-shadow">
                  {item.subtitle}
                </p>
              </div>

              <div className="relative z-10 shrink-0">
                {isSelected ? (
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-red-950 flex items-center justify-center shadow">
                    <Check className="w-3 h-3 stroke-[3px]" />
                  </span>
                ) : (
                  <span className="w-5 h-5 rounded-full border border-white/40 bg-black/30 block" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden transition">
      {/* Baris Menu Utama (Gaya Identik dengan Menu Chat, Order, Alamat) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition text-left cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Palette className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-gray-900">Tema Latar Nusantara</p>
            <p className="text-xs text-gray-500 truncate">
              {currentTheme.name} ({currentTheme.category})
            </p>
          </div>
        </div>

        <ChevronRight
          className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-90 text-amber-600' : ''
          }`}
        />
      </button>

      {/* Isi Collapse: Muncul saat diklik, tersembunyi saat diklik lagi */}
      {isOpen && (
        <div className="px-4 pb-4 pt-3 border-t border-gray-100 space-y-3.5 bg-gray-50/50">
          {renderGroup('3 Warna Motif Tenun NTT', nttThemes)}
          {renderGroup('2 Motif Batik Nasional', batikThemes)}
        </div>
      )}
    </div>
  );
}
