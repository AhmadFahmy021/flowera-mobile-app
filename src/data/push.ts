import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { apiRequest } from '@/lib/api-client';

interface MessageResponse {
  status: string;
  message?: string;
}

/** Token yang terakhir berhasil didaftarkan sesi ini — dilepas saat logout. */
let registeredToken: string | null = null;

export async function savePushToken(token: string): Promise<void> {
  const deviceName = [Device.manufacturer, Device.modelName].filter(Boolean).join(' ');
  await apiRequest<MessageResponse>('/user/push-token', {
    method: 'POST',
    body: {
      token,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      device_name: deviceName || undefined,
    },
  });
  registeredToken = token;
}

/**
 * Lepas token perangkat ini dari akun yang sedang login, supaya notifikasi
 * pesanan akun tersebut tidak lagi masuk setelah logout. Dibatasi 4 detik:
 * logout tidak boleh tertahan karena jaringan lambat.
 */
export async function removeRegisteredPushToken(): Promise<void> {
  const token = registeredToken;
  if (!token) return;
  registeredToken = null;

  await Promise.race([
    apiRequest<MessageResponse>('/user/push-token', { method: 'DELETE', body: { token } }),
    new Promise<void>((resolve) => setTimeout(resolve, 4000)),
  ]);
}
