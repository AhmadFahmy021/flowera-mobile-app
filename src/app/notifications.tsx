import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, ActivityIndicator, Linking, Platform, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  DateField,
  ErrorBanner,
  FilledButton,
  OutlineButton,
  PageScroll,
  Pill,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { usePush } from '@/contexts/push-context';
import { sendTestPush, type PushTestResult } from '@/data/push';
import {
  cancelAllLocalNotifications,
  cancelLocalNotification,
  listLocalNotifications,
  localUnsupportedReason,
  scheduleLocalNotification,
  type ScheduledLocalNotification,
  type LocalNotificationContent,
  type LocalTrigger,
} from '@/lib/local-notifications';
import type { PushRegistration } from '@/lib/push-notifications';
import { parseIsoDate } from '@/utils/date';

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

const DAILY_TIMES: { hour: number; minute: number }[] = [
  { hour: 8, minute: 0 },
  { hour: 12, minute: 0 },
  { hour: 16, minute: 0 },
  { hour: 20, minute: 0 },
];

const TIMER_PRESETS = [5, 30, 60];

function formatTime(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

const whenFormatter = new Intl.DateTimeFormat('id-ID', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

export default function NotificationsScreen(): React.JSX.Element {
  const { roles } = useAuth();
  const { registration, registering, register } = usePush();
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<PushTestResult | null>(null);
  const [testError, setTestError] = useState<string | null>(null);
  const [localBusy, setLocalBusy] = useState<string | null>(null);
  const [localNotice, setLocalNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [scheduled, setScheduled] = useState<ScheduledLocalNotification[]>([]);
  const [dateValue, setDateValue] = useState<string | null>(null);
  const [timePreset, setTimePreset] = useState<{ hour: number; minute: number }>(DAILY_TIMES[0]);

  const refreshScheduled = useCallback(async (): Promise<void> => {
    setScheduled(await listLocalNotifications());
  }, []);

  // Daftar yang masih terjadwal bisa berubah saat aplikasi di latar belakang.
  useFocusEffect(
    useCallback(() => {
      void refreshScheduled();
    }, [refreshScheduled])
  );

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

  const runLocal = async (
    key: string,
    trigger: LocalTrigger,
    content: LocalNotificationContent
  ): Promise<void> => {
    setLocalBusy(key);
    setLocalNotice(null);
    setLocalError(null);
    try {
      const result = await scheduleLocalNotification(trigger, content);
      if (result.status === 'scheduled') {
        setLocalNotice(`"${content.label}" siap dikirim.`);
      } else if (result.status === 'denied') {
        setLocalError(
          result.canAskAgain
            ? 'Izin notifikasi belum diberikan. Tekan sekali lagi untuk mengizinkan.'
            : 'Izin notifikasi ditolak permanen. Aktifkan lewat pengaturan perangkat.'
        );
      } else {
        setLocalError(result.reason);
      }
    } finally {
      setLocalBusy(null);
      await refreshScheduled();
    }
  };

  const sendInstant = (): Promise<void> =>
    runLocal('instant', { kind: 'instant' }, {
      title: 'Halo dari Flowera',
      body: 'Ini notifikasi lokal yang langsung muncul tanpa server.',
      label: 'Langsung',
    });

  const sendTimer = (seconds: number): Promise<void> =>
    runLocal(`timer-${seconds}`, { kind: 'timer', seconds }, {
      title: 'Waktu habis',
      body: `Pengingat ${seconds} detik sudah selesai.`,
      label: `${seconds} detik`,
    });

  const sendDaily = (hour: number, minute: number): Promise<void> =>
    runLocal(`daily-${hour}`, { kind: 'daily', hour, minute }, {
      title: 'Pengingat harian',
      body: 'Jangan lupa cek pesanan dan wishlist di Flowera.',
      label: `Harian ${formatTime(hour, minute)}`,
    });

  const sendAtDate = async (): Promise<void> => {
    const day = parseIsoDate(dateValue);
    if (!day) {
      setLocalNotice(null);
      setLocalError('Pilih tanggal dulu sebelum menjadwalkan.');
      return;
    }
    const at = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      timePreset.hour,
      timePreset.minute
    );
    if (at.getTime() <= Date.now()) {
      setLocalNotice(null);
      setLocalError('Waktu sudah lewat. Pilih tanggal atau jam yang akan datang.');
      return;
    }
    await runLocal('date', { kind: 'date', at }, {
      title: 'Pengingat terjadwal',
      body: 'Waktunya cek pesanan dan wishlist di Flowera.',
      label: `Terjadwal ${formatTime(timePreset.hour, timePreset.minute)}`,
    });
  };

  const cancelOne = async (item: ScheduledLocalNotification): Promise<void> => {
    setLocalBusy(`cancel-${item.id}`);
    setLocalNotice(null);
    setLocalError(null);
    await cancelLocalNotification(item.id);
    setLocalNotice(`"${item.label}" dibatalkan.`);
    setLocalBusy(null);
    await refreshScheduled();
  };

  const cancelAll = async (): Promise<void> => {
    setLocalBusy('cancel-all');
    setLocalNotice(null);
    setLocalError(null);
    const count = await cancelAllLocalNotifications();
    setLocalNotice(count > 0 ? `${count} notifikasi terjadwal dibatalkan.` : 'Tidak ada notifikasi terjadwal.');
    setLocalBusy(null);
    await refreshScheduled();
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

        <SectionTitle title="Pemberitahuan Lokal & Terjadwal" />
        <Card style={sharedStyles.gap}>
          {localUnsupportedReason ? (
            <Text style={sharedStyles.muted}>{localUnsupportedReason}</Text>
          ) : (
            <>
              <Text style={sharedStyles.muted}>
                Dijadwalkan langsung oleh perangkat, jadi tetap berbunyi walau offline. Bisa dicoba
                di Expo Go maupun development build.
              </Text>

              <Text style={sharedStyles.strong}>Langsung</Text>
              <FilledButton
                label="Kirim Sekarang"
                icon="bolt"
                loading={localBusy === 'instant'}
                disabled={localBusy !== null && localBusy !== 'instant'}
                onPress={() => void sendInstant()}
              />

              <Text style={[sharedStyles.strong, styles.groupGap]}>Terjadwal beberapa detik lagi</Text>
              <View style={styles.chipRow}>
                {TIMER_PRESETS.map((seconds) => (
                  <Chip
                    key={seconds}
                    label={`${seconds} detik`}
                    disabled={localBusy !== null}
                    busy={localBusy === `timer-${seconds}`}
                    onPress={() => void sendTimer(seconds)}
                  />
                ))}
              </View>

              <Text style={[sharedStyles.strong, styles.groupGap]}>Pengingat harian</Text>
              <View style={styles.chipRow}>
                {DAILY_TIMES.map(({ hour, minute }) => (
                  <Chip
                    key={hour}
                    label={formatTime(hour, minute)}
                    disabled={localBusy !== null}
                    busy={localBusy === `daily-${hour}`}
                    onPress={() => void sendDaily(hour, minute)}
                  />
                ))}
              </View>

              <Text style={[sharedStyles.strong, styles.groupGap]}>Tanggal & jam tertentu</Text>
              <DateField
                label="Tanggal"
                value={dateValue}
                placeholder="Pilih tanggal"
                hint="Notifikasi dikirim sekali pada tanggal dan jam yang dipilih."
                onChange={setDateValue}
              />
              <Text style={sharedStyles.muted}>Jam pengiriman</Text>
              <View style={styles.chipRow}>
                {DAILY_TIMES.map(({ hour, minute }) => {
                  const active = timePreset.hour === hour && timePreset.minute === minute;
                  return (
                    <Chip
                      key={`at-${hour}`}
                      label={formatTime(hour, minute)}
                      active={active}
                      disabled={localBusy !== null}
                      onPress={() => setTimePreset({ hour, minute })}
                    />
                  );
                })}
              </View>
              <OutlineButton
                label="Jadwalkan Tanggal Ini"
                icon="event"
                disabled={localBusy !== null}
                onPress={() => void sendAtDate()}
              />

              {localError ? <ErrorBanner message={localError} /> : null}
              {localNotice ? <Text style={sharedStyles.link}>{localNotice}</Text> : null}
            </>
          )}
        </Card>

        <SectionTitle title="Terjadwal di Perangkat" />
        <Card style={sharedStyles.gap}>
          {localUnsupportedReason ? (
            <Text style={sharedStyles.muted}>{localUnsupportedReason}</Text>
          ) : scheduled.length === 0 ? (
            <Text style={sharedStyles.muted}>
              Belum ada notifikasi lokal yang terjadwal. Gunakan bagian di atas untuk membuatnya.
            </Text>
          ) : (
            <>
              {scheduled.map((item) => (
                <View key={item.id} style={sharedStyles.between}>
                  <View style={styles.scheduledText}>
                    <Text style={sharedStyles.strong}>{item.title}</Text>
                    <Text style={sharedStyles.muted}>{item.body}</Text>
                    <Text style={sharedStyles.muted}>
                      {item.label}
                      {item.nextAt ? ` • ${whenFormatter.format(item.nextAt)}` : ''}
                    </Text>
                  </View>
                  <OutlineButton
                    label="Batal"
                    tone="danger"
                    disabled={localBusy !== null}
                    onPress={() => void cancelOne(item)}
                  />
                </View>
              ))}
              <OutlineButton
                label="Batalkan Semua"
                icon="delete-sweep"
                tone="danger"
                disabled={localBusy !== null}
                onPress={() => void cancelAll()}
              />
            </>
          )}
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

function Chip({
  label,
  active = false,
  disabled = false,
  busy = false,
  onPress,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  busy?: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <TouchableOpacity
      style={[
        styles.chip,
        active ? styles.chipActive : null,
        disabled || busy ? styles.chipDisabled : null,
      ]}
      activeOpacity={0.8}
      disabled={disabled || busy}
      onPress={onPress}>
      {busy ? (
        <ActivityIndicator size="small" color={active ? Colors.onPrimary : Colors.primary} />
      ) : (
        <Text style={[styles.chipLabel, active ? styles.chipLabelActive : null]}>{label}</Text>
      )}
    </TouchableOpacity>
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
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 84,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: Colors.surfaceContainerLow,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipDisabled: { opacity: 0.5 },
  chipLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  chipLabelActive: { color: Colors.onPrimary },
  scheduledText: { flex: 1, gap: 2, paddingRight: 12 },
});
