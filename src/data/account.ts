import { apiRequest } from '@/lib/api-client';
import type {
  Address,
  AddressInput,
  ProfileDetail,
  ShippingCost,
  ShippingDestination,
} from '@/types/models';

interface DataResponse<T> {
  status: string;
  data: T;
}

export async function listAddresses(): Promise<Address[]> {
  const response = await apiRequest<DataResponse<Address[]>>('/user/address');
  return response.data ?? [];
}

export async function getAddress(id: number): Promise<Address> {
  const response = await apiRequest<DataResponse<Address>>(`/user/address/${id}`);
  return response.data;
}

export async function createAddress(input: AddressInput): Promise<void> {
  await apiRequest('/user/address', { method: 'POST', body: input });
}

export async function updateAddress(id: number, input: Partial<AddressInput>): Promise<void> {
  await apiRequest(`/user/address/${id}`, { method: 'PATCH', body: input });
}

export async function deleteAddress(id: number): Promise<void> {
  await apiRequest(`/user/address/${id}`, { method: 'DELETE' });
}

export async function getProfile(): Promise<ProfileDetail> {
  const response = await apiRequest<DataResponse<ProfileDetail>>('/user/profile/detail');
  return response.data;
}

export async function searchDestinations(search: string): Promise<ShippingDestination[]> {
  const query = encodeURIComponent(search);
  const response = await apiRequest<DataResponse<ShippingDestination[]>>(
    `/user/shipping/destinations?search=${query}&limit=30&offset=0`
  );
  return response.data ?? [];
}

export async function getShippingCost(
  origin: string,
  destination: string,
  weight: number,
  courier: string
): Promise<ShippingCost[]> {
  const params = new URLSearchParams({
    origin,
    destination,
    weight: String(weight),
    courier,
  });
  const response = await apiRequest<DataResponse<ShippingCost[]>>(
    `/user/shipping/cost?${params.toString()}`
  );
  return response.data ?? [];
}
