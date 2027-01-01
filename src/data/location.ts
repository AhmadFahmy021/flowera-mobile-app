import * as Location from 'expo-location';

import { searchDestinations } from '@/data/account';
import { resolveRegions, type ResolvedRegions } from '@/data/regions';
import type { AddressInput } from '@/types/models';
import { pickDestination, searchQueryFor } from '@/utils/destination-match';
import { addressLine, parseNominatimReverse, type GeoAddress } from '@/utils/geocode';

export type LocationErrorCode = 'denied' | 'disabled' | 'timeout' | 'geocode' | 'network';

/** Kegagalan pengisian alamat; `message` sudah siap ditampilkan ke pengguna. */
export class LocationError extends Error {
  readonly code: LocationErrorCode;

  constructor(code: LocationErrorCode, message: string) {
    super(message);
    this.name = 'LocationError';
    this.code = code;
  }
}

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface LocatedAddress {
  /** Alamat jalan hasil geocoder ("Jalan II ITB No. 10-12"). */
  address: string;
  /** Komponen wilayah mentah dari geocoder, untuk pesan ke pengguna. */
  geo: GeoAddress;
  /** Nama wilayah kanonik; tingkat yang tidak dikenali dibiarkan kosong. */
  regions: ResolvedRegions;
  /** Kode pos yang bisa dipakai menghitung ongkir; kosong bila tidak diketahui. */
  zipCode: string;
  /** Titik yang dipakai, untuk membuka peta pada posisi yang sama. */
  coordinates: Coordinates;
}

const FIX_TIMEOUT_MS = 20_000;
const GEOCODE_TIMEOUT_MS = 15_000;
/** Batas tunggu posisi untuk memusatkan peta; boleh lebih pendek dari fix alamat. */
const MAP_CENTER_TIMEOUT_MS = 4_000;

/**
 * Satu posisi perangkat.
 *
 * `getCurrentPositionAsync` menunggu fix GPS dan bisa menggantung lama di dalam
 * ruangan, jadi dipagari batas waktu sendiri: tanpa itu tombol "pakai lokasi"
 * berputar tanpa akhir dan pengguna tidak tahu harus berbuat apa.
 */
