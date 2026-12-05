'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { authService } from '@/services/authService';

export default function AuthCallbackPage() {
  const router = useRouter();
  const { setPiUser } = useCart();
  const isProcessed = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isProcessed.current) return;

    const handleCallback = async () => {
      isProcessed.current = true;

      try {
        // 1. Ekstrak Hash / Query params dari URL
        const hash = window.location.hash || window.location.search;
        const cleanHash = hash.replace(/^[#?]/, '');
        const params = new URLSearchParams(cleanHash);

        const accessToken = params.get('access_token');
        const state = params.get('state');
        const savedState = sessionStorage.getItem('pi_oauth_state');

        sessionStorage.removeItem('pi_oauth_state');

        if (savedState && state && state !== savedState) {
          console.warn('CSRF State mismatch warning');
        }

        if (!accessToken) {
          router.replace('/');
          return;
        }

        let userData: any = null;
        let sanctumToken: string | null = null;

        // 2. Hubungkan Access Token Pi ke Backend Laravel Sanctum
        try {
          const res = await authService.loginWithPi(accessToken);
          sanctumToken = res.access_token || res.token || null;
          userData = res.user || res.data?.user || null;

          if (sanctumToken) {
            localStorage.setItem('nttstorepi_token', sanctumToken);
          }
        } catch (backendErr: any) {
          console.error('Sync backend Laravel gagal:', backendErr);

          // Cadangan: ambil langsung username asli dari Pi Platform API /v2/me
          try {
            const piMeRes = await fetch('https://api.minepi.com/v2/me', {
              headers: { Authorization: `Bearer ${accessToken}` },
            });
            if (piMeRes.ok) {
              userData = await piMeRes.json();
            }
          } catch (piErr) {
            console.error('Gagal mengambil /v2/me dari Pi API:', piErr);
          }
        }

        const username = userData?.username || params.get('username');
        const uid = userData?.pi_uid || userData?.uid || '';

        // Jangan biarkan masuk sebagai akun dummy @PiUser jika username asli gagal didapatkan
        if (!username || username === 'PiUser') {
          setErrorMsg('Gagal memverifikasi akun Pi dengan server. Pastikan koneksi API backend aktif.');
          setTimeout(() => router.replace('/'), 2500);
          return;
        }

        // 3. Simpan data user asli ke CartContext
        setPiUser({
          username: username,
          accessToken: accessToken,
          uid: uid,
        });

        setTimeout(() => {
          router.replace('/');
        }, 300);
      } catch (err: any) {
        console.error('Fatal Callback Error:', err);
        router.replace('/');
      }
    };

    handleCallback();
  }, [router, setPiUser]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="text-center p-8 bg-white border border-gray-100 rounded-3xl shadow-sm max-w-sm w-full">
        {errorMsg ? (
          <>
            <h2 className="text-lg font-bold text-red-600">Login Gagal</h2>
            <p className="text-xs text-gray-600 mt-2">{errorMsg}</p>
          </>
        ) : (
          <>
            <div className="w-12 h-12 border-4 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <h2 className="text-lg font-bold text-gray-900">Memproses Login Pi...</h2>
            <p className="text-xs text-gray-500 mt-1">Menghubungkan akun Anda ke NTTStorePi</p>
          </>
        )}
      </div>
    </div>
  );
          }
        
