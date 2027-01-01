import { RegionalApiBaseUrl } from '@/constants/api';
import { regionNameScore } from '@/utils/region-match';

export interface RegionOption {
  id: string;
  name: string;
  parentId?: string;
}

interface RegionResponse {
  status: boolean;
  statusCode: number;
  message: string;
  data: RegionOption[];
}

type Level = 'provinces' | 'cities' | 'districts' | 'villages';

async function fetchRegions(level: Level, parentId?: string): Promise<RegionOption[]> {
  const path = parentId ? `/${level}/${encodeURIComponent(parentId)}` : `/${level}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(`${RegionalApiBaseUrl}${path}`, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Data wilayah gagal dimuat (${response.status}).`);
    }

    const payload = (await response.json()) as RegionResponse;
    return Array.isArray(payload?.data) ? payload.data : [];
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Data wilayah terlalu lama dimuat. Periksa koneksi lalu coba lagi.');
    }
    throw new Error(
      error instanceof Error ? error.message : 'Data wilayah gagal dimuat.'
    );
  } finally {
    clearTimeout(timer);
  }
}

export function getProvinces(): Promise<RegionOption[]> {
  return fetchRegions('provinces');
}

export function getCities(provinceId: string): Promise<RegionOption[]> {
  return fetchRegions('cities', provinceId);
}

export function getDistricts(cityId: string): Promise<RegionOption[]> {
  return fetchRegions('districts', cityId);
}

export function getVillages(districtId: string): Promise<RegionOption[]> {
  return fetchRegions('villages', districtId);
}

/** Nama wilayah dari geocoder atau data kurir; semuanya opsional. */
export interface RegionQuery {
  province?: string;
  city?: string;
  district?: string;
  village?: string;
}

/** Nama kanonik dari daftar wilayah, siap dipakai sebagai isi form. */
export interface ResolvedRegions {
  province_name?: string;
  city_name?: string;
  district_name?: string;
  subdistrict_name?: string;
  subdistrict_id?: string;
}

/**
 * Skor minimum agar sebuah nama dianggap wilayah yang sama.
 *
 * 84 hanya tercapai bila nama dasarnya sama persis (jenis kota/kabupaten boleh
 * berbeda di satu sisi), sehingga "Kabupaten Bandung" tidak pernah dipakai
 * sebagai "Kota Bandung" walaupun keduanya berbagi satu kata.
 */
const REGION_MATCH_SCORE = 84;

/**
 * Semua pilihan yang namanya cukup mirip, skor tertinggi lebih dulu.
 *
 * Pencocokan nama persis selalu gagal: geocoder menulis "Kota Bandung" dan
 * data kurir "BANDUNG", sedangkan daftar wilayah memakai "Kota Bandung".
 */
function rankOptions(
  options: RegionOption[],
  name: string | undefined
): RegionOption[] {
  if (!name?.trim()) return [];

  return options
    .map((option) => ({ option, score: regionNameScore(name, option.name) }))
    .filter((entry) => entry.score >= REGION_MATCH_SCORE)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.option);
}

function bestOption(
  options: RegionOption[],
  name: string | undefined
): RegionOption | undefined {
  return rankOptions(options, name)[0];
}

/** Permintaan kelurahan yang berjalan bersamaan saat mencari satu kabupaten. */
const VILLAGE_BATCH_SIZE = 8;

interface VillageMatch {
  district: RegionOption;
  village: RegionOption;
}

/**
 * Mencari kecamatan dari nama kelurahan di satu kota.
 *
 * Semua kecamatan diperiksa karena satu kabupaten bisa punya beberapa desa
 * bernama sama; kalau begitu hasilnya `null` supaya pengguna memilih sendiri,
 * bukan mendapat kecamatan yang salah.
 */
async function findVillageInCity(
  districts: RegionOption[],
  name: string
): Promise<VillageMatch | null> {
  const matches: VillageMatch[] = [];

  for (let start = 0; start < districts.length; start += VILLAGE_BATCH_SIZE) {
    const batch = districts.slice(start, start + VILLAGE_BATCH_SIZE);
    const lists = await Promise.all(batch.map((district) => getVillages(district.id)));
    lists.forEach((villages, index) => {
      const village = bestOption(villages, name);
      if (village) matches.push({ district: batch[index], village });
    });
    if (matches.length > 1) return null;
  }

  return matches[0] ?? null;
}

/** Batas kandidat kota yang diperiksa; cukup untuk nama yang benar-benar ambigu. */
const MAX_CITY_CANDIDATES = 4;

/**
 * Menerjemahkan nama wilayah bebas menjadi nama kanonik daftar wilayah.
 *
 * Nama adalah sumber kebenaran form (backend menyimpan nama, bukan id), jadi
 * hasil geocoder/data kurir tidak boleh dipakai apa adanya: dropdown hanya bisa
 * menampilkan opsi yang namanya sama persis dengan isi form. Id wilayah juga
 * diambil di sini supaya `subdistrict_id` memakai ruang id yang sama dengan
 * pilihan manual.
 *
 * Nama kota tidak selalu menentukan satu wilayah: "BANDUNG" bisa berarti
 * Kabupaten Bandung maupun Kota Bandung, dan keduanya sama-sama cocok secara
 * nama. Kandidat kota diperiksa lewat kecamatan/kelurahannya, jadi yang dipilih
 * adalah kota yang benar-benar berisi wilayah yang dimaksud.
 *
 * Kalau kecamatannya tidak disebut atau tidak dikenali, kecamatan dicari dari
 * nama kelurahan. Bila tetap tidak ketemu, field itu dibiarkan kosong.
 */
export async function resolveRegions(query: RegionQuery): Promise<ResolvedRegions> {
  const province = bestOption(await getProvinces(), query.province);
  if (!province) return {};

  const cities = rankOptions(await getCities(province.id), query.city);
  if (cities.length === 0) return { province_name: province.name };

  let fallback: ResolvedRegions | null = null;

  for (const city of cities.slice(0, MAX_CITY_CANDIDATES)) {
    const district = bestOption(await getDistricts(city.id), query.district);
    if (!district) continue;

    const candidate: ResolvedRegions = {
      province_name: province.name,
      city_name: city.name,
      district_name: district.name,
    };
    // Tanpa nama kelurahan, kecamatan sudah cukup menentukan kota yang benar.
    if (!query.village?.trim()) return candidate;

    const village = bestOption(await getVillages(district.id), query.village);
    if (village) {
      candidate.subdistrict_name = village.name;
      candidate.subdistrict_id = village.id;
      return candidate;
    }

    // Kecamatan cocok tetapi kelurahan tidak: kota lain bisa punya kecamatan
    // bernama sama, jadi kandidat ini hanya dipakai bila tidak ada yang cocok.
    fallback ??= candidate;
  }

  if (fallback) return fallback;

  const village = query.village?.trim();
  const city = cities[0];
  const cityOnly: ResolvedRegions = { province_name: province.name, city_name: city.name };
  if (!village) return cityOnly;

  const districts = await getDistricts(city.id);
  // Gagal mencari kelurahan tidak boleh menghapus provinsi dan kota yang sudah cocok.
  const match = await findVillageInCity(districts, village).catch(() => null);
  if (match) {
    return {
      ...cityOnly,
      district_name: match.district.name,
      subdistrict_name: match.village.name,
      subdistrict_id: match.village.id,
    };
  }
  return cityOnly;
}
