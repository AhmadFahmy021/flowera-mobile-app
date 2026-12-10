/** Tanggal kalender tanpa zona waktu, format `YYYY-MM-DD`. */
const isoDatePattern = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * `YYYY-MM-DD` → `Date` tengah malam waktu lokal.
 *
 * `new Date('1999-12-31')` dibaca sebagai UTC lalu mundur sehari di zona waktu
 * barat, jadi komponen tanggalnya dibangun manual.
 */
export function parseIsoDate(value?: string | null): Date | null {
  const match = isoDatePattern.exec(value?.trim() ?? '');
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);

  // Tolak tanggal mustahil (mis. 2023-02-30) yang digeser `Date` ke bulan lain.
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * Nilai tanggal dari API → `YYYY-MM-DD`.
 *
 * Kolom `BIRTH_DATE` bertipe timestamp, jadi API bisa mengirim instan ISO
 * (`1999-12-30T17:00:00.000Z` untuk 31 Desember di WIB). Tanggal lokal instan
 * itulah yang dipakai, bukan 10 karakter pertamanya, supaya tidak mundur sehari.
 */
export function normalizeIsoDate(value?: string | null): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return '';
  if (isoDatePattern.test(trimmed)) return trimmed;
  const date = new Date(trimmed);
  return Number.isNaN(date.getTime()) ? '' : toIsoDate(date);
}

const dateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

/** `1999-12-31` → `31 Desember 1999`; null bila tanggalnya tidak valid. */
export function formatIsoDate(value?: string | null): string | null {
  const iso = normalizeIsoDate(value);
  const date = parseIsoDate(iso);
  return date ? dateFormatter.format(date) : null;
}
