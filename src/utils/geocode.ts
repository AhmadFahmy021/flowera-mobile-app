/**
 * Penerjemah respons reverse geocode Nominatim menjadi komponen alamat
 * Indonesia.
 *
 * Modul ini murni (tanpa Expo/React Native) supaya setiap bentuk respons bisa
 * diuji langsung, karena Nominatim tidak menaruh komponen administratif di
 * kolom yang sama untuk setiap daerah: Jakarta tidak punya `state` dan memakai
 * `city` untuk kota administrasi, Bali memakai `town` untuk kecamatan, dan
 * Palembang memakai `city_district`.
 */

export interface GeoAddress {
  /** Jalan + nomor rumah, kalau geocoder menyebutkannya. */
  street?: string;
  village?: string;
  district?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  /** Alamat lengkap dari geocoder, dipakai sebagai cadangan. */
  displayName?: string;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  village?: string;
  hamlet?: string;
  city_district?: string;
  district?: string;
  municipality?: string;
  town?: string;
  county?: string;
  city?: string;
  state?: string;
  postcode?: string;
}

export interface NominatimReverseResponse {
  display_name?: string;
  address?: NominatimAddress;
}

/** "RW 05" dan sejenisnya bukan nama wilayah administratif. */
const NOISE_SEGMENT = /^(?:rw|rt)\s*\d+$/i;

function clean(value: string | null | undefined): string | undefined {
  const trimmed = (value ?? '').replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed : undefined;
}


/**
 * Nama wilayah pertama yang valid.
 *
 * Nominatim kadang mengisi kolom wilayah dengan nomor ("03" untuk nomor rumah
 * atau gang); itu bukan kelurahan dan akan mengacaukan pencocokan tujuan kurir.
 */
function firstPlace(values: (string | undefined)[]): string | undefined {
  for (const value of values) {
    const name = clean(value);
    if (name && /\p{L}/u.test(name)) return name;
  }
  return undefined;
}
function displaySegments(displayName?: string): string[] {
  return (displayName ?? '')
    .split(',')
    .map((segment) => segment.trim())
    .filter((segment) => segment.length > 0 && !NOISE_SEGMENT.test(segment));
}

/**
 * Nama provinsi tidak muncul di `address.state` untuk DKI Jakarta, hanya di
 * alamat lengkap ("…, Daerah Khusus Ibukota Jakarta, 10110, Indonesia").
 */
function provinceFromDisplayName(displayName?: string): string | undefined {
  return displaySegments(displayName).find((segment) =>
    /^(?:daerah (?:khusus|istimewa)|provinsi)\b/i.test(segment)
  );
}

/** Segmen tepat sebelum nama kota: kecamatan, kalau geocoder tidak memberi tag. */
function districtBeforeCity(
  displayName: string | undefined,
  city: string | undefined
): string | undefined {
  if (!city) return undefined;
  const segments = displaySegments(displayName);
  const index = segments.findIndex(
    (segment) => segment.localeCompare(city, 'id', { sensitivity: 'base' }) === 0
  );
  if (index <= 0) return undefined;

  const previous = segments[index - 1];
  // Kode pos tidak pernah menjadi kecamatan.
  return /^\d{4,6}$/.test(previous) ? undefined : previous;
}

export function parseNominatimReverse(payload: NominatimReverseResponse): GeoAddress {
  const address = payload.address ?? {};
  const displayName = clean(payload.display_name);

  const city = clean(address.city) ?? clean(address.town) ?? clean(address.county);
  const town = clean(address.town);
  const village = firstPlace([
    address.village,
    address.hamlet,
    address.suburb,
    address.neighbourhood,
    address.quarter,
  ]);
  const taggedDistrict =
    clean(address.district) ??
    clean(address.city_district) ??
    clean(address.municipality) ??
    (town && town !== city ? town : undefined);
  // Di banyak kabupaten kecamatan tidak disebut sama sekali, sehingga segmen
  // sebelum nama kota adalah desanya ("Tegalgondo, Kabupaten Malang"). Tebakan
  // itu dibuang; `resolveRegions` mencari kecamatannya dari nama desa.
  const guessedDistrict = districtBeforeCity(displayName, city);
  const district =
    taggedDistrict ?? (guessedDistrict !== village ? guessedDistrict : undefined);

  const houseNumber = clean(address.house_number);
  const road = clean(address.road);

  return {
    street: road ? (houseNumber ? `${road} No. ${houseNumber}` : road) : undefined,
    // Nama yang sama kadang muncul di dua tingkat ("Gambir" kelurahan dan
    // kecamatan); cukup ditampilkan sekali.
    village: village !== city ? village : undefined,
    district: district !== city ? district : undefined,
    city,
    province: clean(address.state) ?? provinceFromDisplayName(displayName),
    postalCode: clean(address.postcode),
    displayName,
  };
}

/** Alamat jalan hasil geocoder, atau nama tempat sebagai cadangan. */
export function addressLine(geo: GeoAddress): string {
  if (geo.street) return geo.street;
  return displaySegments(geo.displayName)[0] ?? '';
}
