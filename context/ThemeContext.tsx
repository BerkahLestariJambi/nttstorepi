'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

export type CulturalThemeId =
  | 'ntt-marun'
  | 'ntt-indigo'
  | 'ntt-terakota'
  | 'batik-parang'
  | 'batik-kawung';

export interface CulturalThemeOption {
  id: CulturalThemeId;
  category: 'Motif Tenun NTT' | 'Motif Batik Nasional';
  name: string;
  subtitle: string;
  baseBg: string;
  accentHex: string;
  swatchColors: [string, string, string];
}

export const CULTURAL_THEMES: CulturalThemeOption[] = [
  {
    id: 'ntt-marun',
    category: 'Motif Tenun NTT',
    name: 'Tenun Kaif Timor',
    subtitle: 'Merah Marun, Emas & Hitam Soga',
    baseBg: '#23100b',
    accentHex: '#f59e0b',
    swatchColors: ['#2c110b', '#b91c1c', '#fbbf24'],
  },
  {
    id: 'ntt-indigo',
    category: 'Motif Tenun NTT',
    name: 'Tenun Nila Sumba',
    subtitle: 'Biru Indigo Tua, Putih Gading & Perak',
    baseBg: '#0b1628',
    accentHex: '#38bdf8',
    swatchColors: ['#0f213d', '#1d4ed8', '#e0f2fe'],
  },
  {
    id: 'ntt-terakota',
    category: 'Motif Tenun NTT',
    name: 'Tenun Kelimutu Flores',
    subtitle: 'Terakota Hangat, Kunyit & Hijau Lumut',
    baseBg: '#261409',
    accentHex: '#fb923c',
    swatchColors: ['#361b0c', '#c2410c', '#facc15'],
  },
  {
    id: 'batik-parang',
    category: 'Motif Batik Nasional',
    name: 'Batik Parang Klasik',
    subtitle: 'Cokelat Soga Keraton & Krem Gading',
    baseBg: '#21150c',
    accentHex: '#eab308',
    swatchColors: ['#2e1d10', '#854d0e', '#fef3c7'],
  },
  {
    id: 'batik-kawung',
    category: 'Motif Batik Nasional',
    name: 'Batik Kawung Kencana',
    subtitle: 'Hitam Legam, Emas & Cokelat Tua',
    baseBg: '#171412',
    accentHex: '#fbbf24',
    swatchColors: ['#1c1917', '#78350f', '#fde047'],
  },
];

interface ThemeContextType {
  themeId: CulturalThemeId;
  currentTheme: CulturalThemeOption;
  setThemeId: (id: CulturalThemeId) => void;
}

const STORAGE_KEY = 'nttstorepi_cultural_theme';

const ThemeContext = createContext<ThemeContextType>({
  themeId: 'ntt-marun',
  currentTheme: CULTURAL_THEMES[0],
  setThemeId: () => {},
});

export function CulturalThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeIdState] = useState<CulturalThemeId>('ntt-marun');

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as CulturalThemeId | null;
      if (saved && CULTURAL_THEMES.some((item) => item.id === saved)) {
        setThemeIdState(saved);
      }
    } catch {
      // Abaikan jika storage tidak tersedia
    }
  }, []);

  const setThemeId = (id: CulturalThemeId) => {
    setThemeIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // Abaikan jika storage penuh/diblokir
    }
  };

  const currentTheme =
    CULTURAL_THEMES.find((item) => item.id === themeId) || CULTURAL_THEMES[0];

  return (
    <ThemeContext.Provider value={{ themeId, currentTheme, setThemeId }}>
      {children}
    </ThemeContext.Provider>
  );
}

export const useCulturalTheme = () => useContext(ThemeContext);
