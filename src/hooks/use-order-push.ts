import { useEffect, useEffectEvent } from 'react';

import { subscribeOrderPush, type OrderPushData } from '@/lib/push-notifications';

/**
 * Jalankan `listener` setiap push status pesanan diterima (aplikasi terbuka)
 * atau di-tap — dipakai layar pesanan untuk memuat ulang datanya.
 */
export function useOrderPush(listener: (payload: OrderPushData) => void): void {
  const onPush = useEffectEvent(listener);

  useEffect(() => subscribeOrderPush((payload) => onPush(payload)), []);
}
