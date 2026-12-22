import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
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
import { Colors, Fonts } from '@/constants/theme';
import { getOrderStatusLabel, statusTone } from '@/data/order-utils';
import { listSellerOrders } from '@/data/seller';
import { useAsyncData } from '@/hooks/use-async-data';
import { useOrderPush } from '@/hooks/use-order-push';
import { formatRupiah } from '@/utils/format';

export default function SellerOrdersScreen(): React.JSX.Element {
  const load = useCallback(() => listSellerOrders(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const orders = data ?? [];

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
        subtitle={`${orders.length} pesanan`}
        onBack={() => router.back()}
      />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat pesanan..." /> : null}

        {!loading && orders.length === 0 ? (
          <EmptyState
            icon="receipt-long"
            title="Belum ada pesanan"
            message="Pesanan dari pembeli akan tampil di sini setelah pembayaran berhasil."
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
  card: { gap: 10 },
  orderNumber: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  total: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.primary },
});
