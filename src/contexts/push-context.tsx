import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useAuth } from '@/contexts/auth-context';
import { savePushToken } from '@/data/push';
import {
  getExpoPushTokenSafe,
  loadNotifications,
  type PushRegistration,
} from '@/lib/push-notifications';

interface PushContextValue {
  /** Hasil pendaftaran terakhir; `null` = belum dicoba (belum login). */
  registration: PushRegistration | null;
  registering: boolean;
  /** Ambil token lalu simpan ke backend. `prompt` = boleh munculkan dialog izin. */
  register: (prompt?: boolean) => Promise<PushRegistration>;
}

const PushContext = createContext<PushContextValue | null>(null);

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : 'Coba lagi sebentar lagi.';
}

/**
 * Mendaftarkan Expo push token perangkat ke akun yang sedang login: otomatis
 * setiap kali user masuk (atau aplikasi dibuka dalam keadaan login), dan
 * ulang bila token perangkat berganti. Token dilepas saat logout lewat
 * `removeRegisteredPushToken()` di auth-context.
 */
export function PushProvider({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [registration, setRegistration] = useState<PushRegistration | null>(null);
  const [registering, setRegistering] = useState(false);
  const [ownerId, setOwnerId] = useState<number | null>(userId);

  const activeUser = useRef<number | null>(userId);
  const inflight = useRef<Promise<PushRegistration> | null>(null);

  // Ganti akun / keluar: status token akun lama tidak boleh terlihat.
  if (ownerId !== userId) {
    setOwnerId(userId);
    setRegistration(null);
  }

  const register = useCallback((prompt = true): Promise<PushRegistration> => {
    if (inflight.current) return inflight.current;

    const owner = activeUser.current;
    const task = (async (): Promise<PushRegistration> => {
      setRegistering(true);
      try {
        let result = await getExpoPushTokenSafe(prompt);
        if (result.status === 'registered' && owner !== null) {
          try {
            await savePushToken(result.token);
          } catch (error) {
            result = {
              status: 'error',
              reason: `Token didapat, tapi gagal disimpan di server: ${messageOf(error)}`,
              token: result.token,
            };
          }
        }
        if (activeUser.current === owner) setRegistration(result);
        return result;
      } finally {
        inflight.current = null;
        setRegistering(false);
      }
    })();

    inflight.current = task;
    return task;
  }, []);

  useEffect(() => {
    activeUser.current = userId;
    if (userId === null) return;

    void register(true);

    // FCM/APNs bisa merotasi token perangkat; Expo token ikut berganti.
    let cancelled = false;
    let subscription: { remove: () => void } | undefined;
    void loadNotifications().then((Notifications) => {
      if (!Notifications || cancelled) return;
      subscription = Notifications.addPushTokenListener(() => {
        void register(false);
      });
    });

    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [userId, register]);

  const value = useMemo<PushContextValue>(
    () => ({ registration, registering, register }),
    [registration, registering, register]
  );

  return <PushContext.Provider value={value}>{children}</PushContext.Provider>;
}

export function usePush(): PushContextValue {
  const context = useContext(PushContext);
  if (!context) throw new Error('usePush must be used inside PushProvider');
  return context;
}
