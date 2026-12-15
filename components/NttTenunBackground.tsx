'use client';

import React, { useId } from 'react';
import { useCulturalTheme, CulturalThemeId } from '@/context/ThemeContext';

interface NttTenunBackgroundProps {
  variant?: 'page' | 'section';
  overlayClassName?: string;
  className?: string;
  /** Opsional: paksa tema tertentu untuk preview */
  previewThemeId?: CulturalThemeId;
}

export default function NttTenunBackground({
  variant = 'page',
  overlayClassName = 'bg-black/45',
  className = '',
  previewThemeId,
}: NttTenunBackgroundProps) {
  const { themeId, currentTheme } = useCulturalTheme();
  const activeId = previewThemeId || themeId;

  const uniqueId = useId().replace(/:/g, '');
  const patternId = `cultural-pattern-${activeId}-${uniqueId}`;

  const wrapperPosition =
    variant === 'page'
      ? 'fixed inset-0 -z-10 pointer-events-none transition-colors duration-300'
      : 'absolute inset-0 pointer-events-none overflow-hidden transition-colors duration-300';

  const renderPatternDefinition = () => {
    // 1. TENUN KAIF TIMOR (Marun & Emas)
    if (activeId === 'ntt-marun') {
      return (
        <pattern id={patternId} x="0" y="0" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="#2c110b" />
          <line x1="0" y1="4" x2="64" y2="4" stroke="#7c2d12" strokeWidth="1.5" />
          <line x1="0" y1="8" x2="64" y2="8" stroke="#d97706" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="0" y1="56" x2="64" y2="56" stroke="#d97706" strokeWidth="1" strokeDasharray="3 3" />
          <line x1="0" y1="60" x2="64" y2="60" stroke="#7c2d12" strokeWidth="1.5" />
          <polygon points="32,12 52,32 32,52 12,32" fill="none" stroke="#b91c1c" strokeWidth="3" />
          <polygon points="32,17 47,32 32,47 17,32" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
          <polygon points="32,24 40,32 32,40 24,32" fill="#991b1b" stroke="#fef3c7" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="2.2" fill="#fbbf24" />
          <polyline points="0,20 8,32 0,44" fill="none" stroke="#ea580c" strokeWidth="1.8" />
          <polyline points="64,20 56,32 64,44" fill="none" stroke="#ea580c" strokeWidth="1.8" />
          <circle cx="12" cy="14" r="1.2" fill="#fde68a" opacity="0.8" />
          <circle cx="52" cy="14" r="1.2" fill="#fde68a" opacity="0.8" />
          <circle cx="12" cy="50" r="1.2" fill="#fde68a" opacity="0.8" />
          <circle cx="52" cy="50" r="1.2" fill="#fde68a" opacity="0.8" />
        </pattern>
      );
    }

    // 2. TENUN NILA SUMBA (Biru Indigo & Putih Gading)
    if (activeId === 'ntt-indigo') {
      return (
        <pattern id={patternId} x="0" y="0" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="#0f213d" />
          <line x1="0" y1="5" x2="64" y2="5" stroke="#1e40af" strokeWidth="1.5" />
          <line x1="0" y1="9" x2="64" y2="9" stroke="#7dd3fc" strokeWidth="1" strokeDasharray="2 4" />
          <line x1="0" y1="55" x2="64" y2="55" stroke="#7dd3fc" strokeWidth="1" strokeDasharray="2 4" />
          <line x1="0" y1="59" x2="64" y2="59" stroke="#1e40af" strokeWidth="1.5" />
          {/* Motif Kaliuda / Bintang Tenun Sumba */}
          <polygon points="32,10 54,32 32,54 10,32" fill="none" stroke="#2563eb" strokeWidth="2.8" />
          <polygon points="32,16 48,32 32,48 16,32" fill="none" stroke="#bae6fd" strokeWidth="1.4" />
          <polygon points="32,23 41,32 32,41 23,32" fill="#1d4ed8" stroke="#f0f9ff" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="2.2" fill="#38bdf8" />
          <path d="M 6 24 L 14 32 L 6 40" fill="none" stroke="#60a5fa" strokeWidth="1.5" />
          <path d="M 58 24 L 50 32 L 58 40" fill="none" stroke="#60a5fa" strokeWidth="1.5" />
        </pattern>
      );
    }

    // 3. TENUN KELIMUTU FLORES (Terakota Soga, Kunyit & Lumut)
    if (activeId === 'ntt-terakota') {
      return (
        <pattern id={patternId} x="0" y="0" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="#32180a" />
          <line x1="0" y1="4" x2="64" y2="4" stroke="#9a3412" strokeWidth="2" />
          <line x1="0" y1="8" x2="64" y2="8" stroke="#65a30d" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1="0" y1="56" x2="64" y2="56" stroke="#65a30d" strokeWidth="1.2" strokeDasharray="4 3" />
          <line x1="0" y1="60" x2="64" y2="60" stroke="#9a3412" strokeWidth="2" />
          {/* Motif Mata Kelimutu & Zigzag Flores */}
          <polyline points="0,18 16,32 32,18 48,32 64,18" fill="none" stroke="#ea580c" strokeWidth="2.2" />
          <polyline points="0,46 16,32 32,46 48,32 64,46" fill="none" stroke="#facc15" strokeWidth="1.5" />
          <polygon points="32,22 42,32 32,42 22,32" fill="#9a3412" stroke="#fef08a" strokeWidth="1.2" />
          <circle cx="16" cy="32" r="2.2" fill="#84cc16" />
          <circle cx="48" cy="32" r="2.2" fill="#84cc16" />
        </pattern>
      );
    }

    // 4. BATIK PARANG KLASIK (Gelombang Diagonal Soga & Krem)
    if (activeId === 'batik-parang') {
      return (
        <pattern id={patternId} x="0" y="0" width="64" height="64" patternUnits="userSpaceOnUse">
          <rect width="64" height="64" fill="#2b1b0e" />
          {/* Gelombang Diagonal Parang */}
          <path
            d="M -16 48 Q 0 16, 16 32 T 48 16 T 80 0"
            fill="none"
            stroke="#a16207"
            strokeWidth="4"
          />
          <path
            d="M -16 48 Q 0 16, 16 32 T 48 16 T 80 0"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="1.2"
            strokeDasharray="6 4"
          />
          <path
            d="M -16 80 Q 0 48, 16 64 T 48 48 T 80 32"
            fill="none"
            stroke="#a16207"
            strokeWidth="4"
          />
          <path
            d="M -16 80 Q 0 48, 16 64 T 48 48 T 80 32"
            fill="none"
            stroke="#fef3c7"
            strokeWidth="1.2"
            strokeDasharray="6 4"
          />
          {/* Ornamen Mlinjon (Belah Ketupat Pemisah Parang) */}
          <polygon points="16,12 21,17 16,22 11,17" fill="#eab308" opacity="0.85" />
          <polygon points="48,44 53,49 48,54 43,49" fill="#eab308" opacity="0.85" />
        </pattern>
      );
    }

    // 5. BATIK KAWUNG KENCANA (Empat Kelopak Geometris Klasik)
    return (
      <pattern id={patternId} x="0" y="0" width="64" height="64" patternUnits="userSpaceOnUse">
        <rect width="64" height="64" fill="#1c1917" />
        {/* 4 Kelopak Oval Kawung */}
        <ellipse cx="32" cy="18" rx="7" ry="12" fill="none" stroke="#d97706" strokeWidth="2" />
        <ellipse cx="32" cy="46" rx="7" ry="12" fill="none" stroke="#d97706" strokeWidth="2" />
        <ellipse cx="18" cy="32" rx="12" ry="7" fill="none" stroke="#d97706" strokeWidth="2" />
        <ellipse cx="46" cy="32" rx="12" ry="7" fill="none" stroke="#d97706" strokeWidth="2" />
        {/* Titik Sari di Tiap Kelopak & Pusat */}
        <circle cx="32" cy="16" r="1.5" fill="#fde047" />
        <circle cx="32" cy="48" r="1.5" fill="#fde047" />
        <circle cx="16" cy="32" r="1.5" fill="#fde047" />
        <circle cx="48" cy="32" r="1.5" fill="#fde047" />
        <polygon points="32,27 37,32 32,37 27,32" fill="#92400e" stroke="#fef08a" strokeWidth="1" />
        {/* Sudut Kawung */}
        <circle cx="0" cy="0" r="8" fill="none" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="64" cy="0" r="8" fill="none" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="0" cy="64" r="8" fill="none" stroke="#78350f" strokeWidth="1.5" />
        <circle cx="64" cy="64" r="8" fill="none" stroke="#78350f" strokeWidth="1.5" />
      </pattern>
    );
  };

  return (
    <div
      aria-hidden="true"
      style={{ backgroundColor: currentTheme.baseBg }}
      className={`${wrapperPosition} ${className}`}
    >
      <svg
        className="w-full h-full opacity-95"
        xmlns="http://www.w3.org/2000/svg"
        width="100%"
        height="100%"
      >
        <defs>{renderPatternDefinition()}</defs>
        <rect width="100%" height="100%" fill={`url(#${patternId})`} />
      </svg>

      {overlayClassName && <div className={`absolute inset-0 ${overlayClassName}`} />}
    </div>
  );
}
