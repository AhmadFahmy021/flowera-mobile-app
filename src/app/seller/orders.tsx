import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { BookingTag } from '@/components/booking-info';
import {
  Card,
  EmptyState,
  ErrorBanner,
  LoadingView,
  PageScroll,
  Pill,
  ScreenHeader,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { getOrderStatusLabel, statusTone } from '@/data/order-utils';
import { listSellerOrders } from '@/data/seller';
import { listBookings } from '@/data/seller-stats';
import { useAsyncData } from '@/hooks/use-async-data';
import { useOrderPush } from '@/hooks/use-order-push';
import { formatRupiah } from '@/utils/format';

const FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'booking', label: 'Booking' },
] as const;

type FilterKey = (typeof FILTERS)[number]['key'];

export default function SellerOrdersScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState<FilterKey>(params.filter === 'booking' ? 'booking' : 'all');
  const load = useCallback(() => listSellerOrders(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const orders = useMemo(
    () => (filter === 'booking' ? listBookings(data ?? []) : (data ?? [])),
    [data, filter]
  );

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  // Ada push status pesanan → daftar ikut diperbarui.
  useOrderPush(() => {
    void reload();
  });

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Pesanan Masuk"
        subtitle={`${orders.length} ${filter === 'booking' ? 'booking' : 'pesanan'}`}
        onBack={() => router.back()}
      />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        <View style={styles.filters}>
          {FILTERS.map((item) => {
            const active = item.key === filter;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.filter, active ? styles.filterActive : null]}
                onPress={() => setFilter(item.key)}
                activeOpacity={0.8}>
                <Text style={[styles.filterText, active ? styles.filterTextActive : null]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat pesanan..." /> : null}

        {!loading && orders.length === 0 ? (
          <EmptyState
            icon="receipt-long"
            title={filter === 'booking' ? 'Belum ada booking' : 'Belum ada pesanan'}
            message={
              filter === 'booking'
                ? 'Pesanan untuk tanggal tertentu akan tampil di sini, yang terdekat paling atas.'
                : 'Pesanan dari pembeli akan tampil di sini setelah pembayaran berhasil.'
            }
          />
        ) : null}

        {orders.map((order) => (
          <TouchableOpacity
            key={order.id}
            activeOpacity={0.85}
            onPress={() => router.push(`/seller/order/${order.id}`)}>
            <Card style={styles.card}>
              <View style={sharedStyles.between}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.orderNumber}>{order.orderNumber}</Text>
                  <Text style={sharedStyles.muted}>
                    {order.user_id?.name ?? 'Pembeli'} ·{' '}
                    {new Date(order.createdAt).toLocaleDateString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
                <Pill label={getOrderStatusLabel(order.status)} tone={statusTone(order.status)} />
              </View>
              <BookingTag order={order} />
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.muted}>Total pesanan</Text>
                <Text style={styles.total}>{formatRupiah(order.total)}</Text>
              </View>
            </Card>
          </TouchableOpacity>
        ))}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  filters: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  filter: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  filterActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  filterText: { fontFamily: Fonts.bodyMedium, fontSize: 11, color: Colors.onSurfaceVariant },
  filterTextActive: { color: Colors.onPrimary },
  card: { gap: 10 },
  orderNumber: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  total: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.primary },
});
