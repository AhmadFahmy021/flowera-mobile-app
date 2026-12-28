import { apiRequest } from '@/lib/api-client';
import type {
  CheckoutItemInput,
  CheckoutPreviewData,
  CheckoutResult,
  CheckoutShippingInput,
  OrderRecord,
  PaymentStatus,
  StoreShippingOption,
} from '@/types/models';

interface DataResponse<T> {
  status: string;
  message?: string;
  data: T;
}

export async function listOrders(): Promise<OrderRecord[]> {
  const response = await apiRequest<DataResponse<OrderRecord[]>>('/user/order');
  return response.data ?? [];
}

export async function getOrder(id: number): Promise<OrderRecord> {
  const response = await apiRequest<DataResponse<OrderRecord>>(`/user/order/${id}`);
  return response.data;
}

export function getShippingOptions(
  addressId: number,
  orderItems: CheckoutItemInput[]
): Promise<StoreShippingOption[]> {
  return apiRequest<StoreShippingOption[]>('/user/order/shipping-options', {
    method: 'POST',
    body: { address_id: addressId, order_items: orderItems },
  });
}

export async function previewCheckout(
  addressId: number,
  orderItems: CheckoutItemInput[]
): Promise<CheckoutPreviewData> {
  const response = await apiRequest<DataResponse<CheckoutPreviewData>>(
    '/user/order/checkout-preview',
    { method: 'POST', body: { address_id: addressId, order_items: orderItems } }
  );
  return response.data;
}

export async function placeOrder(input: {
  addressId: number;
  orderItems: CheckoutItemInput[];
  shipping: CheckoutShippingInput[];
  note?: string;
  /** Booking: tanggal tiba `YYYY-MM-DD`. */
  deliveryDate?: string;
}): Promise<CheckoutResult> {
  const response = await apiRequest<DataResponse<CheckoutResult>>('/user/order/checkout', {
    method: 'POST',
    body: {
      address_id: input.addressId,
      order_items: input.orderItems,
      shipping: input.shipping,
      courier: [
        ...new Set(input.shipping.map((row) => row.courier_code).filter(Boolean)),
      ].join(':'),
      // Satu-satunya metode yang didukung backend saat ini.
      paymentMethod: 'QRIS',
      note: input.note,
      delivery_date: input.deliveryDate,
    },
  });
  return response.data;
}

export function confirmOrderImage(
  imageId: number,
  status: 'CONFIRMED' | 'REJECTED',
  replyNote?: string
): Promise<unknown> {
  return apiRequest(`/user/order/image/${imageId}/confirm`, {
    method: 'PATCH',
    body: { status, reply_note: replyNote },
  });
}

export function updateOrderItemStatus(
  orderItemId: number,
  status: 'CONFIRM_RECEIVED' | 'PROSES_PENGERJAAN' | 'DITERIMA',
  replyNote?: string
): Promise<unknown> {
  return apiRequest(`/user/order/${orderItemId}/status`, {
    method: 'PATCH',
    body: { status, reply_note: replyNote },
  });
}

export async function getPaymentStatus(orderNumber: string): Promise<PaymentStatus> {
  const response = await apiRequest<DataResponse<PaymentStatus>>(
    `/payment/status/${encodeURIComponent(orderNumber)}`
  );
  return response.data;
}
