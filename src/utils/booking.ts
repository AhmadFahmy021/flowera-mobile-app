import type { BookingRule } from '@/types/models';
import { parseIsoDate, toIsoDate } from '@/utils/date';

/** Sama dengan backend: dipakai bila kurir tidak memberi estimasi lama kirim. */
const DEFAULT_SHIPPING_DAYS = 3;
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Tanggal hari ini di Jakarta (`YYYY-MM-DD`), acuan yang dipakai backend. */
export function todayInJakarta(now = Date.now()): string {
  return new Date(now + JAKARTA_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(isoDate: string, days: number): string {
  const date = parseIsoDate(isoDate);
  if (!date) return isoDate;
  return toIsoDate(new Date(date.getFullYear(), date.getMonth(), date.getDate() + days));
}

/** Lama kirim terburuk dari teks kurir: `2-3 day` → 3, `6 JAM` → 1. */
export function shippingDays(etd?: string | null): number {
  const numbers = (etd?.match(/\d+/g) ?? []).map(Number);
  if (numbers.length === 0) return DEFAULT_SHIPPING_DAYS;
  const longest = Math.max(...numbers);
  return /jam|hour/i.test(etd ?? '') ? Math.ceil(longest / 24) : longest;
}

export interface BookingRange {
  earliest: string;
  latest: string;
  /** Selisih hari antara mulai merangkai dan tanggal tiba. */
  leadDays: number;
}

/**
 * Rentang tanggal booking untuk kurir yang dipilih. Backend memeriksa ulang
 * dengan aturan yang sama; di sini hanya supaya kalender tidak menawarkan
 * tanggal yang pasti ditolak.
 */
export function getBookingRange(
  rule: BookingRule,
  etds: (string | null | undefined)[],
  today: string
): BookingRange {
  const shipping = etds.length > 0 ? Math.max(...etds.map(shippingDays)) : DEFAULT_SHIPPING_DAYS;
  const leadDays = shipping + rule.preparation_days;
  return {
    earliest: addDays(today, leadDays),
    latest: addDays(today, rule.max_days),
    leadDays,
  };
}

/** Booking yang belum waktunya dikerjakan penjual. */
export function isBookingScheduled(
  order: { workStartDate?: string | null },
  today = todayInJakarta()
): boolean {
  return Boolean(order.workStartDate && today < order.workStartDate);
}
