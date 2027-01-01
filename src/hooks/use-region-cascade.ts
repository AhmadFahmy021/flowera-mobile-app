import { useEffect, useState } from 'react';

import {
  getCities,
  getDistricts,
  getProvinces,
  getVillages,
  type RegionOption,
} from '@/data/regions';
import { regionNameScore } from '@/utils/region-match';

export interface RegionNames {
  province_name?: string;
  city_name?: string;
  district_name?: string;
  subdistrict_name?: string;
}

interface Lists {
  provinces: RegionOption[];
  cities: RegionOption[];
  districts: RegionOption[];
  villages: RegionOption[];
}

interface ListsState extends Lists {
  provincesLoaded: boolean;
  citiesKey: string | null;
  districtsKey: string | null;
  villagesKey: string | null;
  error: string | null;
}

const EMPTY_STATE: ListsState = {
  provinces: [],
  cities: [],
  districts: [],
  villages: [],
  provincesLoaded: false,
  citiesKey: null,
  districtsKey: null,
  villagesKey: null,
  error: null,
};

/**
 * Skor minimum agar isi form dianggap memilih salah satu opsi.
 *
 * Sama dengan ambang `resolveRegions`: nama boleh berbeda prefiks jenis wilayah
 * ("BANDUNG" vs "Kota Bandung"), tetapi bukan wilayah lain.
 */
const SELECT_MATCH_SCORE = 84;

/** Opsi yang paling mirip dengan nama terpilih; nama persis belum tentu ada. */
function matchOption(options: RegionOption[], name?: string): RegionOption | undefined {
  if (!name?.trim()) return undefined;

  let best: { option: RegionOption; score: number } | null = null;
  for (const option of options) {
    const score = regionNameScore(name, option.name);
    if (score >= SELECT_MATCH_SCORE && (!best || score > best.score)) {
      best = { option, score };
    }
  }
  return best?.option;
}

/**
 * Keeps four level lists in sync with the selected names.
 *
 * Nama adalah sumber kebenaran (backend menyimpan nama, bukan id wilayah), jadi
 * id hanya dipakai untuk memuat daftar anak dan untuk `subdistrict_id`.
 *
 * Setiap daftar menyimpan id induk yang sedang dimuat (`citiesKey` dan
 * seterusnya), sehingga daftar anak otomatis dianggap kosong saat induknya
 * berubah tanpa perlu `setState` di badan effect.
 *
 * Nama dicocokkan dengan skor, bukan persis: tombol "pakai lokasi" dan peta
 * mengisi wilayah dari geocoder yang bisa menulis "Kota Bandung" atau
 * "BANDUNG", sedangkan daftar wilayah memakai ejaan sendiri.
 */
export function useRegionCascade(
  names: RegionNames,
  onChange: (patch: RegionNames) => void
): Lists & {
  loading: Partial<Record<keyof Lists, boolean>>;
  error: string | null;
  villageId: string | null;
  /** Nama kecamatan terisi tetapi tidak ada di daftar, jadi kelurahan terkunci. */
  districtUnknown: boolean;
  selectProvince: (option: RegionOption) => void;
  selectCity: (option: RegionOption) => void;
  selectDistrict: (option: RegionOption) => void;
  selectVillage: (option: RegionOption) => void;
} {
  const [state, setState] = useState<ListsState>(EMPTY_STATE);

  const provinceId = matchOption(state.provinces, names.province_name)?.id;
  const cityId = matchOption(state.cities, names.city_name)?.id;
  const districtId = matchOption(state.districts, names.district_name)?.id;

  const cities = state.citiesKey !== null && state.citiesKey === provinceId ? state.cities : [];
  const districts =
    state.districtsKey !== null && state.districtsKey === cityId ? state.districts : [];
  const villages =
    state.villagesKey !== null && state.villagesKey === districtId ? state.villages : [];
  const villageId = matchOption(villages, names.subdistrict_name)?.id ?? null;

  useEffect(() => {
    if (state.provincesLoaded) return;
    let active = true;
    getProvinces()
      .then((data) => {
        if (active) setState((current) => ({ ...current, provinces: data, provincesLoaded: true }));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setState((current) => ({
          ...current,
          provincesLoaded: true,
          error: caught instanceof Error ? caught.message : 'Data provinsi gagal dimuat.',
        }));
      });
    return () => {
      active = false;
    };
  }, [state.provincesLoaded]);

  useEffect(() => {
    if (!provinceId || state.citiesKey === provinceId) return;
    let active = true;
    getCities(provinceId)
      .then((data) => {
        if (active) setState((current) => ({ ...current, cities: data, citiesKey: provinceId }));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setState((current) => ({
          ...current,
          cities: [],
          citiesKey: provinceId,
          error: caught instanceof Error ? caught.message : 'Data kota gagal dimuat.',
        }));
      });
    return () => {
      active = false;
    };
  }, [provinceId, state.citiesKey]);

  useEffect(() => {
    if (!cityId || state.districtsKey === cityId) return;
    let active = true;
    getDistricts(cityId)
      .then((data) => {
        if (active) setState((current) => ({ ...current, districts: data, districtsKey: cityId }));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setState((current) => ({
          ...current,
          districts: [],
          districtsKey: cityId,
          error: caught instanceof Error ? caught.message : 'Data kecamatan gagal dimuat.',
        }));
      });
    return () => {
      active = false;
    };
  }, [cityId, state.districtsKey]);

  useEffect(() => {
    if (!districtId || state.villagesKey === districtId) return;
    let active = true;
    getVillages(districtId)
      .then((data) => {
        if (active) setState((current) => ({ ...current, villages: data, villagesKey: districtId }));
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setState((current) => ({
          ...current,
          villages: [],
          villagesKey: districtId,
          error: caught instanceof Error ? caught.message : 'Data kelurahan gagal dimuat.',
        }));
      });
    return () => {
      active = false;
    };
  }, [districtId, state.villagesKey]);

  return {
    provinces: state.provinces,
    cities,
    districts,
    villages,
    loading: {
      provinces: !state.provincesLoaded,
      cities: Boolean(provinceId) && state.citiesKey !== provinceId,
      districts: Boolean(cityId) && state.districtsKey !== cityId,
      villages: Boolean(districtId) && state.villagesKey !== districtId,
    },
    error: state.error,
    villageId,
    districtUnknown: Boolean(names.district_name?.trim()) && districts.length > 0 && !districtId,
    selectProvince: (option) => {
      setState((current) => ({ ...current, error: null }));
      onChange({
        province_name: option.name,
        city_name: '',
        district_name: '',
        subdistrict_name: '',
      });
    },
    selectCity: (option) => {
      onChange({ city_name: option.name, district_name: '', subdistrict_name: '' });
    },
    selectDistrict: (option) => {
      onChange({ district_name: option.name, subdistrict_name: '' });
    },
    selectVillage: (option) => {
      onChange({ subdistrict_name: option.name });
    },
  };
}
