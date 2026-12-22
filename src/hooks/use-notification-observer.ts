import type { NotificationResponse } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import {
  emitOrderPush,
  ensureOrderChannel,
  loadNotifications,
  readNotificationUrl,
  readOrderPush,
} from '@/lib/push-notifications';

/**
 * Penerima notifikasi + perutean dalam aplikasi. Dipasang sekali di root
 * layout setelah navigator siap (`enabled`).
 *
 * - Notifikasi masuk saat aplikasi terbuka → banner tampil (handler di
 *   `loadNotifications`) dan layar pesanan yang terbuka dimuat ulang.
 * - Notifikasi di-tap (aplikasi di background, atau tertutup lalu dibuka
 *   lewat notifikasi) → buka `data.url`, mis. `/order/12` untuk pembeli atau
 *   `/seller/order/12` untuk penjual.
 */
export function useNotificationObserver(enabled: boolean, isAuthenticated: boolean): void {
  const authenticated = useRef(isAuthenticated);

  useEffect(() => {
    authenticated.current = isAuthenticated;
  }, [isAuthenticated]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    const subscriptions: { remove: () => void }[] = [];
    // getLastNotificationResponse() dan listener bisa melaporkan tap yang sama.
    const handled = new Set<string>();

    const open = (response: NotificationResponse): void => {
      const id = response.notification.request.identifier;
      if (handled.has(id)) return;
      handled.add(id);

      const data = response.notification.request.content.data;
      const order = readOrderPush(data);
      if (order) emitOrderPush(order);

      const url = readNotificationUrl(data);
      if (!url) return;
      // Layar pesanan dilindungi login; tanpa sesi arahkan ke halaman masuk.
      router.push((authenticated.current ? url : '/login') as Href);
    };

    void loadNotifications().then((Notifications) => {
      if (!Notifications || cancelled) return;

      // Channel harus ada sebelum push pertama tiba, bukan hanya saat login.
      void ensureOrderChannel();

      subscriptions.push(
        Notifications.addNotificationReceivedListener((notification) => {
          const order = readOrderPush(notification.request.content.data);
          if (order) emitOrderPush(order);
        }),
        Notifications.addNotificationResponseReceivedListener((response) => {
          open(response);
          Notifications.clearLastNotificationResponse();
        })
      );

      // Aplikasi dibuka dari kondisi mati lewat tap notifikasi.
      const last = Notifications.getLastNotificationResponse();
      if (last) {
        open(last);
        Notifications.clearLastNotificationResponse();
      }
    });

    return () => {
      cancelled = true;
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, [enabled]);
}
