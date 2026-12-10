import type { OrderItemRecord, OrderRecord } from '@/types/models';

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
  SHIPPED: 'Dikirim',
  DELIVERED: 'Terkirim',
  EXPIRED: 'Kedaluwarsa',
  CANCELLED: 'Dibatalkan',
  FAILED: 'Gagal',
};

export const ALL_ORDER_STATUSES = Object.keys(ORDER_STATUS_LABEL);

export const BUYER_FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'unpaid', label: 'Belum Bayar' },
  { key: 'process', label: 'Diproses' },
  { key: 'shipped', label: 'Dikirim' },
  { key: 'done', label: 'Selesai' },
] as const;

export type BuyerFilterKey = (typeof BUYER_FILTERS)[number]['key'];

export function getOrderStatusLabel(status: string): string {
  return ORDER_STATUS_LABEL[status] ?? status;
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

export const STATUS_STEPS = [
  'UNPAID',
  'PAID',
  'CONFIRM_SELLER',
  'PROSES_PENGERJAAN',
  'CONFIRM_USER',
  'DELIVERY',
  'DITERIMA',
];

export function statusStepIndex(status: string): number {
  const index = STATUS_STEPS.indexOf(status);
  return index < 0 ? -1 : index;
}

export function pendingImage(item: OrderItemRecord) {
  return (item.order_image_confirmed ?? []).find((image) => image.status === 'PENDING');
}

export function deriveServiceFee(order: OrderRecord): number {
  const derived = order.total - order.items_total - order.shipping_total + (order.discount ?? 0);
  return Number.isFinite(derived) && derived > 0 ? derived : SERVICE_FEE;
}
