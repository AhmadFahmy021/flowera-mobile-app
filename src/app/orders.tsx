import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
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
import { resolveAssetUrl } from '@/constants/api';
import { listOrders } from '@/data/orders';
import {
  BUYER_FILTERS,
  BuyerFilterKey,
  getBuyerFilterKey,
  getOrderStatusLabel,
  statusTone,
} from '@/data/order-utils';
import { useAsyncData } from '@/hooks/use-async-data';
import { useOrderPush } from '@/hooks/use-order-push';
import type { OrderRecord } from '@/types/models';
import { formatRupiah } from '@/utils/format';

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function OrdersScreen(): React.JSX.Element {
  const [filter, setFilter] = useState<BuyerFilterKey>('all');
  const load = useCallback(() => listOrders(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  // Ada push status pesanan → daftar ikut diperbarui.
  useOrderPush(() => {
    void reload();
  });

  const orders = useMemo(() => {
    const rows = data ?? [];
    if (filter === 'all') return rows;
    return rows.filter((order) => getBuyerFilterKey(order.status) === filter);
  }, [data, filter]);

  const onRefresh = async (): Promise<void> => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Pesanan Saya"
        subtitle="Semua transaksi Flowera kamu"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
      />
      <PageScroll
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}>
        <View style={styles.filters}>
          {BUYER_FILTERS.map((item) => {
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
            title={filter === 'all' ? 'Belum ada pesanan' : 'Tidak ada pesanan di tab ini'}
            message={
              filter === 'all'
                ? 'Pesanan yang kamu buat akan muncul di sini beserta status pengirimannya.'
                : 'Coba pilih tab lain untuk melihat pesanan kamu.'
            }
            action={
              filter === 'all' ? (
                <TouchableOpacity style={styles.shopButton} onPress={() => router.replace('/home')}>
                  <Text style={styles.shopButtonText}>Mulai Belanja</Text>
                </TouchableOpacity>
              ) : undefined
            }
          />
        ) : null}

        {orders.map((order) => (
          <OrderCard key={order.id} order={order} />
        ))}
      </PageScroll>
    </View>
  );
}

function OrderCard({ order }: { order: OrderRecord }): React.JSX.Element {
  const firstImage = resolveAssetUrl(order.order_item[0]?.product_id?.product_image?.[0]?.image_url);
  const itemCount = order.order_item.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => router.push(`/order/${order.id}`)}>
      <Card style={styles.orderCard}>
        <View style={sharedStyles.between}>
          <View>
            <Text style={styles.orderNumber}>{order.orderNumber}</Text>
            <Text style={sharedStyles.muted}>{formatDate(order.createdAt)}</Text>
          </View>
          <Pill label={getOrderStatusLabel(order.status)} tone={statusTone(order.status)} />
        </View>
        <BookingTag order={order} />
        <View style={styles.orderBody}>
          {firstImage ? (
            <Image source={{ uri: firstImage }} style={styles.thumb} contentFit="cover" />
          ) : (
            <View style={[styles.thumb, styles.thumbFallback]}>
              <MaterialIcons name="local-florist" size={22} color={Colors.outline} />
            </View>
          )}
          <View style={styles.orderInfo}>
            <Text style={styles.productName} numberOfLines={1}>
              {order.order_item[0]?.product_id?.name ?? 'Produk Flowera'}
            </Text>
            <Text style={sharedStyles.muted}>
              {itemCount} item · {order.order_item.length} toko
            </Text>
            <Text style={styles.total}>{formatRupiah(order.total)}</Text>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={Colors.outline} />
        </View>
      </Card>
    </TouchableOpacity>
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
  orderCard: { gap: 12 },
  orderNumber: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  orderBody: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 52, height: 52, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerHigh },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  orderInfo: { flex: 1, gap: 2 },
  productName: { fontFamily: Fonts.bodyMedium, fontSize: 13, color: Colors.onSurface },
  total: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.primary, marginTop: 2 },
  shopButton: {
    marginTop: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  shopButtonText: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.onPrimary },
});
