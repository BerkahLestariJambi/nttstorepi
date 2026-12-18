'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { orderService, CheckoutInput } from '@/services/orderService';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import { Loader2, CreditCard } from 'lucide-react';
import Swal from 'sweetalert2';

interface CheckoutButtonProps {
  checkoutData: CheckoutInput;
  onSuccess?: () => Promise<void> | void;
}

export default function CheckoutButton({ checkoutData, onSuccess }: CheckoutButtonProps) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { t } = useLanguage();
  const { removeFromCart, fetchCart } = useCart();

  const isOfficialPiBrowser = (): boolean => {
    if (typeof window === 'undefined') return false;
    const ua = window.navigator.userAgent || '';
    return /PiBrowser/i.test(ua);
  };

  const showPiBrowserWarning = async () => {
    const currentUrl = window.location.href;
    const piDeepLink = currentUrl.replace(/^https?:\/\//i, 'pi://');
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=10&data=${encodeURIComponent(
      piDeepLink
    )}`;

    const title = t('openOfficialPiBrowserTitle') || 'Buka di Pi Browser Resmi';
    const message =
      t('mustOpenInPiBrowserText') ||
      'Anda harus buka link Aplikasi ini di Pi Browser resmi Pi Network Untuk bertransaksi.';

    const result = await Swal.fire({
      title,
      html: `
        <p style="font-size: 13px; color: #4b5563; margin-bottom: 14px;">
          ${message}
        </p>
        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; background: #fffbeb; border: 1px solid #fde68a; border-radius: 16px; padding: 14px;">
          <img
            src="${qrImageUrl}"
            alt="QR Code Pi Browser Checkout"
            width="200"
            height="200"
            style="border-radius: 12px; background: #ffffff; padding: 6px; box-shadow: 0 2px 8px rgba(0,0,0,0.06);"
          />
          <span style="margin-top: 10px; font-size: 11px; font-weight: 700; color: #b45309;">
            Scan QR Code ini untuk membuka langsung di Pi Browser
          </span>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: t('openInPiBrowserBtn') || 'Buka di Pi Browser',
      cancelButtonText: t('cancel') || 'Batal',
      confirmButtonColor: '#f59e0b',
    });

    if (result.isConfirmed) {
      window.location.href = piDeepLink;
    }
  };

  const syncCartAndStockAfterPayment = async () => {
    try {
      const purchasedItems = Array.isArray((checkoutData as any)?.items)
        ? (checkoutData as any).items
        : (checkoutData as any)?.product_id
        ? [
            {
              product_id: (checkoutData as any).product_id,
              quantity: Number((checkoutData as any).quantity || 1),
            },
          ]
        : [];

      if (onSuccess) {
        await onSuccess();
      } else {
        for (const item of purchasedItems) {
          if (item?.product_id) {
            removeFromCart(item.product_id);
          }
        }
        await fetchCart();

        if (typeof window !== 'undefined' && purchasedItems.length > 0) {
          window.dispatchEvent(
            new CustomEvent('nttstorepi:stock-updated', {
              detail: purchasedItems.map((i: any) => ({
                product_id: Number(i.product_id),
                quantity: Number(i.quantity || 1),
              })),
            })
          );
        }
      }
    } catch (syncErr) {
      console.warn('Gagal sinkronisasi keranjang/stok setelah pembayaran:', syncErr);
    }
  };

  const processCheckout = async () => {
    if (!isOfficialPiBrowser()) {
      await showPiBrowserWarning();
      return;
    }

    setLoading(true);
    let createdOrderId: string | number | null = null;

    try {
      const Pi = (window as any).Pi;
      if (!Pi) {
        throw new Error('Pi SDK tidak terdeteksi. Pastikan Anda menggunakan Pi Browser versi terbaru.');
      }

      try {
        await Pi.init({ version: '2.0', sandbox: false });
      } catch (initErr) {
        console.warn('Pi SDK init warning:', initErr);
      }

      // 1. Kirim data checkout ke Laravel Backend (/api/orders)
      const rawRes: any = await orderService.createOrder(checkoutData);

      const res = rawRes?.data || rawRes;
      const orderData = res?.order || res?.data || res;

      const orderId = orderData?.id || orderData?.order_id || res?.order_id;
      const checkoutGroupId =
        res?.checkout_group_id || rawRes?.checkout_group_id || orderData?.checkout_group_id || null;
      const ordersCount = Number(res?.orders_count || rawRes?.orders_count || 1);
      createdOrderId = orderId;

      // Prioritaskan grand_total_pi (total gabungan seluruh toko + seluruh ongkir)
      const totalPi =
        res?.grand_total_pi ||
        rawRes?.grand_total_pi ||
        res?.total_pi ||
        rawRes?.total_pi ||
        orderData?.total_pi ||
        orderData?.total_amount_pi ||
        res?.total_amount_pi ||
        (checkoutData as any)?.grand_total_pi ||
        checkoutData.shipping_fee_pi ||
        0;

      const memo =
        res?.memo ||
        (checkoutGroupId && ordersCount > 1
          ? `${t('paymentOrderMemo')} #${checkoutGroupId} (${ordersCount} Toko)`
          : `${t('paymentOrderMemo')} #${orderId || 'NTTStore'}`);

      if (!orderId) {
        throw new Error(res?.message || t('createOrderFailedError'));
      }

      // 2. Authenticate Pi Network SDK dengan Scope 'payments'
      try {
        const scopes = ['username', 'payments', 'wallet_address'];
        const onIncompletePaymentFound = (payment: any) => {
          console.log('Incomplete payment found:', payment);
        };
        await Pi.authenticate(scopes, onIncompletePaymentFound);
      } catch (authErr: any) {
        console.error('Pi Authenticate Error:', authErr);
        throw new Error(authErr?.message || 'Gagal autentikasi Pi Wallet di Pi Browser.');
      }

      const paymentData = {
        amount: Number(totalPi),
        memo: memo,
        metadata: {
          orderId: orderId,
          checkoutGroupId: checkoutGroupId,
          ordersCount: ordersCount,
        },
      };

      const paymentCallbacks = {
        onReadyForServerApproval: async (paymentId: string) => {
          try {
            await orderService.approvePayment(paymentId, orderId);
          } catch (approvalErr: any) {
            console.error('Approval Error:', approvalErr);
          }
        },
        onReadyForServerCompletion: async (paymentId: string, txid: string) => {
          try {
            await orderService.completePayment(paymentId, txid, orderId);
            await syncCartAndStockAfterPayment();

            Swal.fire({
              title: t('successTitle'),
              text: t('piPaymentSuccessText'),
              icon: 'success',
              confirmButtonColor: '#f59e0b',
            }).then(() => {
              setLoading(false);
              router.push('/orders');
            });
          } catch (completionErr: any) {
            console.error('Completion Error:', completionErr);
            setLoading(false);
          }
        },
        onCancel: async (paymentId?: string) => {
          try {
            if (createdOrderId) {
              await orderService.cancelOrder(createdOrderId, paymentId);
            }
          } catch (cancelErr) {
            console.error('Gagal membatalkan & menghapus order di server:', cancelErr);
          } finally {
            Swal.fire(t('paymentCancelledTitle'), t('paymentCancelledText'), 'info');
            setLoading(false);
          }
        },
        onError: async (error: Error) => {
          try {
            if (createdOrderId) {
              await orderService.cancelOrder(createdOrderId);
            }
          } catch (cancelErr) {
            console.error('Gagal membatalkan order saat SDK error:', cancelErr);
          }
          Swal.fire(t('piSdkErrorTitle'), error.message || t('piPaymentFailedFallback'), 'error');
          setLoading(false);
        },
      };

      // 3. Eksekusi Pembayaran via Pi SDK
      Pi.createPayment(paymentData, paymentCallbacks);
    } catch (err: any) {
      console.error('Checkout Detail Error:', err);

      if (createdOrderId) {
        orderService.cancelOrder(createdOrderId).catch(() => {});
      }

      const errorMessage =
        err?.message ||
        err?.data?.message ||
        t('backendConnectionFailedError');

      Swal.fire(t('checkoutFailedTitle'), errorMessage, 'error');
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={processCheckout}
      disabled={loading}
      className="w-full bg-amber-500 hover:bg-amber-600 text-white font-extrabold py-3.5 px-6 rounded-2xl shadow-lg transition flex items-center justify-center gap-2 text-xs disabled:opacity-50"
    >
      {loading ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{t('connectingToPiSdk')}</span>
        </>
      ) : (
        <>
          <CreditCard className="w-4 h-4" />
          <span>{t('payNowViaPiBrowser')}</span>
        </>
      )}
    </button>
  );
}
