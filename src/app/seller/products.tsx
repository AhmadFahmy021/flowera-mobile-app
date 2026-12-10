import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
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
import { resolveAssetUrl } from '@/constants/api';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { deleteProduct, listSellerProducts } from '@/data/seller';
import { useAsyncData } from '@/hooks/use-async-data';
import type { ProductApiRecord } from '@/types/models';
import { formatRupiah } from '@/utils/format';

export default function SellerProductsScreen(): React.JSX.Element {
  const load = useCallback(() => listSellerProducts(), []);
  const { data, loading, error, reload } = useAsyncData(load);
  const products = data ?? [];

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const handleDelete = (product: ProductApiRecord): void => {
    Alert.alert('Hapus produk', `Hapus "${product.name}" dari toko?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteProduct(product.id);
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
        title="Produk Toko"
        subtitle={`${products.length} produk aktif`}
        onBack={() => router.back()}
        right={
          <TouchableOpacity style={styles.addIcon} onPress={() => router.push('/seller/product/new')}>
            <MaterialIcons name="add" size={22} color={Colors.onPrimary} />
          </TouchableOpacity>
        }
      />
      <PageScroll refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void reload()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void reload()} /> : null}
        {loading && !data ? <LoadingView label="Memuat produk..." /> : null}

        {!loading && products.length === 0 ? (
          <EmptyState
            icon="inventory-2"
            title="Belum ada produk"
            message="Tambahkan produk pertama kamu agar pembeli bisa menemukannya."
            action={
              <TouchableOpacity
                style={styles.addButton}
                onPress={() => router.push('/seller/product/new')}>
                <Text style={styles.addButtonText}>Tambah Produk</Text>
              </TouchableOpacity>
            }
          />
        ) : null}

        {products.map((product) => {
          const image = resolveAssetUrl(product.product_image?.[0]?.image_url ?? null);
          return (
            <Card key={product.id} style={styles.productCard}>
              {image ? (
                <Image source={{ uri: image }} style={styles.thumb} contentFit="cover" />
              ) : (
                <View style={[styles.thumb, styles.thumbFallback]}>
                  <MaterialIcons name="local-florist" size={22} color={Colors.outline} />
                </View>
              )}
              <View style={styles.info}>
                <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
                <Text style={styles.price}>{formatRupiah(product.price)}</Text>
                <View style={styles.badgeRow}>
                  <Pill
                    label={product.isLifeFlower ? 'Bunga Segar' : 'Bunga Kering'}
                    tone={product.isLifeFlower ? 'success' : 'muted'}
                  />
                  {product.weight ? <Text style={sharedStyles.muted}>{product.weight} g</Text> : null}
                </View>
              </View>
              <View style={styles.rowActions}>
                <TouchableOpacity
                  style={styles.iconAction}
                  onPress={() => router.push(`/seller/product/${product.id}`)}>
                  <MaterialIcons name="edit" size={18} color={Colors.primary} />
                </TouchableOpacity>
                <TouchableOpacity style={styles.iconAction} onPress={() => handleDelete(product)}>
                  <MaterialIcons name="delete-outline" size={18} color={Colors.error} />
                </TouchableOpacity>
              </View>
            </Card>
          );
        })}
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  addIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  addButtonText: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.onPrimary },
  productCard: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 64, height: 64, borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerHigh },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 3 },
  name: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  price: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.primary },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowActions: { gap: 4 },
  iconAction: { padding: 6 },
});
