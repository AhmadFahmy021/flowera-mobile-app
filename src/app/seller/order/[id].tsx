import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { BookingCard } from '@/components/booking-info';
import { PhotoPreview } from '@/components/photo-preview';
import {
  Card,
  ErrorBanner,
  Field,
  FilledButton,
  ImagePickerField,
  LoadingView,
  PageScroll,
  Pill,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { resolveAssetUrl } from '@/constants/api';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { deriveServiceFee, getOrderStatusLabel, statusTone } from '@/data/order-utils';
import {
  getSellerOrder,
  updateSellerOrderStatus,
  uploadOrderProof,
} from '@/data/seller';
import { useAsyncData } from '@/hooks/use-async-data';
import { useOrderPush } from '@/hooks/use-order-push';
import { isBookingScheduled } from '@/utils/booking';
import { formatIsoDate } from '@/utils/date';
import { formatRupiah } from '@/utils/format';

const NEXT_STATUS: Record<string, { next: string; label: string; icon: keyof typeof MaterialIcons.glyphMap }> = {
  PAID: { next: 'CONFIRM_SELLER', label: 'Konfirmasi Pesanan', icon: 'check-circle-outline' },
  CONFIRM_SELLER: { next: 'PROSES_PENGERJAAN', label: 'Mulai Kerjakan', icon: 'construction' },
  CONFIRM_RECEIVED: { next: 'DELIVERY', label: 'Kirim Pesanan', icon: 'local-shipping' },
};

const PROOF_STATUS: Record<string, { label: string; tone: 'success' | 'error' | 'warning' }> = {
  PENDING: { label: 'Menunggu tanggapan pembeli', tone: 'warning' },
  CONFIRMED: { label: 'Disetujui pembeli', tone: 'success' },
  REJECTED: { label: 'Pembeli minta revisi', tone: 'error' },
};

export default function SellerOrderDetailScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const load = useCallback(() => getSellerOrder(orderId), [orderId]);
  const { data: order, loading, error, reload } = useAsyncData(load);
  const [proofUri, setProofUri] = useState<string | null>(null);
  const [proofNote, setProofNote] = useState('');
  const [busy, setBusy] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  // Push status pesanan ini masuk saat layar terbuka → muat ulang.
  useOrderPush((push) => {
    if (push.orderId === orderId) void reload();
  });

  const moveTo = async (status: string, label: string): Promise<void> => {
    setBusy(true);
    try {
      await updateSellerOrderStatus(orderId, status);
      await reload();
      Alert.alert('Berhasil', `${label} berhasil diproses.`);
    } catch (caught) {
      Alert.alert('Gagal', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const submitProof = async (): Promise<void> => {
    if (!proofUri) {
      Alert.alert('Foto wajib', 'Unggah foto hasil pesanan sebelum dikirim ke pembeli.');
      return;
    }
    setBusy(true);
    try {
      await uploadOrderProof(orderId, proofUri, proofNote.trim() || undefined);
      await updateSellerOrderStatus(orderId, 'CONFIRM_USER');
      setProofUri(null);
      setProofNote('');
      await reload();
      Alert.alert('Berhasil', 'Foto hasil pesanan sudah dikirim ke pembeli.');
    } catch (caught) {
      Alert.alert('Gagal', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setBusy(false);
    }
  };

  const canUpload = order?.status === 'PROSES_PENGERJAAN';
  const proofs = [...(order?.order_image_confirmed ?? [])].sort((a, b) => b.id - a.id);
  const revision = proofs[0]?.status === 'REJECTED' ? proofs[0] : undefined;
  const nextAction = order ? NEXT_STATUS[order.status] : undefined;
  // Booking boleh langsung dikonfirmasi, tetapi baru dirangkai di jadwalnya.
  const waitingForSchedule =
    order !== null && nextAction?.next === 'PROSES_PENGERJAAN' && isBookingScheduled(order);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Detail Pesanan"
        subtitle={order?.orderNumber}
        onBack={() => router.back()}
      />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !order ? <LoadingView label="Memuat pesanan..." /> : null}

        {order ? (
          <>
            <Card style={sharedStyles.gap}>
              <View style={sharedStyles.between}>
                <Text style={styles.label}>Status pesanan</Text>
                <Pill label={getOrderStatusLabel(order.status)} tone={statusTone(order.status)} />
              </View>
              <Text style={styles.customer}>{order.user_id?.name ?? 'Pembeli'}</Text>
              <Text style={sharedStyles.muted}>{order.user_id?.email ?? '-'}</Text>
              {order.address ? (
                <View style={styles.address}>
                  <MaterialIcons name="location-on" size={16} color={Colors.outline} />
                  <View style={{ flex: 1 }}>
                    <Text style={sharedStyles.body}>
                      {order.address.nama_penerima} · {order.address.no_hp}
                    </Text>
                    <Text style={sharedStyles.muted}>
                      {[
                        order.address.address,
                        order.address.subdistrict_name,
                        order.address.district_name,
                        order.address.city_name,
                        order.address.province_name,
                        order.address.zip_code,
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </Text>
                  </View>
                </View>
              ) : null}
              {order.note ? <Text style={styles.note}>Catatan pembeli: {order.note}</Text> : null}
            </Card>

            <BookingCard order={order} />

            <SectionTitle title="Item Pesanan" />
            {(order.order_item ?? []).map((item) => {
              const image = resolveAssetUrl(item.product_id?.product_image?.[0]?.image_url ?? null);
              return (
                <Card key={item.id} style={styles.itemCard}>
                  <View style={styles.itemRow}>
                    {image ? (
                      <Image source={{ uri: image }} style={styles.thumb} contentFit="cover" />
                    ) : (
                      <View style={[styles.thumb, styles.thumbFallback]}>
                        <MaterialIcons name="local-florist" size={20} color={Colors.outline} />
                      </View>
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={sharedStyles.strong}>{item.product_id?.name ?? 'Produk'}</Text>
                      {item.product_variant_id?.title ? (
                        <Text style={sharedStyles.muted}>{item.product_variant_id.title}</Text>
                      ) : null}
                      <Text style={sharedStyles.muted}>{item.quantity} x {formatRupiah(item.price)}</Text>
                    </View>
                    <Text style={styles.price}>{formatRupiah(item.subTotal)}</Text>
                  </View>
                </Card>
              );
            })}

            {canUpload || proofs.length > 0 ? <SectionTitle title="Konfirmasi ke Pembeli" /> : null}

            {canUpload ? (
              <Card style={sharedStyles.gap}>
                {revision ? (
                  <Text style={styles.note}>
                    Pembeli minta revisi: {revision.reply_note || 'tanpa catatan'}
                  </Text>
                ) : null}
                <Text style={sharedStyles.muted}>
                  {revision
                    ? 'Kirim foto baru setelah pesanan diperbaiki.'
                    : 'Kirim foto hasil pesanan supaya pembeli bisa mengonfirmasi.'}
                </Text>
                <ImagePickerField label="Foto hasil pesanan" uri={proofUri} onChange={setProofUri} />
                <Field
                  label="Catatan (opsional)"
                  value={proofNote}
                  onChangeText={setProofNote}
                  placeholder="Contoh: sudah dikemas rapi"
                />
                <FilledButton
                  label="Kirim ke Pembeli"
                  icon="send"
                  loading={busy}
                  onPress={() => void submitProof()}
                />
              </Card>
            ) : null}

            {proofs.map((proof) => {
              const url = resolveAssetUrl(proof.image_url);
              const status = PROOF_STATUS[proof.status] ?? PROOF_STATUS.PENDING;
              return (
                <Card key={proof.id} style={sharedStyles.gap}>
                  {url ? <PhotoPreview uri={url} label="Foto hasil pesanan" /> : null}
                  <Pill label={status.label} tone={status.tone} />
                  {proof.note ? (
                    <Text style={sharedStyles.muted}>Catatanmu: {proof.note}</Text>
                  ) : null}
                  {proof.reply_note ? (
                    <Text style={styles.note}>Tanggapan pembeli: {proof.reply_note}</Text>
                  ) : null}
                </Card>
              );
            })}

            {nextAction ? (
              <FilledButton
                label={nextAction.label}
                icon={nextAction.icon}
                loading={busy}
                disabled={waitingForSchedule}
                onPress={() => void moveTo(nextAction.next, nextAction.label)}
              />
            ) : null}

            {waitingForSchedule ? (
              <Text style={[sharedStyles.muted, styles.center]}>
                Bisa dikerjakan mulai {formatIsoDate(order.workStartDate)}. Kamu akan diingatkan
                lewat notifikasi.
              </Text>
            ) : null}

            {!nextAction && !canUpload ? (
              <Text style={[sharedStyles.muted, styles.center]}>
                Tidak ada aksi untuk status ini.
              </Text>
            ) : null}

            <SectionTitle title="Rincian Pembayaran" />
            <Card style={sharedStyles.gap}>
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.body}>Total produk</Text>
                <Text style={sharedStyles.strong}>{formatRupiah(order.items_total)}</Text>
              </View>
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.body}>Pengiriman</Text>
                <Text style={sharedStyles.strong}>{formatRupiah(order.shipping_total)}</Text>
              </View>
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.body}>Biaya layanan</Text>
                <Text style={sharedStyles.strong}>{formatRupiah(deriveServiceFee(order))}</Text>
              </View>
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.strong}>Total</Text>
                <Text style={styles.total}>{formatRupiah(order.total)}</Text>
              </View>
            </Card>
          </>
        ) : null}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  label: { fontFamily: Fonts.body, fontSize: 11, color: Colors.onSurfaceVariant },
  customer: { fontFamily: Fonts.headlineMedium, fontSize: 18, color: Colors.onSurface },
  address: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  note: { fontFamily: Fonts.body, fontSize: 12, color: Colors.primary },
  itemCard: { paddingVertical: 10 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 52, height: 52, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerHigh },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  price: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  total: { fontFamily: Fonts.headlineMedium, fontSize: 18, color: Colors.primary },
  center: { textAlign: 'center' },
});
