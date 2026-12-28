import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { BookingCard } from '@/components/booking-info';
import {
  Card,
  ErrorBanner,
  FilledButton,
  LoadingView,
  PageScroll,
  Pill,
  ScreenHeader,
  SectionTitle,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { getAdminOrder, updateAdminOrderStatus } from '@/data/admin';
import {
  ALL_ORDER_STATUSES,
  deriveServiceFee,
  getOrderStatusLabel,
  statusTone,
} from '@/data/order-utils';
import { useAsyncData } from '@/hooks/use-async-data';
import { formatRupiah } from '@/utils/format';

export default function AdminOrderDetailScreen(): React.JSX.Element {
  const { id } = useLocalSearchParams<{ id: string }>();
  const orderId = Number(id);
  const load = useCallback(() => getAdminOrder(orderId), [orderId]);
  const { data: order, loading, error, reload } = useAsyncData(load);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const applyStatus = async (): Promise<void> => {
    if (!status || !order || status === order.status) return;
    setSaving(true);
    try {
      await updateAdminOrderStatus(orderId, status);
      await reload();
      Alert.alert('Berhasil', `Status diubah ke ${getOrderStatusLabel(status)}.`);
    } catch (caught) {
      Alert.alert('Gagal', caught instanceof Error ? caught.message : 'Coba lagi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Detail Pesanan" subtitle={order?.orderNumber} onBack={() => router.back()} />
      <PageScroll>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !order ? <LoadingView label="Memuat pesanan..." /> : null}

        {order ? (
          <>
            <Card style={sharedStyles.gap}>
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.muted}>Status saat ini</Text>
                <Pill label={getOrderStatusLabel(order.status)} tone={statusTone(order.status)} />
              </View>
              <View style={styles.customerRow}>
                <MaterialIcons name="person" size={18} color={Colors.outline} />
                <View style={{ flex: 1 }}>
                  <Text style={sharedStyles.strong}>{order.user_id?.name ?? 'Pembeli'}</Text>
                  <Text style={sharedStyles.muted}>{order.user_id?.email ?? '-'}</Text>
                </View>
              </View>
              <Text style={sharedStyles.muted}>
                Dibuat {new Date(order.createdAt).toLocaleString('id-ID')}
              </Text>
            </Card>

            <BookingCard order={order} />

            <SectionTitle title="Item" />
            {(order.order_item ?? []).map((item) => (
              <Card key={item.id} style={styles.itemRow}>
                <View style={{ flex: 1 }}>
                  <Text style={sharedStyles.strong}>{item.product_id?.name ?? 'Produk'}</Text>
                  <Text style={sharedStyles.muted}>
                    {item.store_id?.name ?? 'Toko'} · {item.quantity} x {formatRupiah(item.price)}
                  </Text>
                </View>
                <Text style={styles.price}>{formatRupiah(item.subTotal)}</Text>
              </Card>
            ))}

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

            <SectionTitle title="Ubah Status" />
            <View style={styles.chips}>
              {ALL_ORDER_STATUSES.map((candidate) => {
                const active = (status ?? order.status) === candidate;
                return (
                  <TouchableOpacity
                    key={candidate}
                    style={[styles.chip, active ? styles.chipActive : null]}
                    onPress={() => setStatus(candidate)}>
                    <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                      {getOrderStatusLabel(candidate)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <FilledButton
              label="Simpan Status"
              icon="sync"
              loading={saving}
              disabled={!status || status === order.status}
              onPress={() => void applyStatus()}
            />
            <Text style={sharedStyles.muted}>
              Admin dapat memindahkan pesanan ke status mana pun tanpa validasi transisi.
            </Text>
          </>
        ) : null}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  customerRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10 },
  price: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  total: { fontFamily: Fonts.headlineMedium, fontSize: 18, color: Colors.primary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryFixed },
  chipText: { fontFamily: Fonts.bodyMedium, fontSize: 10, color: Colors.onSurfaceVariant },
  chipTextActive: { color: Colors.primary },
});
