/**
 * Memilih tujuan kurir untuk alamat hasil reverse geocode.
 *
 * Ongkir dihitung backend dari `zip_code` dan id tujuan kurir, jadi alamat yang
 * diisi otomatis harus memakai data tujuan yang benar-benar ada di sistem
 * kurir, bukan nama wilayah karangan. Hasil geocode karena itu dipakai sebagai
 * kunci pencarian, lalu hasil pencarian dinilai satu per satu.
 */

import type { ShippingDestination } from '@/types/models';
import type { GeoAddress } from '@/utils/geocode';
import { regionNameScore } from '@/utils/region-match';

/** Di bawah nilai ini sebuah nama dianggap tidak berhubungan. */
const MATCH_THRESHOLD = 50;

/** Kelurahan dan kecamatan menentukan hasil paling sempit di pencarian kurir. */
export function searchQueryFor(geo: GeoAddress): string {
  const parts = [geo.village, geo.district, geo.city].filter(
    (part): part is string => Boolean(part)
  );
  if (parts.length > 0) return parts.slice(0, 2).join(' ');
  return geo.postalCode ?? '';
}

/**
 * Tujuan kurir yang paling cocok, atau `null` bila tidak ada yang yakin.
 *
 * Dua syarat wajib: kota cocok dengan keyakinan tinggi ("Kota Bandung" =
 * "BANDUNG", tetapi "Kabupaten Bandung" ≠ "BANDUNG"), dan kelurahan ikut
 * dikenali — atau, bila geocoder tidak menyebut kelurahan, kode posnya sama
 * persis. Tanpa syarat kedua, kelurahan di kecamatan yang benar tetapi bukan
 * tempat pengguna (kode pos berbeda) akan terpilih dan ongkirnya salah.
 */
export function pickDestination(
  candidates: ShippingDestination[],
  geo: GeoAddress
): ShippingDestination | null {
  if (!geo.city) return null;

  let best: { destination: ShippingDestination; score: number } | null = null;

  for (const destination of candidates) {
    if (regionNameScore(geo.city, destination.city_name ?? '') < 92) continue;

    const postalMatch = Boolean(geo.postalCode) && geo.postalCode === destination.zip_code;
    const villageScore = geo.village
      ? regionNameScore(geo.village, destination.subdistrict_name ?? '')
      : 0;
    if (villageScore < MATCH_THRESHOLD && !postalMatch) continue;

    const districtScore = geo.district
      ? regionNameScore(geo.district, destination.district_name ?? '')
      : 0;
    const provinceScore = geo.province
      ? regionNameScore(geo.province, destination.province_name ?? '')
      : 0;

    const score =
      (villageScore / 100) * 4 +
      (districtScore / 100) * 3 +
      (provinceScore / 100) * 1 +
      (postalMatch ? 2 : 0);

    if (!best || score > best.score) best = { destination, score };
  }

  return best?.destination ?? null;
}
