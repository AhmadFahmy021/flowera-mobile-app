import React, { useCallback, useEffect, useRef } from 'react';

import { useAuth } from '@/contexts/auth-context';
import { savePushToken } from '@/data/push';
import { getExpoPushTokenSafe, loadNotifications } from '@/lib/push-notifications';

/**
 * Mendaftarkan Expo push token perangkat ke akun yang sedang login: otomatis
 * setiap kali user masuk (atau aplikasi dibuka dalam keadaan login), dan
 * ulang bila token perangkat berganti. Token dilepas saat logout lewat
 * `removeRegisteredPushToken()` di auth-context.
 */
export function PushProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  // Mengambil token bisa memicu listener di bawah; proses yang sedang berjalan
  // dipakai ulang supaya pendaftaran tidak berputar terus.
  const inflight = useRef<Promise<void> | null>(null);

  /** `prompt` = boleh memunculkan dialog izin. */
  const register = useCallback((prompt: boolean): void => {
    inflight.current ??= (async () => {
      try {
        const result = await getExpoPushTokenSafe(prompt);
        if (result.status === 'registered') await savePushToken(result.token);
        if (result.status === 'error') throw new Error(result.reason);
      } catch (error) {
        // Aplikasi tetap bisa dipakai tanpa push; dicoba lagi saat dibuka ulang.
        if (__DEV__) console.warn('[push] pendaftaran token gagal:', error);
      } finally {
        inflight.current = null;
      }
    })();
  }, []);

  useEffect(() => {
    if (userId === null) return;

    register(true);

    // FCM/APNs bisa merotasi token perangkat; Expo token ikut berganti.
    let cancelled = false;
    let subscription: { remove: () => void } | undefined;
    void loadNotifications().then((Notifications) => {
      if (!Notifications || cancelled) return;
      subscription = Notifications.addPushTokenListener(() => register(false));
    });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [userId, register]);

  return <>{children}</>;
}
