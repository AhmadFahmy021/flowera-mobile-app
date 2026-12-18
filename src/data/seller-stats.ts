import type { SellerOrderRecord } from '@/types/models';

/** Status yang menunggu tindakan seller, sesuai transisi di backend. */
const ACTION_STATUSES = ['PAID', 'CONFIRM_SELLER', 'PROSES_PENGERJAAN', 'CONFIRM_RECEIVED'];
const DONE_STATUSES = ['DITERIMA', 'DELIVERED'];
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
}

export function computeSellerStats(orders: SellerOrderRecord[], now = new Date()): SellerStats {
  const count = (...statuses: string[]): number =>
    orders.filter((order) => statuses.includes(order.status)).length;
  const sum = (rows: SellerOrderRecord[]): number =>
    rows.reduce((total, order) => total + (Number(order.total) || 0), 0);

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
    inProgress: count('CONFIRM_SELLER', 'PROSES_PENGERJAAN', 'CONFIRM_USER'),
    readyToShip: count('CONFIRM_RECEIVED'),
    completed: count(...DONE_STATUSES),
    needsAction: orders
      .filter((order) => ACTION_STATUSES.includes(order.status))
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
  };
}
