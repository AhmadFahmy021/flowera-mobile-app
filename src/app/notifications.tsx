import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  OutlineButton,
  PageScroll,
  Pill,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { usePush } from '@/contexts/push-context';
import type { PushRegistration } from '@/lib/push-notifications';

type PillTone = 'success' | 'warning' | 'error' | 'muted' | 'primary';

function describe(
  registration: PushRegistration | null,
  registering: boolean
): { label: string; tone: PillTone; detail: string } {
  if (registering || !registration) {
    return { label: 'Memeriksa', tone: 'muted', detail: 'Sedang mendaftarkan perangkat ini...' };
  }
  switch (registration.status) {
    case 'registered':
      return {
        label: 'Aktif',
        tone: 'success',
        detail: 'Perangkat ini akan menerima notifikasi setiap status pesanan berubah.',
      };
    case 'denied':
      return {
        label: 'Izin ditolak',
        tone: 'warning',
        detail: registration.canAskAgain
          ? 'Izinkan notifikasi agar kabar pesanan langsung masuk.'
          : 'Izin notifikasi ditolak permanen. Aktifkan lewat pengaturan perangkat.',
      };
    case 'unsupported':
      return { label: 'Tidak didukung', tone: 'muted', detail: registration.reason };
    case 'error':
      return { label: 'Gagal', tone: 'error', detail: registration.reason };
  }
}

const BUYER_EVENTS = [
  'Pembayaran berhasil',
  'Pesanan dikonfirmasi penjual',
  'Pesanan sedang dikerjakan',
  'Foto hasil siap dicek (setujui / minta revisi)',
  'Pesanan sedang dikirim',
  'Booking masuk jadwal pengerjaan',
];

const SELLER_EVENTS = [
  'Pesanan baru sudah dibayar',
  'Pembeli menyetujui foto hasil',
  'Pembeli meminta revisi',
  'Pesanan diterima pembeli',
  'Waktunya merangkai booking',
];

export default function NotificationsScreen(): React.JSX.Element {
  const { roles } = useAuth();
  const { registration, registering, register } = usePush();
  const isSeller = roles.includes('seller');
  const status = describe(registration, registering);
  const permanentlyDenied = registration?.status === 'denied' && !registration.canAskAgain;

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Notifikasi"
        subtitle="Push notification status pesanan"
        onBack={() => router.back()}
      />
      <PageScroll>
        <Card style={sharedStyles.gap}>
          <View style={sharedStyles.between}>
            <View style={[sharedStyles.row, styles.titleRow]}>
              <MaterialIcons name="notifications-active" size={20} color={Colors.primary} />
              <Text style={sharedStyles.strong}>Status notifikasi</Text>
            </View>
            <Pill label={status.label} tone={status.tone} />
          </View>
          <Text style={sharedStyles.muted}>{status.detail}</Text>

          {permanentlyDenied ? (
            <OutlineButton
              label="Buka Pengaturan"
              icon="settings"
              onPress={() => void Linking.openSettings()}
            />
          ) : registration?.status !== 'unsupported' ? (
            <OutlineButton
              label={registration?.status === 'registered' ? 'Daftarkan Ulang' : 'Aktifkan Notifikasi'}
              icon="refresh"
              disabled={registering}
              onPress={() => void register(true)}
            />
          ) : null}
        </Card>

        <SectionTitle title="Kapan Notifikasi Dikirim" />
        <Card style={sharedStyles.gap}>
          <Text style={sharedStyles.strong}>Sebagai pembeli</Text>
          {BUYER_EVENTS.map((label) => (
            <EventRow key={label} label={label} />
          ))}
          {isSeller ? (
            <>
              <Text style={[sharedStyles.strong, styles.groupGap]}>Sebagai penjual</Text>
              {SELLER_EVENTS.map((label) => (
                <EventRow key={label} label={label} />
              ))}
            </>
          ) : null}
          <Text style={[sharedStyles.muted, styles.groupGap]}>
            Ketuk notifikasi untuk langsung membuka detail pesanannya.
          </Text>
        </Card>
      </PageScroll>
    </View>
  );
}

function EventRow({ label }: { label: string }): React.JSX.Element {
  return (
    <View style={[sharedStyles.row, styles.eventRow]}>
      <MaterialIcons name="check-circle" size={16} color={Colors.primary} />
      <Text style={sharedStyles.body}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  titleRow: { gap: 8 },
  eventRow: { gap: 8 },
  groupGap: { marginTop: 6 },
});
