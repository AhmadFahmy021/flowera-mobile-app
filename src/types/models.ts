export type ProfileRole = 'customer' | 'seller' | 'admin';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  phone_number?: string | null;
  avatar?: string | null;
  roles: string[];
}

export interface AuthResponse {
  status: string;
  message?: string;
  accessToken: string;
  refreshToken: string;
}

export interface ProfileDetail {
  id?: number;
  birth_place?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  no_hp?: string | null;
}

export interface Address {
  id: number;
  label?: string | null;
  nama_penerima: string;
  no_hp: string;
  address: string;
  note?: string | null;
  province_name?: string | null;
  city_name?: string | null;
  district_name?: string | null;
  subdistrict_name?: string | null;
  zip_code?: string | null;
  subdistrict_id?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface AddressInput {
  nama_penerima: string;
  no_hp: string;
  address: string;
  note?: string;
  province_name?: string;
  city_name?: string;
  district_name?: string;
  subdistrict_name?: string;
  zip_code?: string;
  subdistrict_id?: string;
}

export interface ShippingDestination {
  id: number | string;
  label?: string;
  subdistrict_name?: string;
  district_name?: string;
  city_name?: string;
  province_name?: string;
  zip_code?: string;
}

export interface ShippingCost {
  name?: string;
  code?: string;
  service?: string;
  description?: string;
  cost?: number;
  etd?: string;
}

export interface StoreShippingOption {
  store_id: number;
  weight: number;
  shipping: ShippingCost[];
}

export interface ProductImageRecord {
  id: number;
  image_url: string;
  isDefault: boolean;
}

export interface ProductVariantRecord {
  id: number;
  title: string;
  subTitle?: string | null;
  price: number;
  product_image?: ProductImageRecord[];
}

export interface AddonProductRecord {
  id: number;
  title: string;
  price: number;
  product_image?: ProductImageRecord[];
}

export interface StoreRecord {
  id: number;
  name: string;
  slug?: string;
  logo?: string | null;
  address?: string;
  type?: string;
  description?: string;
  city?: string;
  rating?: number;
  province_name?: string | null;
  city_name?: string | null;
  district_name?: string | null;
  subdistrict_name?: string | null;
  zip_code?: string | null;
  subdistrict_id?: string | null;
  phoneNumber?: string | null;
  email?: string | null;
}

export interface SubCategoryRecord {
  id: number;
  title: string;
  product_categories?: { id: number; title: string } | null;
}

export interface ProductApiRecord {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  rating?: number | null;
  price: number;
  weight?: number | null;
  isLifeFlower: boolean;
  sub_product_categories?: SubCategoryRecord | null;
  store: StoreRecord;
  product_image: ProductImageRecord[];
}

export interface ProductDetailApi {
  product: ProductApiRecord;
  product_variant: ProductVariantRecord[];
  addon_product: AddonProductRecord[];
  store: StoreRecord;
}

export interface PaymentOrderRecord {
  id?: number;
  status?: string;
  payment_status?: string;
  reference_id?: string;
  transaction_id?: string;
  payment_url?: string | null;
  qr_string?: string | null;
  expired_payment_time?: string | null;
  payment_time?: string | null;
  total_price?: number;
}

export interface OrderImageConfirmedRecord {
  id: number;
  image_url: string;
  note?: string | null;
  reply_note?: string | null;
  status: 'PENDING' | 'CONFIRMED' | 'REJECTED' | string;
  createdAt?: string;
}

export interface OrderItemRecord {
  id: number;
  quantity: number;
  price: number;
  subTotal: number;
  discount?: number;
  courier_name?: string | null;
  courier_service?: string | null;
  shipping_cost?: number | null;
  shipping_etd?: string | null;
  addon_product?: string | null;
  status?: string | null;
  product_id: ProductApiRecord;
  product_variant_id?: ProductVariantRecord | null;
  store_id: StoreRecord;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  status: string;
  total: number;
  discount: number;
  items_total: number;
  shipping_total: number;
  isCustomerConfirmed: string;
  note?: string | null;
  /** Tanggal tiba booking (`YYYY-MM-DD`); kosong untuk pesanan biasa. */
  deliveryDate?: string | null;
  /** Hari paling awal penjual boleh mulai merangkai booking. */
  workStartDate?: string | null;
  createdAt: string;
  updatedAt?: string;
  order_item: OrderItemRecord[];
  order_image_confirmed?: OrderImageConfirmedRecord[];
  payment_order?: PaymentOrderRecord | null;
  address?: Address | null;
  user_id?: { id: number; name: string; email: string };
}

export interface CheckoutItemInput {
  product_id: number;
  product_variant_id?: number;
  quantity: number;
  addon_product?: string;
  store_id: number;
  weight_gram?: number;
}

export interface CheckoutShippingInput {
  store_id: number;
  courier_name: string;
  courier_service: string;
  courier_code?: string;
  shipping_cost: number;
  shipping_etd?: string;
}

export interface CheckoutPreviewItem {
  product_id: number;
  product: ProductApiRecord;
  product_variant_id?: number;
  variant?: ProductVariantRecord;
  variantPrice: number;
  addonTotal: number;
  quantity: number;
  weight_gram?: number;
  addon_product?: string;
  unitPrice: number;
  subTotal: number;
  store_id: number;
}

export interface BookingRule {
  preparation_days: number;
  max_days: number;
}

export interface CheckoutPreviewData {
  items: CheckoutPreviewItem[];
  shipping_options: StoreShippingOption[];
  /** Tidak ada bila backend belum mendukung booking. */
  booking?: BookingRule;
  summary: {
    items_total: number;
    service_fee: number;
    discount: number;
    estimated_total: number;
  };
}

export interface CheckoutResult {
  order_id: number;
  order_number: string;
  payment: {
    transaction_id: string;
    status: string;
    qr_url: string | null;
    qr_string: string | null;
    expired_at: string | null;
  };
  summary: {
    items_total: number;
    shipping_total: number;
    service_fee: number;
    discount: number;
    total: number;
  };
}

export interface PaymentStatus {
  payment_status: string;
  order_status: string;
  qr_url: string | null;
  expired_at: string | null;
}
export interface ApiListResponse<T> {
  status: string;
  data: T;
}

export interface CategoryRecord {
  id: number;
  title: string;
}

export interface AdminUserRecord {
  id: number;
  name: string;
  email: string;
  phone_number?: string | null;
  avatar?: string | null;
  seller?: { id: number; store?: StoreRecord | null } | null;
  admin?: { id: number; level?: string } | null;
}

export interface SellerRecord {
  id: number;
  user?: { id: number; name: string; email: string; phone_number?: string | null };
  store?: StoreRecord;
}

export interface AdminOrderRecord extends OrderRecord {
  user_id?: { id: number; name: string; email: string };
}

export interface SellerOrderRecord extends OrderRecord {
  user_id?: { id: number; name: string; email: string };
}
