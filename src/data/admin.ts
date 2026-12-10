import { apiRequest } from '@/lib/api-client';
import type {
  AdminOrderRecord,
  AdminUserRecord,
  CategoryRecord,
  SellerRecord,
  SubCategoryRecord,
} from '@/types/models';

interface DataResponse<T> {
  status: string;
  message?: string;
  data: T;
}

/* ── Users ── */

export async function listUsers(): Promise<AdminUserRecord[]> {
  const response = await apiRequest<DataResponse<AdminUserRecord[]>>('/admin/user');
  return response.data ?? [];
}

export async function getUser(id: number): Promise<AdminUserRecord> {
  const response = await apiRequest<DataResponse<AdminUserRecord>>(`/admin/user/${id}`);
  return response.data;
}

export async function createUser(input: {
  name: string;
  email: string;
  password: string;
  phone_number?: string;
}): Promise<void> {
  await apiRequest('/admin/user/create', { method: 'POST', body: input });
}

export async function updateUser(
  id: number,
  input: Partial<{ name: string; email: string; password: string; phone_number: string }>
): Promise<void> {
  await apiRequest(`/admin/user/update/${id}`, { method: 'PUT', body: input });
}

export async function deleteUser(id: number): Promise<void> {
  await apiRequest(`/admin/user/delete/${id}`, { method: 'DELETE' });
}

/* ── Sellers ── */

export async function listSellers(): Promise<SellerRecord[]> {
  const response = await apiRequest<DataResponse<SellerRecord[]>>('/admin/seller');
  return response.data ?? [];
}

export async function getSeller(id: number): Promise<SellerRecord> {
  const response = await apiRequest<DataResponse<SellerRecord>>(`/admin/seller/${id}`);
  return response.data;
}

export async function createSeller(input: {
  name: string;
  email: string;
  password: string;
  phone_number?: string;
  store_name?: string;
  store_address?: string;
  store_type?: string;
  store_description?: string;
  city?: string;
  province_name?: string;
  city_name?: string;
  district_name?: string;
  subdistrict_name?: string;
  zip_code?: string;
  subdistrict_id?: string;
}): Promise<void> {
  await apiRequest('/admin/seller/create', { method: 'POST', body: input });
}

export async function updateSeller(
  id: number,
  input: Partial<{
    name: string;
    email: string;
    password: string;
    phone_number: string;
    store_name: string;
    store_address: string;
    store_type: string;
    store_description: string;
    city: string;
    province_name: string;
    city_name: string;
    district_name: string;
    subdistrict_name: string;
    zip_code: string;
    subdistrict_id: string;
  }>
): Promise<void> {
  await apiRequest(`/admin/seller/update/${id}`, { method: 'PUT', body: input });
}

export async function deleteSeller(id: number): Promise<void> {
  await apiRequest(`/admin/seller/delete/${id}`, { method: 'DELETE' });
}

/* ── Categories ── */

export async function listCategories(): Promise<CategoryRecord[]> {
  const response = await apiRequest<DataResponse<CategoryRecord[]>>('/admin/product-categories');
  return response.data ?? [];
}

export async function createCategory(title: string): Promise<void> {
  await apiRequest('/admin/product-categories/create', { method: 'POST', body: { title } });
}

export async function updateCategory(id: number, title: string): Promise<void> {
  await apiRequest(`/admin/product-categories/update/${id}`, {
    method: 'PUT',
    body: { title },
  });
}

export async function deleteCategory(id: number): Promise<void> {
  await apiRequest(`/admin/product-categories/delete/${id}`, { method: 'DELETE' });
}

export async function listSubCategories(): Promise<SubCategoryRecord[]> {
  const response = await apiRequest<DataResponse<SubCategoryRecord[]>>(
    '/admin/sub-product-categories',
    { auth: false }
  );
  return response.data ?? [];
}

export async function createSubCategory(input: {
  title: string;
  sub_product_categories_id: number;
}): Promise<void> {
  await apiRequest('/admin/sub-product-categories/create', { method: 'POST', body: input });
}

export async function updateSubCategory(
  id: number,
  input: { title?: string; sub_product_categories_id?: number }
): Promise<void> {
  await apiRequest(`/admin/sub-product-categories/update/${id}`, {
    method: 'PUT',
    body: input,
  });
}

export async function deleteSubCategory(id: number): Promise<void> {
  await apiRequest(`/admin/sub-product-categories/delete/${id}`, { method: 'DELETE' });
}

/* ── Orders ── */

export async function listAdminOrders(): Promise<AdminOrderRecord[]> {
  const response = await apiRequest<DataResponse<AdminOrderRecord[]>>('/admin/order');
  return response.data ?? [];
}

export async function getAdminOrder(id: number): Promise<AdminOrderRecord> {
  const response = await apiRequest<DataResponse<AdminOrderRecord>>(`/admin/order/${id}`);
  return response.data;
}

export async function updateAdminOrderStatus(id: number, status: string): Promise<void> {
  await apiRequest(`/admin/order/${id}/status`, { method: 'PATCH', body: { status } });
}
