import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useMemo } from 'react';
import { RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { BookingTag } from '@/components/booking-info';
import {
  Card,
  EmptyState,
  ErrorBanner,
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
import { ApiError } from '@/lib/api-client';
import { getOrderStatusLabel, statusTone } from '@/data/order-utils';
import { getStore, listSellerOrders, listSellerProducts } from '@/data/seller';
import { computeSellerStats } from '@/data/seller-stats';
import { useAsyncData } from '@/hooks/use-async-data';
import { useOrderPush } from '@/hooks/use-order-push';
import type { SellerOrderRecord, StoreRecord } from '@/types/models';
import { formatIsoDate } from '@/utils/date';
import { formatRupiah } from '@/utils/format';

const MAX_ACTION_ORDERS = 3;

interface Dashboard {
  store: StoreRecord | null;
  /** `null` = gagal dimuat; menu toko tetap bisa dipakai. */
  orders: SellerOrderRecord[] | null;
  productCount: number | null;
}

export default function SellerHomeScreen(): React.JSX.Element {
  const load = useCallback(async (): Promise<Dashboard> => {
    const [store, orders, products] = await Promise.all([
      getStore().catch((caught: unknown) => {
        if (caught instanceof ApiError && caught.status === 404) return null;
        throw caught;
      }),
      listSellerOrders().catch(() => null),
      listSellerProducts().catch(() => null),
    ]);
    return { store, orders, productCount: products?.length ?? null };
  }, []);
  const { data, loading, error, reload } = useAsyncData(load);
  const store = data?.store ?? null;
  const orders = data?.orders ?? null;
  const stats = useMemo(() => (orders ? computeSellerStats(orders) : null), [orders]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  // Ada push status pesanan → daftar ikut diperbarui.
  useOrderPush(() => {
    void reload();
  });

  const logo = resolveAssetUrl(store?.logo ?? null);

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Toko Saya"
        subtitle="Kelola penjualan Flowera kamu"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />
      <PageScroll
        refreshControl={
          <RefreshControl refreshing={loading && data !== null} onRefresh={() => void reload()} />
        }>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat toko..." /> : null}

        {data && store === null ? (
          <EmptyState
            icon="storefront"
            title="Toko belum dibuat"
            message="Buat toko dulu untuk mulai menjual bunga di Flowera. Kamu bisa mengubah detailnya kapan saja."
            action={
              <OutlineButton
                label="Buat Toko"
                icon="add-business"
                onPress={() => router.push('/seller/store')}
              />
            }
          />
        ) : null}

        {store ? (
          <>
            <Card style={styles.storeCard}>
              {logo ? (
                <Image source={{ uri: logo }} style={styles.logoWrap} contentFit="cover" />
              ) : (
                <View style={[styles.logoWrap, styles.logoFallback]}>
                  <MaterialIcons name="storefront" size={28} color={Colors.primary} />
                </View>
              )}
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.storeName}>{store.name}</Text>
                <Text style={sharedStyles.muted}>{store.city || store.city_name || 'Lokasi belum diisi'}</Text>
                <Pill label={store.type || 'Toko Bunga'} tone="success" />
              </View>
            </Card>

            {!store.zip_code ? (
              <TouchableOpacity
                style={styles.warning}
                onPress={() => router.push('/seller/store')}
                activeOpacity={0.8}
                accessibilityRole="button">
                <MaterialIcons name="warning-amber" size={20} color={Colors.error} />
                <Text style={styles.warningText}>
                  Kode pos toko belum diisi, jadi pembeli belum bisa checkout. Ketuk untuk
                  melengkapi alamat.
                </Text>
              </TouchableOpacity>
            ) : null}

            <SectionTitle title="Ringkasan" />
            {stats ? (
              <>
                <Card style={styles.revenueCard}>
                  <Text style={sharedStyles.muted}>Nilai pesanan bulan ini</Text>
                  <Text style={styles.revenueValue}>{formatRupiah(stats.paidThisMonth)}</Text>
                  <Text style={sharedStyles.muted}>
                    {stats.paidCountThisMonth} pesanan dibayar · Total {formatRupiah(stats.paidTotal)}
                  </Text>
                  <Text style={styles.footnote}>Termasuk ongkir dan biaya layanan.</Text>
                </Card>
                <View style={styles.statGrid}>
                  <StatTile icon="fiber-new" label="Pesanan baru" value={stats.newOrders} />
                  <StatTile icon="construction" label="Dalam proses" value={stats.inProgress} />
                  <StatTile icon="local-shipping" label="Siap dikirim" value={stats.readyToShip} />
                  <StatTile icon="task-alt" label="Selesai" value={stats.completed} />
                  <StatTile icon="inventory-2" label="Produk" value={data?.productCount ?? '-'} />
                  <StatTile
                    icon="star"
                    label="Rating toko"
                    value={Number(store.rating) > 0 ? Number(store.rating).toFixed(1) : '-'}
                  />
                </View>

                <SectionTitle
                  title="Perlu Ditindaklanjuti"
                  action={
                    stats.needsAction.length > MAX_ACTION_ORDERS ? (
                      <TouchableOpacity onPress={() => router.push('/seller/orders')}>
                        <Text style={sharedStyles.link}>
                          Lihat semua ({stats.needsAction.length})
                        </Text>
                      </TouchableOpacity>
                    ) : null
                  }
                />
                {stats.needsAction.length === 0 ? (
                  <Card>
                    <Text style={sharedStyles.muted}>
                      Tidak ada pesanan yang menunggu tindakanmu.
                    </Text>
                  </Card>
                ) : null}
                {stats.needsAction.slice(0, MAX_ACTION_ORDERS).map((order) => (
                  <TouchableOpacity
                    key={order.id}
                    onPress={() => router.push(`/seller/order/${order.id}`)}
                    activeOpacity={0.85}>
                    <Card style={sharedStyles.gap}>
                      <View style={sharedStyles.between}>
                        <Text style={sharedStyles.strong}>{order.orderNumber}</Text>
                        <Pill
                          label={getOrderStatusLabel(order.status)}
                          tone={statusTone(order.status)}
                        />
                      </View>
                      <BookingTag order={order} />
                      <View style={sharedStyles.between}>
                        <Text style={sharedStyles.muted}>{order.user_id?.name ?? 'Pembeli'}</Text>
                        <Text style={sharedStyles.strong}>{formatRupiah(order.total)}</Text>
                      </View>
                    </Card>
                  </TouchableOpacity>
                ))}

                {stats.scheduledBookings.length > 0 ? (
                  <>
                    <SectionTitle
                      title="Booking Terjadwal"
                      action={
                        <TouchableOpacity
                          onPress={() =>
                            router.push({
                              pathname: '/seller/orders',
                              params: { filter: 'booking' },
                            })
                          }>
                          <Text style={sharedStyles.link}>
                            Lihat semua ({stats.scheduledBookings.length})
                          </Text>
                        </TouchableOpacity>
                      }
                    />
                    {stats.scheduledBookings.slice(0, MAX_ACTION_ORDERS).map((order) => (
                      <TouchableOpacity
                        key={order.id}
                        onPress={() => router.push(`/seller/order/${order.id}`)}
                        activeOpacity={0.85}>
                        <Card style={sharedStyles.gap}>
                          <BookingTag order={order} />
                          <Text style={sharedStyles.muted}>
                            {order.user_id?.name ?? 'Pembeli'} · mulai dirangkai{' '}
                            {formatIsoDate(order.workStartDate)}
                          </Text>
                        </Card>
                      </TouchableOpacity>
                    ))}
                  </>
                ) : null}
              </>
            ) : (
              <ErrorBanner
                message="Ringkasan pesanan gagal dimuat."
                onRetry={() => void reload()}
              />
            )}

            <SectionTitle title="Kelola Toko" />

            <View style={styles.actions}>
              <MenuCard
                icon="inventory-2"
                title="Produk"
                description="Tambah, ubah, dan atur gambar produk"
                onPress={() => router.push('/seller/products')}
              />
              <MenuCard
                icon="receipt-long"
                title="Pesanan Masuk"
                description="Proses pesanan dan unggah bukti"
                onPress={() => router.push('/seller/orders')}
              />
              <MenuCard
                icon="edit"
                title="Pengaturan Toko"
                description="Ubah profil, alamat, dan logo toko"
                onPress={() => router.push('/seller/store')}
              />
            </View>
          </>
        ) : null}
      </PageScroll>
    </View>
  );
}

function StatTile({
  icon,
  label,
  value,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  value: number | string;
}): React.JSX.Element {
  return (
    <View style={styles.statTile}>
      <MaterialIcons name={icon} size={18} color={Colors.primary} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function MenuCard({
  icon,
  title,
  description,
  onPress,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  description: string;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <TouchableOpacity style={styles.menuCard} onPress={onPress} activeOpacity={0.8}>
      <View style={styles.menuIcon}>
        <MaterialIcons name={icon} size={22} color={Colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.menuTitle}>{title}</Text>
        <Text style={sharedStyles.muted}>{description}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={22} color={Colors.outline} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  storeCard: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  logoWrap: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoFallback: {},
  storeName: { fontFamily: Fonts.headlineMedium, fontSize: 20, color: Colors.onSurface },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.errorContainer,
  },
  warningText: { flex: 1, fontFamily: Fonts.body, fontSize: 12, color: Colors.error },
  revenueCard: { gap: 4 },
  revenueValue: { fontFamily: Fonts.headlineMedium, fontSize: 26, color: Colors.primary },
  footnote: { fontFamily: Fonts.body, fontSize: 10, color: Colors.outline },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statTile: {
    flexGrow: 1,
    flexBasis: '30%',
    gap: 4,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  statValue: { fontFamily: Fonts.bodyBold, fontSize: 18, color: Colors.onSurface },
  statLabel: { fontFamily: Fonts.body, fontSize: 11, color: Colors.onSurfaceVariant },
  actions: { gap: 8 },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.onSurface },
});
