import type { OrderRecord } from '@/types/models';

export const SERVICE_FEE = 1000;

export const ORDER_STATUS_LABEL: Record<string, string> = {
  UNPAID: 'Menunggu Pembayaran',
  PAID: 'Dibayar',
  CONFIRM_SELLER: 'Dikonfirmasi Penjual',
  PROSES_PENGERJAAN: 'Sedang Dikerjakan',
  CONFIRM_USER: 'Menunggu Konfirmasi',
  CONFIRM_RECEIVED: 'Dikonfirmasi Pembeli',
  DELIVERY: 'Sedang Dikirim',
  DITERIMA: 'Diterima',
  EXPIRED: 'Kedaluwarsa',
  CANCELLED: 'Dibatalkan',
  FAILED: 'Gagal',
};

export const ALL_ORDER_STATUSES = Object.keys(ORDER_STATUS_LABEL);

/** Nama lama yang sudah tidak dipakai backend, artinya sama dengan status sekarang. */
const LEGACY_STATUS: Record<string, string> = { SHIPPED: 'DELIVERY', DELIVERED: 'DITERIMA' };

export const BUYER_FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'unpaid', label: 'Belum Bayar' },
  { key: 'process', label: 'Diproses' },
  { key: 'shipped', label: 'Dikirim' },
  { key: 'done', label: 'Selesai' },
] as const;

export type BuyerFilterKey = (typeof BUYER_FILTERS)[number]['key'];

export function getOrderStatusLabel(status: string): string {
  return ORDER_STATUS_LABEL[LEGACY_STATUS[status] ?? status] ?? status;
}

export function getBuyerFilterKey(status: string): BuyerFilterKey {
  if (status === 'UNPAID') return 'unpaid';
  if (status === 'PAID' || status === 'CONFIRM_SELLER' || status === 'PROSES_PENGERJAAN' || status === 'CONFIRM_USER' || status === 'CONFIRM_RECEIVED') {
    return 'process';
  }
  if (status === 'DELIVERY' || status === 'SHIPPED') return 'shipped';
  if (status === 'DITERIMA' || status === 'DELIVERED') return 'done';
  return 'all';
}

export function statusTone(status: string): 'warning' | 'success' | 'muted' | 'error' {
  if (status === 'UNPAID') return 'warning';
  if (status === 'DITERIMA' || status === 'DELIVERED' || status === 'PAID') return 'success';
  if (status === 'EXPIRED' || status === 'CANCELLED' || status === 'FAILED') return 'error';
  return 'muted';
}

/** Tahap yang penting bagi pembeli; status rinci tetap tampil sebagai judul. */
const PROGRESS_STEPS = [
  { label: 'Dibayar', statuses: ['PAID', 'CONFIRM_SELLER'] },
  { label: 'Dirangkai', statuses: ['PROSES_PENGERJAAN', 'CONFIRM_USER', 'CONFIRM_RECEIVED'] },
  { label: 'Dikirim', statuses: ['DELIVERY', 'SHIPPED'] },
  { label: 'Diterima', statuses: ['DITERIMA', 'DELIVERED'] },
];

export interface ProgressStep {
  label: string;
  done: boolean;
  current: boolean;
}

/** Kosong untuk pesanan yang batal, gagal, atau kedaluwarsa. */
export function getOrderProgress(status: string): ProgressStep[] {
  const current = PROGRESS_STEPS.findIndex((step) => step.statuses.includes(status));
  if (current < 0 && status !== 'UNPAID') return [];
  return PROGRESS_STEPS.map(({ label }, index) => ({
    label,
    done: index <= current,
    current: index === current,
  }));
}

export function deriveServiceFee(order: OrderRecord): number {
  const derived = order.total - order.items_total - order.shipping_total + (order.discount ?? 0);
  return Number.isFinite(derived) && derived > 0 ? derived : SERVICE_FEE;
}
