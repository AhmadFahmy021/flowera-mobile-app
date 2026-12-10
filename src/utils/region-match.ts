/**
 * Pencocokan nama wilayah antara hasil reverse geocode dan data wilayah
 * aplikasi/kurir.
 *
 * Sumbernya tidak seragam: geocoder menulis "Kota Bandung" atau "Daerah Khusus
 * Ibukota Jakarta", data kurir menulis "BANDUNG" dan "DKI JAKARTA", sedangkan
 * daftar wilayah aplikasi memakai "Kota Bandung" dan "Dki Jakarta". Karena itu
 * nama dinormalkan dulu, dan jenis wilayah (kota/kabupaten) dipisah dari nama
 * dasarnya supaya "Kota Bandung" tidak tertukar dengan "Kabupaten Bandung".
 */

export type RegionKind = 'kota' | 'kabupaten' | 'unknown';

export interface NormalizedRegionName {
  /** Nama tanpa prefiks jenis wilayah, huruf kecil, tanpa tanda baca. */
  base: string;
  kind: RegionKind;
}

/** Frasa yang dibuang utuh; kalau dipotong per kata, sisanya jadi noise. */
const DROP_PHRASES = ['daerah khusus ibukota', 'daerah istimewa', 'kota administrasi'];

/** Kata tunggal yang juga dibuang: prefiks jenis wilayah dan singkatannya. */
const DROP_WORDS = [
  'kota',
  'kabupaten',
  'kab',
  'provinsi',
  'prov',
  'dki',
  'di',
  'administrasi',
  'nad',
];

export function normalizeRegionName(raw: string): NormalizedRegionName {
  let value = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  let kind: RegionKind = 'unknown';
  if (/\b(?:kabupaten|kab)\b/.test(value)) kind = 'kabupaten';
  else if (/\bkota\b/.test(value)) kind = 'kota';

  for (const phrase of DROP_PHRASES) {
    value = value.replace(new RegExp(`\\b${phrase}\\b`, 'g'), ' ');
  }
  for (const word of DROP_WORDS) {
    value = value.replace(new RegExp(`\\b${word}\\b`, 'g'), ' ');
  }

  return { base: value.replace(/\s+/g, ' ').trim(), kind };
}

function tokensOf(base: string): string[] {
  return base.split(' ').filter(Boolean);
}

/**
 * Kemiripan dua nama wilayah sebagai rasio kata yang beririsan (0–1).
 *
 * Berbasis kata, bukan substring, karena ejaan kurir sering mengulang atau
 * menyingkat nama: "Dauh Puri Kelod" berbagi 3 dari 4 kata dengan "DAUH PURI
 * KLOD/KELOD" (0,75), sedangkan "DAUH PURI" hanya 2 dari 3 (0,67). Substring
 * menilai keduanya sama dan bisa memilih kelurahan yang salah.
 */
function tokenOverlap(left: string, right: string): number {
  const a = tokensOf(left);
  const b = tokensOf(right);
  if (a.length === 0 || b.length === 0) return 0;

  const remaining = [...b];
  let shared = 0;
  for (const token of a) {
    const index = remaining.indexOf(token);
    if (index >= 0) {
      shared += 1;
      remaining.splice(index, 1);
    }
  }

  return shared / (a.length + b.length - shared);
}

/**
 * Skor 0–100 untuk sepasang nama wilayah.
 *
 * 100 = sama persis termasuk jenisnya, 84–92 = sama tetapi satu sisi tidak
 * menyebut jenisnya, 0–75 = sebagian kata beririsan, 0 = tidak cocok. Bila satu
 * sisi tidak menyebut jenisnya, kota diunggulkan: daftar wilayah menamai
 * kabupaten tanpa prefiks, sedangkan geocoder selalu menulis "Kabupaten …",
 * jadi yang tanpa prefiks lebih sering merujuk wilayah perkotaan.
 */
export function regionNameScore(candidate: string, option: string): number {
  const left = normalizeRegionName(candidate);
  const right = normalizeRegionName(option);

  if (!left.base || !right.base) return 0;

  if (left.base === right.base) {
    if (left.kind === right.kind) return 100;
    if (left.kind !== 'unknown' && right.kind !== 'unknown') return 0;

    const known = left.kind === 'unknown' ? right.kind : left.kind;
    if (known === 'kota') return 92;
    return 84;
  }

  const overlap = tokenOverlap(left.base, right.base);
  return overlap >= 0.5 ? Math.round(overlap * 75) : 0;
}
