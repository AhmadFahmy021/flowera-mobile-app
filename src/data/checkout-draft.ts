import { resolveAssetUrl } from '@/constants/api';
import type { CheckoutItemInput } from '@/types/models';

export interface CheckoutDraft {
  productId: number;
  productName: string;
  imageUrl?: string | null;
  storeId: number;
  storeName: string;
  price: number;
  weight: number;
  variantId?: number;
  variantTitle?: string;
  addonIds: number[];
  addons: { name: string; price: number }[];
  quantity: number;
  note?: string;
}

let draft: CheckoutDraft | null = null;

export function setCheckoutDraft(next: CheckoutDraft): void {
  draft = next;
}

export function getCheckoutDraft(): CheckoutDraft | null {
  return draft;
}

export function clearCheckoutDraft(): void {
  draft = null;
}

export function draftImage(draftItem: CheckoutDraft): string | null {
  return resolveAssetUrl(draftItem.imageUrl);
}

export function buildCheckoutItem(draftItem: CheckoutDraft): CheckoutItemInput {
  return {
    product_id: draftItem.productId,
    product_variant_id: draftItem.variantId,
    quantity: draftItem.quantity,
    addon_product:
      draftItem.addons.length > 0
        ? JSON.stringify(draftItem.addons.map((addon) => ({ name: addon.name, price: addon.price })))
        : undefined,
    store_id: draftItem.storeId,
    weight_gram: draftItem.weight,
  };
}
