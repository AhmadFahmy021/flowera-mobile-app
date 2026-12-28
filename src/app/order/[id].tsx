import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';

import { BookingCard } from '@/components/booking-info';
import { PhotoPreview } from '@/components/photo-preview';
import { ProofReviewForm } from '@/components/proof-review-form';
import {
  Card,
  Divider,
  ErrorBanner,
  FilledButton,
  LoadingView,
  OutlineButton,
  PageScroll,
  Pill,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { resolveAssetUrl } from '@/constants/api';
import { Colors, Fonts, Radius } from '@/constants/theme';
import {
  getOrder,
  getPaymentStatus,
  updateOrderItemStatus,
} from '@/data/orders';
import {
  deriveServiceFee,
  getOrderProgress,
  getOrderStatusLabel,
} from '@/data/order-utils';
import { QrisCode } from '@/components/qris-code';
import { useAsyncData } from '@/hooks/use-async-data';
import { useOrderPush } from '@/hooks/use-order-push';
import type { PaymentStatus } from '@/types/models';
import { formatRupiah } from '@/utils/format';

function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function countdown(expiredAt?: string | null): string {
  if (!expiredAt) return '-';
  const diff = new Date(expiredAt).getTime() - Date.now();
  if (diff <= 0) return 'Kedaluwarsa';
  const minutes = Math.floor(diff / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);
  return `${minutes} menit ${String(seconds).padStart(2, '0')} detik`;
}

export default function OrderDetailScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const load = useCallback(() => getOrder(orderId), [orderId]);
  const { data: order, loading, error, reload } = useAsyncData(load);
  const [payment, setPayment] = useState<PaymentStatus | null>(null);
  const [, setTick] = useState(0);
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

  useEffect(() => {
    if (!order || order.status !== 'UNPAID') return;
    let active = true;

    const sync = async (): Promise<void> => {
      try {
        const status = await getPaymentStatus(order.orderNumber);
        if (!active) return;
        setPayment(status);
        if (status.order_status !== order.status) await reload();
      } catch {
        // Keep the local order view usable when Midtrans is unreachable.
      }
    };

    void sync();
    const poll = setInterval(() => void sync(), 8000);
    const timer = setInterval(() => setTick((value) => value + 1), 1000);

    return () => {
      active = false;
      clearInterval(poll);
      clearInterval(timer);
    };
  }, [order, reload]);

  const steps = order ? getOrderProgress(order.status) : [];

  /** Endpoint menerima ID item, tetapi backend menyelesaikan seluruh pesanan. */
  const handleReceived = (orderItemId: number): void => {
    void (async () => {
      setBusy(true);
      try {
        await updateOrderItemStatus(orderItemId, 'DITERIMA');
        await reload();
      } catch (caught) {
        Alert.alert('Gagal', caught instanceof Error ? caught.message : 'Coba lagi.');
      } finally {
        setBusy(false);
      }
    })();
  };

  // Foto hasil menempel ke pesanan (bukan item); yang terbaru tampil dulu.
  const allProofs = [...(order?.order_image_confirmed ?? [])].sort((a, b) => b.id - a.id);
  const proofs = allProofs.filter((proof) => proof.status !== 'REJECTED');
  // Foto yang ditolak tetap ditampilkan bersama catatan revisi dari pembeli.
  const revisions = allProofs.filter((proof) => proof.status === 'REJECTED');
  // Foto sudah PENDING sejak diunggah, tetapi persetujuan baru diminta seller
  // saat status pesanan menjadi CONFIRM_USER.
  const pendingProofId =
    order?.status === 'CONFIRM_USER'
      ? proofs.find((proof) => proof.status === 'PENDING')?.id
      : undefined;

  const storedPayment = order?.payment_order ?? null;
  // `GET /payment/status` bisa gagal saat Midtrans tidak terjangkau; QR yang
  // tersimpan saat checkout tetap dipakai supaya pembeli masih bisa membayar.
  const qrUrl =
    resolveAssetUrl(payment?.qr_url ?? null) ?? resolveAssetUrl(storedPayment?.payment_url ?? null);
  const expiredAt = payment?.expired_at ?? storedPayment?.expired_payment_time ?? null;

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Detail Pesanan"
        subtitle={order?.orderNumber}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/orders'))}
      />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !order ? <LoadingView label="Memuat detail pesanan..." /> : null}

        {order ? (
          <>
            <Card style={styles.statusCard}>
              <View>
                <Text style={styles.statusLabel}>Status pesanan</Text>
                <Text style={styles.statusValue}>{getOrderStatusLabel(order.status)}</Text>
              </View>

              {steps.length > 0 ? (
                <View style={styles.timeline}>
                  {steps.map((step, index) => (
                    <View key={step.label} style={styles.timelineItem}>
                      <View style={styles.timelineTrack}>
                        <View
                          style={[
                            styles.timelineDot,
                            step.done ? styles.timelineDotDone : null,
                            step.current ? styles.timelineDotCurrent : null,
                          ]}
                        />
                        {index < steps.length - 1 ? (
                          <View
                            style={[
                              styles.timelineLine,
                              steps[index + 1].done ? styles.timelineLineDone : null,
                            ]}
                          />
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.timelineText,
                          step.current ? styles.timelineTextCurrent : null,
                        ]}>
                        {step.label}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Card>

            <BookingCard order={order} />

            {order.status === 'UNPAID' ? (
              <Card style={styles.paymentCard}>
                <SectionTitle title="Pembayaran QRIS" />
                {qrUrl ? (
                  <QrisCode url={qrUrl} orderNumber={order.orderNumber} />
                ) : (
                  <Text style={sharedStyles.muted}>
                    Kode QR sedang disiapkan. Tarik ke bawah atau buka kembali halaman ini.
                  </Text>
                )}
                <Text style={styles.countdown}>
                  Bayar sebelum {formatDateTime(expiredAt)} ({countdown(expiredAt)})
                </Text>
                {payment?.payment_status ? (
                  <Text style={sharedStyles.muted}>Status Midtrans: {payment.payment_status}</Text>
                ) : null}
                <OutlineButton
                  label="Muat ulang status"
                  icon="refresh"
                  onPress={() => void reload()}
                />
              </Card>
            ) : null}

            <SectionTitle title="Produk" />
            {order.order_item.map((item) => {
              const image = resolveAssetUrl(item.product_id?.product_image?.[0]?.image_url);

              return (
                <Card key={item.id} style={styles.itemCard}>
                  <View style={styles.itemRow}>
                    {image ? (
                      <Image source={{ uri: image }} style={styles.thumb} contentFit="cover" />
                    ) : (
                      <View style={[styles.thumb, styles.thumbFallback]}>
                        <MaterialIcons name="local-florist" size={22} color={Colors.outline} />
                      </View>
                    )}
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {item.product_id?.name ?? 'Produk'}
                      </Text>
                      {item.product_variant_id?.title ? (
                        <Text style={sharedStyles.muted}>{item.product_variant_id.title}</Text>
                      ) : null}
                      <Text style={sharedStyles.muted}>
                        {item.quantity} x {formatRupiah(item.price)}
                      </Text>
                      <Text style={styles.itemSubtotal}>{formatRupiah(item.subTotal)}</Text>
                    </View>
                  </View>

                  <View style={styles.shippingRow}>
                    <MaterialIcons name="local-shipping" size={16} color={Colors.outline} />
                    <Text style={sharedStyles.muted}>
                      {item.courier_name ?? 'Kurir'} {item.courier_service ?? ''} ·{' '}
                      {formatRupiah(item.shipping_cost ?? 0)}
                    </Text>
                  </View>
                </Card>
              );
            })}

            {proofs.length > 0 ? (
              <>
                <SectionTitle title="Foto Hasil Pesanan" />
                {proofs.map((proof) => {
                  const proofUrl = resolveAssetUrl(proof.image_url);
                  return (
                    <Card key={proof.id} style={styles.proof}>
                      {proofUrl ? (
                        <PhotoPreview uri={proofUrl} label="Foto hasil pesanan" />
                      ) : null}
                      {proof.note ? <Text style={sharedStyles.muted}>{proof.note}</Text> : null}
                      <Pill
                        label={proof.status === 'CONFIRMED' ? 'Disetujui' : 'Menunggu konfirmasi'}
                        tone={proof.status === 'CONFIRMED' ? 'success' : 'warning'}
                      />
                      {proof.reply_note ? (
                        <Text style={sharedStyles.body}>Catatanmu: {proof.reply_note}</Text>
                      ) : null}
                      {proof.id === pendingProofId ? (
                        <ProofReviewForm imageId={proof.id} onDone={reload} />
                      ) : null}
                    </Card>
                  );
                })}
              </>
            ) : null}

            {revisions.length > 0 ? (
              <>
                <SectionTitle title="Permintaan Revisi" />
                {revisions.map((revision, index) => {
                  const photoUrl = resolveAssetUrl(revision.image_url);
                  return (
                    <Card key={revision.id} style={styles.proof}>
                      {revisions.length > 1 ? (
                        <Text style={sharedStyles.muted}>Revisi ke-{revisions.length - index}</Text>
                      ) : null}
                      <Text style={sharedStyles.strong}>Yang kamu minta</Text>
                      <Text style={sharedStyles.body}>{revision.reply_note || 'Tanpa catatan.'}</Text>
                      {photoUrl ? (
                        <>
                          <Text style={sharedStyles.muted}>Foto sebelum direvisi</Text>
                          <PhotoPreview uri={photoUrl} label="Foto sebelum direvisi" />
                        </>
                      ) : null}
                    </Card>
                  );
                })}
              </>
            ) : null}

            {order.status === 'DELIVERY' && order.order_item.length > 0 ? (
              <FilledButton
                label="Pesanan Diterima"
                icon="inventory-2"
                loading={busy}
                onPress={() => handleReceived(order.order_item[0].id)}
              />
            ) : null}

            {order.address ? (
              <>
                <SectionTitle title="Alamat Pengiriman" />
                <Card style={sharedStyles.gap}>
                  <Text style={sharedStyles.strong}>{order.address.nama_penerima}</Text>
                  <Text style={sharedStyles.muted}>{order.address.no_hp}</Text>
                  <Text style={sharedStyles.body}>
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
                </Card>
              </>
            ) : null}
            {order.note ? <Text style={styles.note}>Catatan: {order.note}</Text> : null}

            <SectionTitle title="Rincian Pembayaran" />
            <Card style={sharedStyles.gap}>
              <SummaryRow label="Total produk" value={order.items_total} />
              <SummaryRow label="Total pengiriman" value={order.shipping_total} />
              <SummaryRow label="Biaya layanan" value={deriveServiceFee(order)} />
              {order.discount > 0 ? (
                <SummaryRow label="Diskon" value={-order.discount} />
              ) : null}
              <Divider />
              <SummaryRow label="Total bayar" value={order.total} strong />
            </Card>
          </>
        ) : null}
      </PageScroll>
    </View>
  );
}

function SummaryRow({
  label,
  value,
  strong,
}: {
  label: string;
  value: number;
  strong?: boolean;
}): React.JSX.Element {
  return (
    <View style={sharedStyles.between}>
      <Text style={strong ? sharedStyles.strong : sharedStyles.body}>{label}</Text>
      <Text style={strong ? styles.summaryStrong : styles.summaryValue}>{formatRupiah(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  statusCard: { gap: 12 },
  statusLabel: { fontFamily: Fonts.body, fontSize: 11, color: Colors.onSurfaceVariant },
  statusValue: { fontFamily: Fonts.headlineMedium, fontSize: 19, color: Colors.onSurface },
  timeline: { flexDirection: 'row', marginTop: 4 },
  timelineItem: { flex: 1, alignItems: 'center', gap: 6 },
  timelineTrack: { width: '100%', height: 16, alignItems: 'center', justifyContent: 'center' },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Colors.surfaceContainerHigh,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    zIndex: 1,
  },
  timelineDotDone: { backgroundColor: Colors.secondary, borderColor: Colors.secondary },
  timelineDotCurrent: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
  timelineLine: {
    position: 'absolute',
    top: 7,
    left: '50%',
    width: '100%',
    height: 2,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  timelineLineDone: { backgroundColor: Colors.secondary },
  timelineText: {
    fontFamily: Fonts.body,
    fontSize: 11,
    textAlign: 'center',
    color: Colors.onSurfaceVariant,
  },
  timelineTextCurrent: { fontFamily: Fonts.bodySemiBold, color: Colors.onSurface },
  paymentCard: { gap: 12, alignItems: 'center' },
  countdown: { fontFamily: Fonts.bodySemiBold, fontSize: 11, color: Colors.primary },
  itemCard: { gap: 12 },
  itemRow: { flexDirection: 'row', gap: 12 },
  thumb: { width: 64, height: 64, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerHigh },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  itemInfo: { flex: 1, gap: 2 },
  itemName: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  itemSubtotal: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  shippingRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  proof: { gap: 8 },
  note: { fontFamily: Fonts.body, fontSize: 12, color: Colors.primary },
  summaryValue: { fontFamily: Fonts.bodyMedium, fontSize: 12, color: Colors.onSurface },
  summaryStrong: { fontFamily: Fonts.bodyBold, fontSize: 14, color: Colors.primary },
});
