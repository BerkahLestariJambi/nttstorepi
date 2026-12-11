const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'https://nttstorepi.mejatika.com/api';

function getAuthHeaders(token: string) {
  return {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'Authorization': `Bearer ${token}`,
  };
}

export interface PiA2uPayout {
  id: number;
  seller_id: number;
  order_reference: string;
  network: 'mainnet' | 'testnet';
  recipient_pi_uid: string;
  recipient_wallet_address: string | null;
  gross_amount: string;
  fee_amount: string;
  net_amount: string;
  pi_payment_id: string | null;
  txid: string | null;
  status: 'pending' | 'created' | 'submitted' | 'completed' | 'cancelled' | 'failed';
  memo: string | null;
  error_message: string | null;
  created_at: string;
  seller?: {
    id: number;
    name: string;
    username: string | null;
  };
}

/**
 * 1. Pembeli mengonfirmasi pesanan diterima -> Backend otomatis mencairkan dana A2U ke penjual
 */
export async function confirmOrderDelivered(orderId: number, token: string) {
  const res = await fetch(`${API_BASE_URL}/orders/${orderId}/delivered`, {
    method: 'POST',
    headers: getAuthHeaders(token),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Gagal mengonfirmasi pesanan diterima.');
  }
  return data;
}

/**
 * 2. Ambil riwayat pencairan dana A2U (Seller melihat miliknya, Admin melihat semua)
 */
export async function fetchPayoutHistory(token: string, page = 1) {
  const res = await fetch(`${API_BASE_URL}/pi/a2u/history?page=${page}`, {
    method: 'GET',
    headers: getAuthHeaders(token),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Gagal memuat riwayat pencairan dana.');
  }
  return data;
}

/**
 * 3. Cairkan ulang / manual disburse oleh Admin (jika sebelumnya gagal/pending)
 */
export async function manualDisbursePayout(
  payload: {
    seller_id: number;
    order_reference: string;
    gross_amount: number;
    fee_percent?: number;
  },
  token: string
) {
  const res = await fetch(`${API_BASE_URL}/pi/a2u/disburse`, {
    method: 'POST',
    headers: getAuthHeaders(token),
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Gagal mencairkan dana A2U.');
  }
  return data;
}

/**
 * 4. Admin membersihkan antrean transaksi A2U yang stuck di Pi Server
 */
export async function cleanupStuckPayouts(token: string) {
  const res = await fetch(`${API_BASE_URL}/pi/a2u/cleanup-stuck`, {
    method: 'POST',
    headers: getAuthHeaders(token),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || 'Gagal membersihkan transaksi menggantung.');
  }
  return data;
}
