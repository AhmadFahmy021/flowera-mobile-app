import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Linking, Platform, Share, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  ErrorBanner,
  FilledButton,
  OutlineButton,
  PageScroll,
  Pill,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { usePush } from '@/contexts/push-context';
import { sendTestPush, type PushTestResult } from '@/data/push';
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
];

const SELLER_EVENTS = [
  'Pesanan baru sudah dibayar',
  'Pembeli menyetujui foto hasil',
  'Pembeli meminta revisi',
  'Pesanan diterima pembeli',
];

export default function NotificationsScreen(): React.JSX.Element {
  const { roles } = useAuth();
  const { registration, registering, register } = usePush();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<PushTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const isSeller = roles.includes('seller');
  const status = describe(registration, registering);
  const token =
    registration?.status === 'registered'
      ? registration.token
      : registration?.status === 'error'
        ? (registration.token ?? null)
        : null;
  const permanentlyDenied = registration?.status === 'denied' && !registration.canAskAgain;

  const sendTest = async (): Promise<void> => {
    setTesting(true);
    setTestError(null);
    setTestResult(null);
    try {
      setTestResult(await sendTestPush());
    } catch (caught) {
      setTestError(caught instanceof Error ? caught.message : 'Gagal mengirim notifikasi uji.');
    } finally {
      setTesting(false);
    }
  };

  const shareToken = async (): Promise<void> => {
    if (!token) return;
    try {
      await Share.share({ message: token });
    } catch {
      Alert.alert('Gagal membagikan token', 'Salin token secara manual dari layar ini.');
    }
  };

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
              <Text style={sharedStyles.strong}>Status perangkat</Text>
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

        {token ? (
          <Card style={sharedStyles.gap}>
            <Text style={sharedStyles.strong}>Expo push token</Text>
            <Text style={styles.token} selectable>
              {token}
            </Text>
            <Text style={sharedStyles.muted}>
              Pakai token ini di expo.dev/notifications untuk menguji push secara manual.
            </Text>
            <OutlineButton label="Bagikan Token" icon="share" onPress={() => void shareToken()} />
          </Card>
        ) : null}

        <SectionTitle title="Uji Push dari Server" />
        <Card style={sharedStyles.gap}>
          <Text style={sharedStyles.muted}>
            Backend mengirim notifikasi lewat Expo Push API ke semua perangkat yang terdaftar di akun ini.
            Tutup atau sembunyikan aplikasi setelah menekan tombol untuk melihat notifikasinya di
            {Platform.OS === 'ios' ? ' Notification Center.' : ' panel notifikasi.'}
          </Text>
          <FilledButton
            label="Kirim Notifikasi Uji"
            icon="send"
            loading={testing}
            disabled={registration?.status !== 'registered'}
            onPress={() => void sendTest()}
          />
          {testError ? <ErrorBanner message={testError} /> : null}
          {testResult ? (
            <View style={styles.result}>
              <Text style={sharedStyles.strong}>{testResult.message}</Text>
              {testResult.tickets.map(({ token: target, ticket }) => (
                <Text key={target} style={sharedStyles.muted}>
                  {ticket.status === 'ok'
                    ? `✓ ${shortToken(target)} — diterima Expo (${ticket.id ?? 'tanpa id'})`
                    : `✗ ${shortToken(target)} — ${ticket.details?.error ?? ticket.message ?? 'gagal'}`}
                </Text>
              ))}
            </View>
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

function shortToken(token: string): string {
  const inner = /\[(.+)\]/.exec(token)?.[1] ?? token;
  return inner.length > 10 ? `…${inner.slice(-8)}` : inner;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  titleRow: { gap: 8 },
  token: {
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 12,
    color: Colors.onSurface,
    backgroundColor: Colors.surfaceContainerHigh,
    borderRadius: Radius.md,
    padding: 10,
  },
  result: { gap: 4 },
  eventRow: { gap: 8 },
  groupGap: { marginTop: 6 },
});
