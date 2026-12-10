import { RegionalApiBaseUrl } from '@/constants/api';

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
