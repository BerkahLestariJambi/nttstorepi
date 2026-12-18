'use client';

import { useState, useEffect, Suspense, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import CheckoutButton from '@/components/CheckoutButton';
import { productService, getEffectivePricePi } from '@/services/productService';
import { cartService } from '@/services/cartService';
import { addressService, UserAddressData } from '@/services/addressService';
import { shippingService, BiteshipRate, BiteshipItemPayload } from '@/services/shippingService';
import { useLanguage } from '@/context/LanguageContext';
import { useCart } from '@/context/CartContext';
import {
  ArrowLeft,
  MapPin,
  PackageCheck,
  ShoppingBag,
  AlertCircle,
  Truck,
  CheckCircle2,
  Loader2,
  Zap,
  Store,
} from 'lucide-react';

export const dynamic = 'force-dynamic';

interface CheckoutItem {
  cart_item_id?: number;
  product_id: number;
  seller_id: string;
  store_name: string;
  origin_area_id?: string;
  origin_postal_code?: number;
  name: string;
  price_pi: number;
  original_price_pi: number;
  is_promo: boolean;
  is_flash_sale: boolean;
  weight_gram: number;
  quantity: number;
}

interface SellerGroup {
  seller_id: string;
  store_name: string;
  origin_area_id?: string;
  origin_postal_code?: number;
  items: CheckoutItem[];
}

function CheckoutFormContent() {
  const { t } = useLanguage();
  const { removeFromCart, fetchCart } = useCart();
  const searchParams = useSearchParams();
  const productId = searchParams.get('product_id') || searchParams.get('productId');
  const addressId = searchParams.get('address_id');
  const isDirectBuy = Boolean(productId);

  const [checkoutItems, setCheckoutItems] = useState<CheckoutItem[]>([]);
  const [address, setAddress] = useState<UserAddressData | null>(null);

  // State Jasa Pengiriman Biteship per Toko (key = seller_id)
  const [ratesBySeller, setRatesBySeller] = useState<Record<string, BiteshipRate[]>>({});
  const [selectedRateBySeller, setSelectedRateBySeller] = useState<Record<string, BiteshipRate>>({});
  const [loadingRatesBySeller, setLoadingRatesBySeller] = useState<Record<string, boolean>>({});
  const [loadingRates, setLoadingRates] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  // Kelompokkan checkoutItems berdasarkan seller_id
  const sellerGroups = useMemo<SellerGroup[]>(() => {
    const map = new Map<string, SellerGroup>();

    for (const item of checkoutItems) {
      const key = item.seller_id || 'default';
      if (!map.has(key)) {
        map.set(key, {
          seller_id: key,
          store_name: item.store_name || 'Toko NTTStorePi',
          origin_area_id: item.origin_area_id,
          origin_postal_code: item.origin_postal_code,
          items: [],
        });
      }
      map.get(key)!.items.push(item);
    }

    return Array.from(map.values());
  }, [checkoutItems]);

  // Fungsi Panggil API Rates Biteship per Toko
  const fetchBiteshipRatesPerSeller = async (
    selectedAddr: UserAddressData,
    items: CheckoutItem[]
  ) => {
    if (!selectedAddr || items.length === 0) return;

    // Kelompokkan item per seller
    const groups = new Map<string, SellerGroup>();
    for (const item of items) {
      const key = item.seller_id || 'default';
      if (!groups.has(key)) {
        groups.set(key, {
          seller_id: key,
          store_name: item.store_name || 'Toko NTTStorePi',
          origin_area_id: item.origin_area_id,
          origin_postal_code: item.origin_postal_code,
          items: [],
        });
      }
      groups.get(key)!.items.push(item);
    }

    setLoadingRates(true);

    const newRatesMap: Record<string, BiteshipRate[]> = {};
    const newSelectedMap: Record<string, BiteshipRate> = {};
    const initialLoadingMap: Record<string, boolean> = {};

    groups.forEach((_, key) => {
      initialLoadingMap[key] = true;
    });
    setLoadingRatesBySeller(initialLoadingMap);

    await Promise.all(
      Array.from(groups.values()).map(async (group) => {
        try {
          const biteshipItems: BiteshipItemPayload[] = group.items.map((item) => ({
            name: item.name || 'Produk NTTStorePi',
            value: Math.round(Number(item.price_pi || 1) * 1500000),
            quantity: Number(item.quantity || 1),
            weight: Number(item.weight_gram || 500),
            category: 'others',
          }));

          const payload: any = {
            destination_area_id: (selectedAddr as any).area_id,
            destination_postal_code: selectedAddr.postal_code
              ? Number(selectedAddr.postal_code)
              : undefined,
            items: biteshipItems,
            couriers: 'jne,jnt,pos,sicepat,tiki,wahana',
          };

          // Kirim origin toko jika tersedia
          if (group.origin_area_id) {
            payload.origin_area_id = group.origin_area_id;
          }
          if (group.origin_postal_code) {
            payload.origin_postal_code = Number(group.origin_postal_code);
          }

          const res: any = await shippingService.checkRates(payload);
          const rates: BiteshipRate[] = Array.isArray(res) ? res : res?.data || [];

          newRatesMap[group.seller_id] = rates;
          if (rates.length > 0) {
            newSelectedMap[group.seller_id] = rates[0];
          }
        } catch (err) {
          console.error(`Gagal mengambil tarif Biteship untuk toko ${group.store_name}:`, err);
          newRatesMap[group.seller_id] = [];
        } finally {
          setLoadingRatesBySeller((prev) => ({
            ...prev,
            [group.seller_id]: false,
          }));
        }
      })
    );

    setRatesBySeller(newRatesMap);
    setSelectedRateBySeller(newSelectedMap);
    setLoadingRates(false);
  };

  useEffect(() => {
    async function initCheckout() {
      setLoading(true);

      let selectedAddr: UserAddressData | null = null;
      let loadedItems: CheckoutItem[] = [];

      // 1. Memuat Data Alamat Pengiriman dari API DB
      try {
        const res: any = await addressService.getAddresses();
        const list = Array.isArray(res) ? res : res?.data || [];

        selectedAddr = addressId
          ? list.find((a: UserAddressData) => String(a.id) === String(addressId))
          : list.find((a: UserAddressData) => a.is_primary) || list[0];

        setAddress(selectedAddr || null);
      } catch (err) {
        console.error('Gagal mengambil alamat pengiriman:', err);
      }

      // 2. Memuat Produk yang Akan Dibayar
      if (isDirectBuy && productId) {
        try {
          const res: any = await productService.getProductById(productId);
          const item = res?.data?.data || res?.data || res;
          if (item?.id) {
            const basePrice = Number(item.price_pi || item.price || 0);
            const finalPrice = getEffectivePricePi(item);
            const sellerObj = item.seller || {};
            const sellerId = String(item.seller_id || sellerObj.id || item.user_id || 'default');

            loadedItems = [
              {
                product_id: Number(item.id),
                seller_id: sellerId,
                store_name: sellerObj.store_name || item.store_name || 'Toko NTTStorePi',
                origin_area_id: sellerObj.area_id || item.origin_area_id,
                origin_postal_code: sellerObj.postal_code
                  ? Number(sellerObj.postal_code)
                  : undefined,
                name: item.name,
                price_pi: finalPrice,
                original_price_pi: basePrice,
                is_promo: finalPrice < basePrice,
                is_flash_sale: Boolean(item.is_flash_sale),
                weight_gram: item.weight_gram || item.weight || 500,
                quantity: Math.max(1, Number(searchParams.get('qty') || 1)),
              },
            ];
            setCheckoutItems(loadedItems);
          }
        } catch (err) {
          console.error('Error mengambil produk beli langsung:', err);
        }
      } else {
        try {
          const res: any = await cartService.getCart();
          const list = Array.isArray(res) ? res : res?.data || [];
          const selected = list.filter((i: any) => i.selected);

          loadedItems = selected.map((i: any) => {
            const prod = i.product || i;
            const basePrice = Number(prod.price_pi || i.original_price_pi || 0);
            const finalPrice =
              Number(i.effective_price_pi) > 0
                ? Number(i.effective_price_pi)
                : getEffectivePricePi(prod);
            const sellerObj = prod.seller || i.seller || {};
            const sellerId = String(
              prod.seller_id || sellerObj.id || i.seller_id || prod.user_id || 'default'
            );

            return {
              cart_item_id: i.id,
              product_id: i.product_id,
              seller_id: sellerId,
              store_name: sellerObj.store_name || prod.store_name || 'Toko NTTStorePi',
              origin_area_id: sellerObj.area_id || prod.origin_area_id,
              origin_postal_code: sellerObj.postal_code
                ? Number(sellerObj.postal_code)
                : undefined,
              name: prod.name,
              price_pi: finalPrice,
              original_price_pi: basePrice,
              is_promo: finalPrice < basePrice,
              is_flash_sale: Boolean(prod.is_flash_sale),
              weight_gram: prod.weight_gram || prod.weight || 500,
              quantity: Number(i.quantity || 1),
            };
          });
          setCheckoutItems(loadedItems);
        } catch (err) {
          console.error('Error membaca keranjang DB:', err);
        }
      }

      // 3. Hitung Ongkir Biteship per Toko setelah Alamat & Barang Siap
      if (selectedAddr && loadedItems.length > 0) {
        await fetchBiteshipRatesPerSeller(selectedAddr, loadedItems);
      }

      setLoading(false);
    }

    initCheckout();
  }, [productId, addressId, isDirectBuy, searchParams]);

  // Sinkronisasi pasca-pembayaran: hapus produk yang dibeli dari keranjang & kurangi stok UI
  const handlePaymentSuccess = async () => {
    if (!isDirectBuy) {
      for (const item of checkoutItems) {
        try {
          if (item.cart_item_id) {
            await removeFromCart(item.cart_item_id);
          } else {
            await removeFromCart(item.product_id);
          }
        } catch (e) {
          console.warn('Gagal hapus item cart:', e);
        }
      }
    }

    await fetchCart();

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('nttstorepi:stock-updated', {
          detail: checkoutItems.map((i) => ({
            product_id: i.product_id,
            quantity: i.quantity,
          })),
        })
      );
    }
  };

  // Perhitungan total harga produk & ongkir gabungan seluruh toko
  const subtotalPi = checkoutItems.reduce((sum, item) => sum + item.price_pi * item.quantity, 0);
  const totalSavingsPi = checkoutItems.reduce(
    (sum, item) =>
      item.is_promo ? sum + (item.original_price_pi - item.price_pi) * item.quantity : sum,
    0
  );

  const shippingFeePi = sellerGroups.reduce((sum, group) => {
    const rate = selectedRateBySeller[group.seller_id];
    return sum + (rate ? Number(rate.price_pi) : 0);
  }, 0);

  const shippingFeeIdr = sellerGroups.reduce((sum, group) => {
    const rate = selectedRateBySeller[group.seller_id];
    return sum + (rate ? Number(rate.price_idr) : 0);
  }, 0);

  const totalAmountPi = subtotalPi + shippingFeePi;

  // Semua toko wajib sudah memiliki kurir terpilih sebelum tombol bayar aktif
  const allSellersHaveCourier =
    sellerGroups.length > 0 &&
    sellerGroups.every((group) => Boolean(selectedRateBySeller[group.seller_id]));

  const firstGroup = sellerGroups[0];
  const firstSelectedRate = firstGroup ? selectedRateBySeller[firstGroup.seller_id] : null;

  // Bangun payload shipping_per_seller sesuai format OrderController.php
  const shippingPerSellerPayload = sellerGroups.reduce<
    Record<
      string,
      {
        courier_company: string;
        courier_service: string;
        shipping_fee_pi: number;
        shipping_fee_idr: number;
      }
    >
  >((acc, group) => {
    const rate = selectedRateBySeller[group.seller_id];
    if (rate) {
      acc[group.seller_id] = {
        courier_company: (rate as any).company || rate.courier_code || rate.courier_name,
        courier_service: rate.courier_service_name || rate.courier_service_code,
        shipping_fee_pi: Number(rate.price_pi),
        shipping_fee_idr: Number(rate.price_idr),
      };
    }
    return acc;
  }, {});

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center text-gray-500">
        {t('loadingCheckoutDetail')}
      </div>
    );
  }

  if (checkoutItems.length === 0) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-white border border-gray-100 rounded-3xl shadow-sm text-center">
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto mb-4" />
        <h2 className="text-lg font-bold text-gray-900 mb-2">{t('noProductsSelected')}</h2>
        <p className="text-xs text-gray-500 mb-6">{t('pleaseSelectProductFirst')}</p>
        <Link
          href="/cart"
          className="inline-block bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 px-6 rounded-2xl text-xs transition shadow-md shadow-amber-200"
        >
          {t('openCart')}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto py-8 px-4 sm:px-6">
      <Link
        href="/addresses?select=true"
        className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-amber-600 mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" /> {t('changeShippingAddress')}
      </Link>

      <h1 className="text-2xl font-extrabold text-gray-900 mb-6 flex items-center gap-2">
        <ShoppingBag className="w-7 h-7 text-amber-500" /> {t('summaryAndPayment')}
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-4">
          {/* Ringkasan Alamat Terpilih */}
          <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm">
            <div className="flex justify-between items-center mb-3 border-b border-gray-100 pb-3">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-amber-500" /> {t('destinationShippingAddress')}
              </h2>
              <Link
                href="/addresses?select=true"
                className="text-xs text-amber-600 font-bold hover:underline"
              >
                {t('changeAddress')}
              </Link>
            </div>

            {address ? (
              <div className="bg-amber-50/40 p-4 rounded-2xl border border-amber-200/60">
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-bold text-xs text-gray-900">{address.recipient_name}</span>
                  <span className="text-[10px] bg-white text-gray-600 border border-gray-200 px-2 py-0.5 rounded-full font-semibold">
                    {address.label}
                  </span>
                  {address.is_primary && (
                    <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-bold">
                      {t('primaryLabel')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-gray-600">{address.phone_number}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {address.full_address} {address.city && `, ${address.city}`}{' '}
                  {address.postal_code && `(${address.postal_code})`}
                </p>
              </div>
            ) : (
              <div className="text-center py-4">
                <p className="text-xs text-red-500 font-semibold mb-2">
                  {t('noShippingAddressSelected')}
                </p>
                <Link
                  href="/addresses?select=true"
                  className="inline-block bg-amber-500 text-white font-bold px-4 py-2 rounded-xl text-xs"
                >
                  {t('selectOrAddAddress')}
                </Link>
              </div>
            )}
          </div>

          {/* Opsi Jasa Ekspedisi / Kurir Biteship PER TOKO */}
          <div className="space-y-4">
            {sellerGroups.map((group) => {
              const groupRates = ratesBySeller[group.seller_id] || [];
              const groupSelectedRate = selectedRateBySeller[group.seller_id] || null;
              const isGroupLoading = loadingRates || Boolean(loadingRatesBySeller[group.seller_id]);
              const groupSubtotalPi = group.items.reduce(
                (sum, item) => sum + item.price_pi * item.quantity,
                0
              );

              return (
                <div
                  key={group.seller_id}
                  className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-gray-100 pb-3 gap-2">
                    <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                      <Store className="w-5 h-5 text-amber-500" /> {group.store_name}
                    </h2>
                    <span className="text-[11px] font-bold text-gray-500">
                      {group.items.length} produk • π {groupSubtotalPi.toFixed(4)}
                    </span>
                  </div>

                  {/* Daftar produk dalam toko ini */}
                  <div className="space-y-2">
                    {group.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs bg-gray-50/70 px-3 py-2 rounded-xl"
                      >
                        <div className="min-w-0 pr-2">
                          <span className="font-semibold text-gray-800 line-clamp-1">
                            {item.name}
                          </span>
                          <span className="text-[10px] text-gray-400">
                            {item.quantity} x π {item.price_pi} ({item.weight_gram}g)
                          </span>
                        </div>
                        <span className="font-bold text-amber-600 whitespace-nowrap">
                          π {(item.price_pi * item.quantity).toFixed(4)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Pilihan Kurir Khusus Toko Ini */}
                  <div>
                    <h3 className="text-xs font-bold text-gray-700 mb-2 flex items-center gap-1.5">
                      <Truck className="w-4 h-4 text-amber-500" /> {t('courierOptionsTitle')}
                    </h3>

                    {isGroupLoading ? (
                      <div className="py-5 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-amber-500" />{' '}
                        {t('calculatingShippingRates')}
                      </div>
                    ) : groupRates.length === 0 ? (
                      <div className="text-center py-4 text-xs text-gray-500">
                        {!address ? (
                          <p className="text-red-500 font-semibold">
                            {t('selectAddressFirstHint')}
                          </p>
                        ) : (
                          <p>{t('noCourierAvailable')}</p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                        {groupRates.map((rate, idx) => {
                          const isSelected =
                            groupSelectedRate?.courier_code === rate.courier_code &&
                            groupSelectedRate?.courier_service_code === rate.courier_service_code;

                          return (
                            <div
                              key={idx}
                              onClick={() =>
                                setSelectedRateBySeller((prev) => ({
                                  ...prev,
                                  [group.seller_id]: rate,
                                }))
                              }
                              className={`p-3.5 rounded-2xl border cursor-pointer transition flex justify-between items-center ${
                                isSelected
                                  ? 'border-amber-500 bg-amber-50/30 ring-1 ring-amber-500'
                                  : 'border-gray-200 hover:border-amber-300'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                {isSelected ? (
                                  <CheckCircle2 className="w-5 h-5 text-amber-500 shrink-0" />
                                ) : (
                                  <div className="w-5 h-5 border border-gray-300 rounded-full shrink-0" />
                                )}
                                <div>
                                  <h4 className="font-bold text-xs text-gray-900">
                                    {rate.courier_name} - {rate.courier_service_name}
                                  </h4>
                                  <p className="text-[11px] text-gray-500">{rate.description}</p>
                                  <span className="text-[10px] text-gray-400">
                                    {t('estimatedDelivery')}: {rate.duration}
                                  </span>
                                </div>
                              </div>
                              <div className="text-right whitespace-nowrap">
                                <span className="text-xs font-bold text-amber-600 block">
                                  π {rate.price_pi.toFixed(6)}
                                </span>
                                <span className="text-[10px] text-gray-400">
                                  (Rp {rate.price_idr.toLocaleString('id-ID')})
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ringkasan Tagihan & Tombol Pi Payment */}
        <div className="bg-white border border-gray-100 rounded-3xl p-6 shadow-sm space-y-4 h-fit">
          <h2 className="text-base font-bold text-gray-900 border-b border-gray-100 pb-3 flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-amber-500" /> {t('billingSummary')}
          </h2>

          <div className="divide-y divide-gray-100 max-h-56 overflow-y-auto pr-1 space-y-2">
            {checkoutItems.map((item, idx) => (
              <div key={idx} className="pt-2 first:pt-0 flex justify-between items-start gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <p className="font-semibold text-gray-800 text-xs line-clamp-1">{item.name}</p>
                    {item.is_promo && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-black bg-red-100 text-red-600 px-1.5 py-0.2 rounded-full shrink-0">
                        <Zap className="w-2.5 h-2.5 fill-red-600" /> PROMO
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] text-gray-400">
                    <span>
                      {item.quantity} x π {item.price_pi}
                    </span>
                    {item.is_promo && (
                      <span className="line-through text-gray-300">π {item.original_price_pi}</span>
                    )}
                  </div>
                </div>
                <span className="text-xs font-bold text-amber-600 whitespace-nowrap">
                  π {(item.price_pi * item.quantity).toFixed(4)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-gray-100 text-xs text-gray-600">
            <div className="flex justify-between">
              <span>{t('productSubtotal')}</span>
              <span className="font-medium text-gray-800">π {subtotalPi.toFixed(4)}</span>
            </div>
            {totalSavingsPi > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>Hemat Promo</span>
                <span>- π {totalSavingsPi.toFixed(4)}</span>
              </div>
            )}

            {/* Rincian ongkir per toko */}
            {sellerGroups.length > 1 ? (
              <div className="space-y-1 pt-1">
                <span className="text-[11px] font-semibold text-gray-500 block">
                  {t('shippingFeeLabel')} ({sellerGroups.length} toko):
                </span>
                {sellerGroups.map((group) => {
                  const rate = selectedRateBySeller[group.seller_id];
                  return (
                    <div
                      key={group.seller_id}
                      className="flex justify-between text-[11px] pl-2 text-gray-500"
                    >
                      <span className="truncate pr-2">
                        • {group.store_name} ({rate ? `${rate.courier_name} ${rate.courier_service_name}` : '-'})
                      </span>
                      <span className="font-medium text-amber-600 whitespace-nowrap">
                        π {(rate ? Number(rate.price_pi) : 0).toFixed(6)}
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex justify-between">
                <span>
                  {t('shippingFeeLabel')} (
                  {firstSelectedRate
                    ? `${firstSelectedRate.courier_name} ${firstSelectedRate.courier_service_name}`
                    : '-'}
                  )
                </span>
                <span className="font-medium text-amber-600">π {shippingFeePi.toFixed(6)}</span>
              </div>
            )}
          </div>

          <div className="border-t border-gray-100 pt-3 flex justify-between items-center">
            <span className="text-xs font-bold text-gray-700">{t('totalPayment')}</span>
            <span className="text-base font-extrabold text-amber-600">
              π {totalAmountPi.toFixed(6)}
            </span>
          </div>

          {address && allSellersHaveCourier ? (
            <CheckoutButton
              onSuccess={handlePaymentSuccess}
              checkoutData={{
                recipient_name: address.recipient_name,
                phone_number: address.phone_number,
                shipping_address: `${address.full_address}, Kode Pos: ${address.postal_code}`,
                area_id: (address as any).area_id || undefined,
                courier_company: (firstSelectedRate as any)?.company || firstSelectedRate?.courier_code,
                courier_service: firstSelectedRate?.courier_service_name,
                shipping_fee_pi: shippingFeePi,
                shipping_fee_idr: shippingFeeIdr,
                shipping_per_seller: shippingPerSellerPayload,
                grand_total_pi: totalAmountPi,
                items: checkoutItems.map((item) => ({
                  product_id: item.product_id,
                  quantity: item.quantity,
                })),
                name: address.recipient_name,
                phone: address.phone_number,
                address: address.full_address,
                product_id: checkoutItems[0]?.product_id,
                quantity: checkoutItems[0]?.quantity,
              } as any}
            />
          ) : (
            <button
              disabled
              className="w-full bg-gray-200 text-gray-400 font-bold py-3.5 px-6 rounded-2xl cursor-not-allowed text-xs"
            >
              {!address ? t('selectAddressBtnDisabled') : t('selectCourierBtnDisabled')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CheckoutSuspenseFallback() {
  const { t } = useLanguage();
  return (
    <div className="max-w-2xl mx-auto p-8 text-center text-gray-500">
      {t('loadingCheckout')}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutSuspenseFallback />}>
      <CheckoutFormContent />
    </Suspense>
  );
}
