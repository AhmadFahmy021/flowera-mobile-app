import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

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
import { Colors } from '@/constants/theme';
import { deleteSeller, listSellers } from '@/data/admin';
import { useAsyncData } from '@/hooks/use-async-data';
import type { SellerRecord } from '@/types/models';

export default function AdminSellersScreen(): React.JSX.Element {
  const load = useCallback(() => listSellers(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const sellers = data ?? [];

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const handleDelete = (seller: SellerRecord): void => {
    Alert.alert('Hapus penjual', `Hapus akun penjual ${seller.user?.email ?? seller.id}?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteSeller(seller.id);
              await reload();
            } catch (caught) {
              Alert.alert('Gagal menghapus', caught instanceof Error ? caught.message : 'Coba lagi.');
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Penjual"
        subtitle={`${sellers.length} penjual terdaftar`}
        onBack={() => router.back()}
        right={
          <TouchableOpacity style={styles.addIcon} onPress={() => router.push('/admin/seller/new')}>
            <MaterialIcons name="person-add" size={19} color={Colors.onPrimary} />
          </TouchableOpacity>
        }
      />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat penjual..." /> : null}
        {!loading && sellers.length === 0 ? (
          <EmptyState icon="storefront" title="Belum ada penjual" message="Tambahkan akun penjual untuk membuka toko baru." />
        ) : null}

        {sellers.map((seller) => (
          <Card key={seller.id} style={styles.card}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={sharedStyles.strong}>{seller.user?.name ?? 'Tanpa nama'}</Text>
              <Text style={sharedStyles.muted}>{seller.user?.email ?? '-'}</Text>
              <View style={styles.badges}>
                <Pill label={seller.store?.name ?? 'Belum punya toko'} tone={seller.store ? 'success' : 'warning'} />
                <Text style={sharedStyles.muted}>{seller.store?.city ?? ''}</Text>
              </View>
            </View>
            <View style={styles.actions}>
              <TouchableOpacity onPress={() => router.push(`/admin/seller/${seller.id}`)}>
                <MaterialIcons name="edit" size={19} color={Colors.primary} />
              </TouchableOpacity>
              <TouchableOpacity onPress={() => handleDelete(seller)}>
                <MaterialIcons name="delete-outline" size={19} color={Colors.error} />
              </TouchableOpacity>
            </View>
          </Card>
        ))}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  addIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badges: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  actions: { gap: 12, paddingHorizontal: 4 },
});
