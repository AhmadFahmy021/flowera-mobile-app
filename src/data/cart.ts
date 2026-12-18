import { resolveAssetUrl } from '@/constants/api';
import { apiRequest } from '@/lib/api-client';

/** Batas jumlah per baris, sama dengan `CART_MAX_QUANTITY` di backend. */
export const CART_MAX_QUANTITY = 99;

interface ApiCartItem {
  id: number;
  quantity: number;
  /** Harga satuan dari server, sudah termasuk add-on. */
  price: number;
  sub_total: number;
  product: {
    id: number;
    name: string;
    slug: string;
    price: number;
    weight: number;
    image: string | null;
    store: { id: number; name: string } | null;
  };
  variant: { id: number; title: string; price: number } | null;
  addons: { id: number; name: string; price: number }[];
}

interface ApiCartResponse {
  status: string;
  message?: string;
  data: { items: ApiCartItem[]; item_count: number; subtotal: number };
}

export interface CartItem {
  id: number;
  productId: number;
  productName: string;
  imageUrl: string | null;
  storeId: number;
  storeName: string;
  variantId: number | null;
  variantTitle: string | null;
  addons: { id: number; name: string; price: number }[];
  /** Harga satuan termasuk add-on. */
  price: number;
  weight: number;
  quantity: number;
}

export interface AddCartItemInput {
  productId: number;
  variantId?: number;
  addonIds: number[];
  quantity: number;
}

function mapCart(response: ApiCartResponse): CartItem[] {
  return (response.data?.items ?? []).map((item) => ({
    id: item.id,
    productId: item.product.id,
    productName: item.product.name,
    imageUrl: resolveAssetUrl(item.product.image),
    storeId: item.product.store?.id ?? 0,
    storeName: item.product.store?.name ?? 'Flowera',
    variantId: item.variant?.id ?? null,
    variantTitle: item.variant?.title ?? null,
    addons: item.addons ?? [],
    price: Number(item.price) || 0,
    weight: Number(item.product.weight) || 1000,
    quantity: item.quantity,
  }));
}

/** Setiap mutasi keranjang membalas isi keranjang terbaru. */
export async function fetchCart(): Promise<CartItem[]> {
  return mapCart(await apiRequest<ApiCartResponse>('/user/cart'));
}

export async function addCartItem(input: AddCartItemInput): Promise<CartItem[]> {
  return mapCart(
    await apiRequest<ApiCartResponse>('/user/cart', {
      method: 'POST',
      body: {
        product_id: input.productId,
        product_variant_id: input.variantId,
        quantity: input.quantity,
        addon_ids: input.addonIds,
      },
    })
  );
}

export async function updateCartItem(id: number, quantity: number): Promise<CartItem[]> {
  return mapCart(
    await apiRequest<ApiCartResponse>(`/user/cart/${id}`, { method: 'PATCH', body: { quantity } })
  );
}

export async function removeCartItem(id: number): Promise<CartItem[]> {
  return mapCart(await apiRequest<ApiCartResponse>(`/user/cart/${id}`, { method: 'DELETE' }));
}
