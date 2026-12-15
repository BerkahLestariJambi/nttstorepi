'use client';

import { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useLanguage, Language } from '@/context/LanguageContext';

const LANGUAGES: { code: Language; label: string; short: string; flag: string }[] = [
  { code: 'id', label: 'Bahasa Indonesia', short: 'ID', flag: '🇮🇩' },
  { code: 'en', label: 'English', short: 'EN', flag: '🇺🇸' },
  { code: 'zh', label: '中文 (Mandarin)', short: 'ZH', flag: '🇨🇳' },
  { code: 'es', label: 'Español', short: 'ES', flag: '🇪🇸' },
  { code: 'vi', label: 'Tiếng Việt', short: 'VI', flag: '🇻🇳' },
];

export default function LanguageSwitcher() {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const [isMobileDevice, setIsMobileDevice] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Deteksi otomatis apakah dibuka di HP (UserAgent Mobile atau layar kecil < 640px)
  useEffect(() => {
    const checkDevice = () => {
      if (typeof window === 'undefined') return;
      const ua = navigator.userAgent || '';
      const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        ua
      );
      const isSmallScreen = window.innerWidth < 640;
      setIsMobileDevice(isMobileUA || isSmallScreen);
    };

    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  // Tutup dropdown saat klik/sentuh di luar area tombol bahasa
  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const currentLang =
    LANGUAGES.find((item) => item.code === language) || LANGUAGES[0];

  return (
    <div ref={dropdownRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`Pilih Bahasa (${currentLang.label})`}
        aria-expanded={open}
        title={currentLang.label}
        className={`flex items-center justify-center rounded-full border border-amber-300/80 bg-amber-950/85 hover:bg-amber-900 text-yellow-200 transition shadow-sm cursor-pointer ${
          isMobileDevice
            ? 'w-8 h-8 p-0'
            : 'gap-1.5 px-2.5 py-1.5 text-xs font-bold'
        }`}
      >
        <Globe className="w-4 h-4 text-yellow-300 shrink-0" />

        {/* Tampilkan kode bahasa & panah hanya jika bukan di HP */}
        {!isMobileDevice && (
          <>
            <span>{currentLang.short}</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-amber-200 transition-transform duration-200 ${
                open ? 'rotate-180' : ''
              }`}
            />
          </>
        )}
      </button>

      {/* Dropdown List Pilihan Bahasa saat Globe Diklik */}
      {open && (
        <div className="absolute right-0 mt-2 w-48 bg-white border border-amber-200 rounded-2xl shadow-2xl overflow-hidden z-[70] py-1.5 animate-fadeIn">
          <div className="px-3 py-1.5 border-b border-gray-100">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-800">
              Pilih Bahasa / Language
            </p>
          </div>

          <div className="py-1">
            {LANGUAGES.map((item) => {
              const isSelected = item.code === language;
              return (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setLanguage(item.code);
                    setOpen(false);
                  }}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between transition cursor-pointer ${
                    isSelected
                      ? 'bg-amber-50 text-amber-900 font-extrabold'
                      : 'text-gray-700 hover:bg-gray-50 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="text-sm leading-none">{item.flag}</span>
                    <span>{item.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
