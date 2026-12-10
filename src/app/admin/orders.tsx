import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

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
import { listAdminOrders } from '@/data/admin';
import { ALL_ORDER_STATUSES, getOrderStatusLabel, statusTone } from '@/data/order-utils';
import { useAsyncData } from '@/hooks/use-async-data';
import { formatRupiah } from '@/utils/format';

export default function AdminOrdersScreen(): React.JSX.Element {
  const load = useCallback(() => listAdminOrders(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const [filter, setFilter] = useState('ALL');
  const orders = useMemo(
    () => (data ?? []).filter((order) => filter === 'ALL' || order.status === filter),
    [data, filter]
  );

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  return (
    <View style={styles.screen}>
      <ScreenHeader title="Semua Pesanan" subtitle={`${orders.length} pesanan`} onBack={() => router.back()} />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}

        <View style={styles.chips}>
          {['ALL', ...ALL_ORDER_STATUSES].map((status) => {
            const active = filter === status;
            return (
              <TouchableOpacity
                key={status}
                style={[styles.chip, active ? styles.chipActive : null]}
                onPress={() => setFilter(status)}>
                <Text style={[styles.chipText, active ? styles.chipTextActive : null]}>
                  {status === 'ALL' ? 'Semua' : getOrderStatusLabel(status)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {loading && !data ? <LoadingView label="Memuat pesanan..." /> : null}
        {!loading && orders.length === 0 ? (
          <EmptyState icon="receipt-long" title="Tidak ada pesanan" message="Belum ada pesanan dengan status ini." />
        ) : null}

        {orders.map((order) => (
          <TouchableOpacity key={order.id} activeOpacity={0.85} onPress={() => router.push(`/admin/order/${order.id}`)}>
            <Card style={styles.card}>
              <View style={sharedStyles.between}>
                <Text style={styles.orderNumber}>{order.orderNumber}</Text>
                <Pill label={getOrderStatusLabel(order.status)} tone={statusTone(order.status)} />
              </View>
              <Text style={sharedStyles.muted}>
                {order.user_id?.name ?? 'Pembeli'} · {order.order_item?.length ?? 0} item
              </Text>
              <View style={sharedStyles.between}>
                <Text style={sharedStyles.muted}>
                  {new Date(order.createdAt).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}
                </Text>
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
  card: { gap: 8 },
  orderNumber: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  total: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.primary },
});
