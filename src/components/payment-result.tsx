import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { QrisCode } from '@/components/qris-code';
import { Card, FilledButton, OutlineButton, Pill, sharedStyles } from '@/components/ui/kit';
import { resolveAssetUrl } from '@/constants/api';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { getOrderStatusLabel, statusTone } from '@/data/order-utils';
import { getPaymentStatus } from '@/data/orders';
import type { CheckoutResult } from '@/types/models';
import { formatIsoDate } from '@/utils/date';
import { formatRupiah } from '@/utils/format';

/** Pembayaran sudah berakhir tanpa berhasil; mengecek ulang tidak ada gunanya. */
const ENDED_STATUSES = ['EXPIRED', 'CANCELLED', 'FAILED'];

/** Kode QRIS setelah checkout. Begitu lunas, pembeli diarahkan ke pesanannya. */
export function PaymentResult({
  result,
  bookingDate,
}: {
  result: CheckoutResult;
  bookingDate?: string;
}): React.JSX.Element {
  const [status, setStatus] = useState('UNPAID');
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const qr = resolveAssetUrl(result.payment.qr_url);
  const ended = ENDED_STATUSES.includes(status);

  const openOrder = (): void => router.replace(`/order/${result.order_id}`);

  const checkStatus = async (): Promise<void> => {
    setChecking(true);
    setNotice(null);
    try {
      const { order_status: next } = await getPaymentStatus(result.order_number);
      if (next !== 'UNPAID' && !ENDED_STATUSES.includes(next)) {
        openOrder();
        return;
      }
      setStatus(next);
      setNotice(
        next === 'UNPAID'
          ? 'Pembayaran belum masuk. Coba cek lagi setelah membayar.'
          : 'Pembayaran tidak berhasil. Silakan buat pesanan baru.'
      );
    } catch (caught) {
      setNotice(caught instanceof Error ? caught.message : 'Status gagal dicek. Coba lagi.');
    } finally {
      setChecking(false);
    }
  };

  return (
    <Card style={styles.card}>
      <View style={styles.icon}>
        <MaterialIcons name="check" size={30} color={Colors.onPrimary} />
      </View>
      <Text style={styles.title}>Pesanan berhasil dibuat</Text>
      {ended ? null : (
        <Text style={[sharedStyles.muted, styles.center]}>
          Selesaikan pembayaran QRIS sebelum kedaluwarsa agar pesanan diproses.
        </Text>
      )}
      {bookingDate ? (
        <Text style={sharedStyles.strong}>Booking untuk {formatIsoDate(bookingDate)}</Text>
      ) : null}
      {qr && !ended ? <QrisCode url={qr} orderNumber={result.order_number} size={230} /> : null}
      <View>
        <Pill label={getOrderStatusLabel(status)} tone={statusTone(status)} />
      </View>
      <Text style={styles.total}>{formatRupiah(result.summary.total)}</Text>
      {notice ? <Text style={[sharedStyles.body, styles.center]}>{notice}</Text> : null}
      <View style={styles.actions}>
        {ended ? null : (
          <FilledButton
            label="Cek Status Pembayaran"
            icon="refresh"
            loading={checking}
            onPress={() => void checkStatus()}
          />
        )}
        <OutlineButton label="Lihat Pesanan" icon="receipt-long" onPress={openOrder} />
        <OutlineButton label="Kembali ke Beranda" onPress={() => router.replace('/home')} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: 12 },
  icon: {
    width: 56,
    height: 56,
    borderRadius: Radius.full,
    backgroundColor: Colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: Fonts.headlineMedium, fontSize: 20, color: Colors.onSurface },
  center: { textAlign: 'center' },
  total: { fontFamily: Fonts.headlineMedium, fontSize: 22, color: Colors.primary },
  actions: { alignSelf: 'stretch', gap: 10 },
});
