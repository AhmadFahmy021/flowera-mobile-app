import { apiRequest, appendFile, fileFromUri } from '@/lib/api-client';
import type {
  AddonProductRecord,
  OrderRecord,
  ProductApiRecord,
  ProductVariantRecord,
  SellerOrderRecord,
  StoreRecord,
  SubCategoryRecord,
} from '@/types/models';

interface DataResponse<T> {
  status: string;
  message?: string;
  data: T;
}

export async function getStore(): Promise<StoreRecord> {
  const response = await apiRequest<DataResponse<StoreRecord>>('/seller/store/detail');
  return response.data;
}

export async function createStore(input: {
  name: string;
  address: string;
  type: string;
  description: string;
  city: string;
  phoneNumber: string;
  province_name?: string;
  city_name?: string;
  district_name?: string;
  subdistrict_name?: string;
  zip_code?: string;
  subdistrict_id?: string;
}): Promise<void> {
  await apiRequest('/seller/store/create', { method: 'POST', body: input });
}

export async function updateStore(input: Partial<Parameters<typeof createStore>[0]>): Promise<void> {
  await apiRequest('/seller/store/update', { method: 'PUT', body: input });
}

export async function uploadStoreLogo(uri: string): Promise<void> {
  const form = new FormData();
  await appendFile(form, 'file', fileFromUri(uri));
  await apiRequest('/seller/store/upload/logo', { method: 'POST', formData: form });
}

export async function listSellerProducts(): Promise<ProductApiRecord[]> {
  try {
    const response = await apiRequest<DataResponse<ProductApiRecord[]>>('/seller/product');
    return response.data ?? [];
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('not found')) return [];
    throw error;
  }
}

export async function createProduct(input: {
  name: string;
  description?: string;
  isLifeFlower: boolean;
  price: number;
  weight: number;
  sub_product_categories_id: number;
}): Promise<number> {
  const response = await apiRequest<DataResponse<{ id: number }>>('/seller/product/create', {
    method: 'POST',
    body: input,
  });
  return response.data.id;
}

export async function updateProduct(
  productId: number,
  input: Partial<{
    name: string;
    description: string;
    isLifeFlower: boolean;
    price: number;
    weight: number;
    sub_product_categories_id: number;
  }>
): Promise<void> {
  await apiRequest(`/seller/product/update?product=${productId}`, {
    method: 'PUT',
    body: input,
  });
}

export async function deleteProduct(productId: number): Promise<void> {
  await apiRequest(`/seller/product/delete?product=${productId}`, { method: 'DELETE' });
}

export async function uploadProductImages(
  productId: number,
  uris: string[],
  defaultIndex = 0
): Promise<void> {
  const form = new FormData();
  for (const uri of uris) await appendFile(form, 'files', fileFromUri(uri));
  form.append('defaultIndex', String(defaultIndex));
  await apiRequest(`/seller/product/${productId}/images`, { method: 'POST', formData: form });
}

export async function setDefaultProductImage(
  productId: number,
  imageId: number
): Promise<void> {
  await apiRequest(`/seller/product/images/default/${imageId}`, {
    method: 'POST',
    body: { product_id: productId },
  });
}

export async function createVariant(input: {
  title: string;
  sub_title: string;
  price: number;
  product_id: number;
  imageUri?: string | null;
}): Promise<void> {
  const form = new FormData();
  form.append('title', input.title);
  form.append('sub_title', input.sub_title);
  form.append('price', String(input.price));
  form.append('product_id', String(input.product_id));
  if (input.imageUri) await appendFile(form, 'file', fileFromUri(input.imageUri));
  await apiRequest('/seller/product-variant/create', { method: 'POST', formData: form });
}

export async function updateVariant(
  variantId: number,
  input: {
    title: string;
    sub_title: string;
    price: number;
    product_id: number;
    imageUri?: string | null;
  }
): Promise<void> {
  const form = new FormData();
  form.append('title', input.title);
  form.append('sub_title', input.sub_title);
  form.append('price', String(input.price));
  form.append('product_id', String(input.product_id));
  if (input.imageUri) await appendFile(form, 'file', fileFromUri(input.imageUri));
  await apiRequest(`/seller/product-variant/update/${variantId}`, {
    method: 'PUT',
    formData: form,
  });
}

export async function deleteVariant(variantId: number): Promise<void> {
  await apiRequest(`/seller/product-variant/delete/${variantId}`, { method: 'DELETE' });
}

export async function createAddon(input: {
  title: string;
  price: number;
  product_id: number;
  imageUri?: string | null;
}): Promise<void> {
  const form = new FormData();
  form.append('title', input.title);
  form.append('price', String(input.price));
  form.append('product_id', String(input.product_id));
  if (input.imageUri) await appendFile(form, 'file', fileFromUri(input.imageUri));
  await apiRequest('/seller/addon-product/create', { method: 'POST', formData: form });
}

export async function updateAddon(
  addonId: number,
  input: { title: string; price: number; product_id: number; imageUri?: string | null }
): Promise<void> {
  const form = new FormData();
  form.append('title', input.title);
  form.append('price', String(input.price));
  form.append('product_id', String(input.product_id));
  if (input.imageUri) await appendFile(form, 'file', fileFromUri(input.imageUri));
  await apiRequest(`/seller/addon-product/update/${addonId}`, {
    method: 'PUT',
    formData: form,
  });
}

export async function deleteAddon(addonId: number): Promise<void> {
  await apiRequest(`/seller/addon-product/delete/${addonId}`, { method: 'DELETE' });
}

export async function listSellerOrders(): Promise<SellerOrderRecord[]> {
  const response = await apiRequest<DataResponse<SellerOrderRecord[]>>('/seller/order');
  return response.data ?? [];
}

export async function getSellerOrder(id: number): Promise<SellerOrderRecord> {
  const response = await apiRequest<DataResponse<SellerOrderRecord>>(`/seller/order/${id}`);
  const order = response.data;
  if (order.address) return order;

  // Detail pesanan tidak memuat alamat kirim; daftar pesanan memuatnya.
  const listed = await listSellerOrders().catch(() => []);
  return { ...order, address: listed.find((row) => row.id === id)?.address ?? null };
}

export async function updateSellerOrderStatus(
  orderId: number,
  status: string
): Promise<void> {
  await apiRequest(`/seller/order/${orderId}/status`, { method: 'PATCH', body: { status } });
}

export async function uploadOrderProof(
  orderId: number,
  uri: string,
  note?: string
): Promise<void> {
  const form = new FormData();
  await appendFile(form, 'file', fileFromUri(uri));
  if (note) form.append('note', note);
  await apiRequest(`/seller/order/${orderId}/upload-image`, {
    method: 'POST',
    formData: form,
  });
}

export async function getSubCategories(): Promise<SubCategoryRecord[]> {
  const response = await apiRequest<DataResponse<SubCategoryRecord[]>>(
    '/seller/product-categories/sub'
  );
  return response.data ?? [];
}

export async function listProductVariants(productId: number): Promise<ProductVariantRecord[]> {
  const response = await apiRequest<DataResponse<ProductVariantRecord[]>>(
    `/seller/product-variant?product=${productId}`
  );
  return response.data ?? [];
}

export async function listAddons(productId: number): Promise<AddonProductRecord[]> {
  const response = await apiRequest<DataResponse<AddonProductRecord[]>>(
    `/seller/addon-product?product=${productId}`
  );
  return response.data ?? [];
}

export async function getOrderForSeller(id: number): Promise<OrderRecord> {
  return getSellerOrder(id);
}
