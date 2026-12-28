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
import { filterSellerOrders, SELLER_FILTERS, type SellerFilterKey } from '@/data/seller-stats';
import { useAsyncData } from '@/hooks/use-async-data';
import { useOrderPush } from '@/hooks/use-order-push';
import { formatRupiah } from '@/utils/format';

export default function SellerOrdersScreen(): React.JSX.Element {
  const params = useLocalSearchParams<{ filter?: string }>();
  const [filter, setFilter] = useState<SellerFilterKey>(
    SELLER_FILTERS.find((item) => item.key === params.filter)?.key ?? 'all'
  );
  const load = useCallback(() => listSellerOrders(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const orders = useMemo(() => filterSellerOrders(data ?? [], filter), [data, filter]);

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
          {SELLER_FILTERS.map((item) => {
            const active = item.key === filter;
            const count = filterSellerOrders(data ?? [], item.key).length;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.filter, active ? styles.filterActive : null]}
                onPress={() => setFilter(item.key)}
                activeOpacity={0.8}>
                <Text style={[styles.filterText, active ? styles.filterTextActive : null]}>
                  {count > 0 ? `${item.label} (${count})` : item.label}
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
            title={filter === 'all' ? 'Belum ada pesanan' : 'Tidak ada pesanan di tab ini'}
            message={
              filter === 'all'
                ? 'Pesanan dari pembeli akan tampil di sini.'
                : 'Coba pilih tab lain untuk melihat pesanan tokomu.'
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
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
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
