import type { SellerOrderRecord } from '@/types/models';
import { isBookingScheduled, todayInJakarta } from '@/utils/booking';

/** Status yang menunggu tindakan seller, sesuai transisi di backend. */
const ACTION_STATUSES = ['PAID', 'CONFIRM_SELLER', 'PROSES_PENGERJAAN', 'CONFIRM_RECEIVED'];
const IN_PROGRESS_STATUSES = ['CONFIRM_SELLER', 'PROSES_PENGERJAAN', 'CONFIRM_USER'];
const DONE_STATUSES = ['DITERIMA', 'DELIVERED'];
const ENDED_STATUSES = ['EXPIRED', 'CANCELLED', 'FAILED'];
const PAID_STATUSES = [
  ...ACTION_STATUSES,
  'CONFIRM_USER',
  'DELIVERY',
  'SHIPPED',
  ...DONE_STATUSES,
];

export interface SellerStats {
  /** Nilai pesanan yang sudah dibayar, termasuk ongkir dan biaya layanan. */
  paidTotal: number;
  paidThisMonth: number;
  paidCountThisMonth: number;
  newOrders: number;
  inProgress: number;
  readyToShip: number;
  completed: number;
  /** Pesanan yang menunggu tindakan seller, yang paling lama di depan. */
  needsAction: SellerOrderRecord[];
  /** Booking terkonfirmasi yang belum waktunya dikerjakan, terdekat di depan. */
  scheduledBookings: SellerOrderRecord[];
}

/** Pesanan booking, tanggal terdekat dulu; yang sudah selesai atau batal di akhir. */
export function listBookings(orders: SellerOrderRecord[]): SellerOrderRecord[] {
  const ended = (order: SellerOrderRecord): number =>
    DONE_STATUSES.includes(order.status) || ENDED_STATUSES.includes(order.status) ? 1 : 0;
  return orders
    .filter((order) => order.deliveryDate)
    .sort(
      (a, b) => ended(a) - ended(b) || String(a.deliveryDate).localeCompare(String(b.deliveryDate))
    );
}

/** Tab di Pesanan Masuk. `statuses` kosong = tidak disaring menurut status. */
export const SELLER_FILTERS = [
  { key: 'all', label: 'Semua', statuses: [] },
  { key: 'new', label: 'Baru', statuses: ['PAID'] },
  { key: 'process', label: 'Diproses', statuses: IN_PROGRESS_STATUSES },
  { key: 'ready', label: 'Siap Dikirim', statuses: ['CONFIRM_RECEIVED'] },
  { key: 'shipped', label: 'Dikirim', statuses: ['DELIVERY', 'SHIPPED'] },
  { key: 'done', label: 'Selesai', statuses: DONE_STATUSES },
  { key: 'booking', label: 'Booking', statuses: [] },
  { key: 'unpaid', label: 'Belum Bayar', statuses: ['UNPAID'] },
  { key: 'ended', label: 'Batal', statuses: ENDED_STATUSES },
] as const satisfies readonly { key: string; label: string; statuses: readonly string[] }[];

export type SellerFilterKey = (typeof SELLER_FILTERS)[number]['key'];

/** Pesanan terbaru di atas, kecuali booking yang diurutkan dari tanggal terdekat. */
export function filterSellerOrders(
  orders: SellerOrderRecord[],
  key: SellerFilterKey
): SellerOrderRecord[] {
  if (key === 'booking') return listBookings(orders);

  const statuses: readonly string[] =
    SELLER_FILTERS.find((filter) => filter.key === key)?.statuses ?? [];
  return orders
    .filter((order) => key === 'all' || statuses.includes(order.status))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function computeSellerStats(orders: SellerOrderRecord[], now = new Date()): SellerStats {
  const count = (...statuses: string[]): number =>
    orders.filter((order) => statuses.includes(order.status)).length;
  const sum = (rows: SellerOrderRecord[]): number =>
    rows.reduce((total, order) => total + (Number(order.total) || 0), 0);

  const today = todayInJakarta(now.getTime());
  // Booking baru tetap harus dikonfirmasi; setelah itu menunggu jadwalnya.
  const isScheduled = (order: SellerOrderRecord): boolean =>
    order.status === 'CONFIRM_SELLER' && isBookingScheduled(order, today);

  const paid = orders.filter((order) => PAID_STATUSES.includes(order.status));
  const thisMonth = paid.filter((order) => {
    const created = new Date(order.createdAt);
    return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
  });

  return {
    paidTotal: sum(paid),
    paidThisMonth: sum(thisMonth),
    paidCountThisMonth: thisMonth.length,
    newOrders: count('PAID'),
    inProgress: count(...IN_PROGRESS_STATUSES),
    readyToShip: count('CONFIRM_RECEIVED'),
    completed: count(...DONE_STATUSES),
    needsAction: orders
      .filter((order) => ACTION_STATUSES.includes(order.status) && !isScheduled(order))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    scheduledBookings: listBookings(orders.filter(isScheduled)),
  };
}