async function readPosition(): Promise<Coordinates> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new LocationError(
      'denied',
      permission.canAskAgain
        ? 'Izin lokasi dibutuhkan untuk mengisi alamat dari posisi kamu.'
        : 'Izin lokasi sudah ditolak. Aktifkan lewat pengaturan perangkat, lalu coba lagi.'
    );
  }

  if (!(await Location.hasServicesEnabledAsync())) {
    throw new LocationError('disabled', 'GPS belum aktif. Nyalakan lokasi pada perangkat.');
  }

  const TIMEOUT = Symbol('timeout');
  const { promise: timeout, resolve: expire } = Promise.withResolvers<typeof TIMEOUT>();
  const timer = setTimeout(() => expire(TIMEOUT), FIX_TIMEOUT_MS);

  try {
    const result = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      timeout,
    ]);

    if (result === TIMEOUT) {
      throw new LocationError(
        'timeout',
        'Lokasi terlalu lama dibaca. Coba lagi di tempat terbuka.'
      );
    }

    return { latitude: result.coords.latitude, longitude: result.coords.longitude };
  } catch (caught) {
    if (caught instanceof LocationError) throw caught;
    throw new LocationError(
      'disabled',
      caught instanceof Error && /unavailable|disabled/i.test(caught.message)
        ? 'Lokasi tidak tersedia. Aktifkan GPS lalu coba lagi.'
        : 'Lokasi gagal dibaca. Coba lagi.'
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reverse geocode lewat Nominatim karena `expo-location` tidak punya geocoder di
 * web, sedangkan Nominatim mengizinkan pemanggilan dari klien (header CORS `*`).
 * Satu permintaan per aksi pengguna, dengan identitas aplikasi di `User-Agent`
 * sesuai kebijakan pemakaiannya.
 */
async function reverseGeocode(latitude: number, longitude: number): Promise<GeoAddress> {
  const url =
    'https://nominatim.openstreetmap.org/reverse?format=jsonv2' +
    `&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1&accept-language=id`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), GEOCODE_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        // Browser menolak header ini; di native dipakai sebagai identitas.
        'User-Agent': 'Flowera-Mobile-App/1.0 (alamat pengiriman)',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new LocationError('geocode', 'Alamat tidak ditemukan dari lokasi ini.');
    }

    const geo = parseNominatimReverse(await response.json());
    if (!geo.city && !geo.district && !geo.village) {
      throw new LocationError('geocode', 'Alamat tidak ditemukan dari lokasi ini.');
    }
    return geo;
  } catch (caught) {
    if (caught instanceof LocationError) throw caught;
    throw new LocationError(
      'network',
      caught instanceof Error && caught.name === 'AbortError'
        ? 'Pencarian alamat terlalu lama. Periksa koneksi lalu coba lagi.'
        : 'Pencarian alamat gagal. Periksa koneksi lalu coba lagi.'
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Kode pos cadangan dari data tujuan kurir.
 *
 * Geocoder tidak selalu menyebut kode pos, sedangkan ongkir dihitung dari kode
 * pos; pencarian kurir dipakai hanya sebagai cadangan, dan kegagalannya tidak
 * membatalkan pengisian alamat.
 */
async function courierPostalCode(geo: GeoAddress): Promise<string | null> {
  try {
    const candidates = await searchDestinations(searchQueryFor(geo));
    return pickDestination(candidates, geo)?.zip_code ?? null;
  } catch {
    return null;
  }
}

/**
 * Alamat lengkap untuk satu titik, dipakai tombol "pakai lokasi" maupun peta.
 *
 * Nama wilayah tidak dipakai apa adanya: data kurir menulis "BANDUNG" sedangkan
 * daftar wilayah aplikasi menulis "Kota Bandung", dan dropdown hanya bisa
 * menampilkan opsi yang namanya sama dengan isi form. Karena itu nama dicocokkan
 * ke daftar wilayah lebih dulu, sekaligus mengambil `subdistrict_id` dari ruang
 * id yang sama dengan pilihan manual.
 *
 * Tingkat yang tidak dikenali dikosongkan, bukan diisi nama mentah: nama yang
 * tidak ada di daftar membuat dropdown di bawahnya terkunci tanpa penjelasan.
 */
export async function resolveCoordinates(coordinates: Coordinates): Promise<LocatedAddress> {
  const geo = await reverseGeocode(coordinates.latitude, coordinates.longitude);

  const [resolved, courierZip] = await Promise.all([
    resolveRegions({
      province: geo.province,
      city: geo.city,
      district: geo.district,
      village: geo.village,
    }).catch(
      // Daftar wilayah tidak bisa dimuat, jadi nama dari peta lebih berguna
      // daripada form kosong yang tidak bisa diisi.
      (): ResolvedRegions => ({
        province_name: geo.province,
        city_name: geo.city,
        district_name: geo.district,
        subdistrict_name: geo.village,
      })
    ),
    geo.postalCode ? Promise.resolve(null) : courierPostalCode(geo),
  ]);

  return {
    address: addressLine(geo),
    geo,
    coordinates,
    regions: resolved,
    zipCode: geo.postalCode ?? courierZip ?? '',
  };
}

/** Alamat untuk posisi pengguna sekarang. */
export async function locateAddress(): Promise<LocatedAddress> {
  return resolveCoordinates(await readPosition());
}

/**
 * Posisi terakhir yang bisa dibaca tanpa meminta izin atau menunggu lama.
 *
 * Dipakai hanya untuk memusatkan peta: kalau izin sudah ada dan perangkat
 * punya fix terakhir, peta langsung terbuka di sekitar pengguna. Kegagalan di
 * sini bukan kesalahan yang perlu ditampilkan.
 */
export async function currentPointOrNull(): Promise<Coordinates | null> {
  try {
    const permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return null;

    const last = await Location.getLastKnownPositionAsync();
    if (last) {
      return { latitude: last.coords.latitude, longitude: last.coords.longitude };
    }

    const TIMEOUT = Symbol('timeout');
    const { promise: timeout, resolve: expire } = Promise.withResolvers<typeof TIMEOUT>();
    const timer = setTimeout(() => expire(TIMEOUT), MAP_CENTER_TIMEOUT_MS);

    try {
      const result = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }),
        timeout,
      ]);
      if (result === TIMEOUT) return null;
      return { latitude: result.coords.latitude, longitude: result.coords.longitude };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

/** Patch form alamat dari satu titik; semua field wilayah selalu ditulis ulang. */
export function locatedAddressPatch(located: LocatedAddress): Partial<AddressInput> {
  const { regions } = located;
  const patch: Partial<AddressInput> = {
    province_name: regions.province_name ?? '',
    city_name: regions.city_name ?? '',
    district_name: regions.district_name ?? '',
    subdistrict_name: regions.subdistrict_name ?? '',
    subdistrict_id: regions.subdistrict_id ?? '',
    zip_code: located.zipCode,
  };

  // Geocoder bisa tidak menemukan nama jalan sama sekali; alamat yang sudah
  // diketik pengguna lebih baik dipertahankan daripada dihapus.
  if (located.address) patch.address = located.address;

  return patch;
}
