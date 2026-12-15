import '@/app/globals.css';
import Script from 'next/script';
import Navbar from '@/components/layout/Navbar';
import BottomNav from '@/components/BottomNav';
import NttTenunBackground from '@/components/NttTenunBackground';
import { CartProvider } from '@/context/CartContext';
import { LanguageProvider } from '@/context/LanguageContext';
import { CulturalThemeProvider } from '@/context/ThemeContext';
import logoNtt from './logonttstorepi.ico';

export const metadata = {
  title: 'NTTStorePi - Toko Online Khas NTT',
  description: 'Belanja Tenun Ikat & Kopi Flores dengan Pi Coin',
  icons: {
    icon: logoNtt.src,
    shortcut: logoNtt.src,
    apple: logoNtt.src,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        {/* Mengisi Script Pi SDK secara global */}
        <Script
          src="https://sdk.minepi.com/pi-sdk.js"
          strategy="beforeInteractive"
        />
      </head>
      <body className="bg-[#23100b] text-amber-50 font-sans min-h-screen flex flex-col antialiased pb-24 md:pb-0 relative">
        <CulturalThemeProvider>
          <LanguageProvider>
            <CartProvider>
              {/* Latar Belakang Motif Budaya Dinamis (3 Tenun NTT + 2 Batik Nasional) */}
              <NttTenunBackground variant="page" />

              {/* Header & Menu Utama */}
              <Navbar />

              {/* Main Content Area */}
              <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
                {children}
              </main>

              {/* Footer Menyatu dengan Latar Budaya */}
              <footer className="relative z-10 border-t border-amber-400/25 bg-black/35 backdrop-blur-xs py-6 text-center text-xs text-amber-100/80">
                <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <p>© {new Date().getFullYear()} NTTStorePi. Powered by Pi Network.</p>
                  <div className="flex gap-4 text-amber-200/90 font-medium">
                    <span>Tenun Ikat</span>
                    <span>•</span>
                    <span>Kopi Flores</span>
                    <span>•</span>
                    <span>Hasil Alam NTT</span>
                  </div>
                </div>
              </footer>

              {/* Mobile Bottom Navigation */}
              <BottomNav />
            </CartProvider>
          </LanguageProvider>
        </CulturalThemeProvider>
      </body>
    </html>
  );
}
