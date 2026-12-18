import type { CheckoutItemInput } from '@/types/models';

export interface CheckoutDraftItem {
  productId: number;
  productName: string;
  imageUrl?: string | null;
  storeId: number;
  storeName: string;
  /** Harga satuan termasuk add-on. */
  price: number;
  weight: number;
  variantId?: number;
  variantTitle?: string;
  addons: { name: string; price: number }[];
  quantity: number;
  /** Baris keranjang asal; dihapus dari keranjang setelah pesanan dibuat. */
  cartItemId?: number;
}

let draft: CheckoutDraftItem[] = [];

/** Produk yang akan dibayar: satu dari Beli Sekarang, atau seisi keranjang. */
export function setCheckoutDraft(next: CheckoutDraftItem[]): void {
  draft = next;
}

export function getCheckoutDraft(): CheckoutDraftItem[] {
  return draft;
}

export function clearCheckoutDraft(): void {
  draft = [];
}

export function buildCheckoutItem(item: CheckoutDraftItem): CheckoutItemInput {
  return {
    product_id: item.productId,
    product_variant_id: item.variantId,
    quantity: item.quantity,
    addon_product: item.addons.length > 0 ? JSON.stringify(item.addons) : undefined,
    store_id: item.storeId,
    weight_gram: item.weight,
  };
}
