import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { Alert, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import {
  Card,
  Divider,
  EmptyState,
  ErrorBanner,
  FilledButton,
  LoadingView,
  OutlineButton,
  PageScroll,
  ScreenHeader,
  sharedStyles,
} from '@/components/ui/kit';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useCart } from '@/contexts/cart-context';
import { CART_MAX_QUANTITY, type CartItem } from '@/data/cart';
import { setCheckoutDraft } from '@/data/checkout-draft';
import { formatRupiah } from '@/utils/format';

export default function CartScreen(): React.JSX.Element {
  const { items, itemCount, subtotal, loading, error, refresh, setQuantity, removeItems } =
    useCart();

  // Harga dihitung ulang server setiap kali keranjang dimuat.
  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  const confirmRemove = (item: CartItem): void => {
    Alert.alert('Hapus produk', `Hapus ${item.productName} dari keranjang?`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => removeItems([item.id]) },
    ]);
  };

  const handleCheckout = (): void => {
    setCheckoutDraft(
      items.map((item) => ({
        productId: item.productId,
        productName: item.productName,
        imageUrl: item.imageUrl,
        storeId: item.storeId,
        storeName: item.storeName,
        price: item.price,
        weight: item.weight,
        variantId: item.variantId ?? undefined,
        variantTitle: item.variantTitle ?? undefined,
        addons: item.addons.map((addon) => ({ name: addon.name, price: addon.price })),
        quantity: item.quantity,
        cartItemId: item.id,
      }))
    );
    router.push('/checkout');
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Keranjang"
        subtitle={itemCount > 0 ? `${itemCount} produk` : undefined}
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
      />
      <PageScroll
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void refresh()} />}>
        {error ? <ErrorBanner message={error} onRetry={() => void refresh()} /> : null}
        {loading && items.length === 0 ? <LoadingView label="Memuat keranjang..." /> : null}

        {!loading && !error && items.length === 0 ? (
          <EmptyState
            icon="shopping-cart"
            title="Keranjang masih kosong"
            message="Pilih bunga favoritmu lalu tekan Keranjang di halaman produk."
            action={<OutlineButton label="Mulai Belanja" onPress={() => router.replace('/home')} />}
          />
        ) : null}

        {items.map((item) => (
          <Card key={item.id} style={sharedStyles.gap}>
            <View style={styles.itemRow}>
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.thumb} contentFit="cover" />
              ) : (
                <View style={[styles.thumb, styles.thumbFallback]}>
                  <MaterialIcons name="local-florist" size={22} color={Colors.outline} />
                </View>
              )}
              <View style={styles.itemInfo}>
                <Text style={styles.itemName} numberOfLines={2}>
                  {item.productName}
                </Text>
                <Text style={sharedStyles.muted}>{item.storeName}</Text>
                {item.variantTitle ? (
                  <Text style={sharedStyles.muted}>Varian: {item.variantTitle}</Text>
                ) : null}
                {item.addons.length > 0 ? (
                  <Text style={sharedStyles.muted}>
                    Add-on: {item.addons.map((addon) => addon.name).join(', ')}
                  </Text>
                ) : null}
                <Text style={sharedStyles.muted}>{formatRupiah(item.price)} / produk</Text>
              </View>
              <TouchableOpacity
                onPress={() => confirmRemove(item)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Hapus ${item.productName}`}>
                <MaterialIcons name="delete-outline" size={20} color={Colors.error} />
              </TouchableOpacity>
            </View>

            <View style={sharedStyles.between}>
              <View style={styles.stepper}>
                <StepperButton
                  icon="remove"
                  label="Kurangi jumlah"
                  disabled={item.quantity <= 1}
                  onPress={() => setQuantity(item.id, item.quantity - 1)}
                />
                <Text style={styles.quantity}>{item.quantity}</Text>
                <StepperButton
                  icon="add"
                  label="Tambah jumlah"
                  disabled={item.quantity >= CART_MAX_QUANTITY}
                  onPress={() => setQuantity(item.id, item.quantity + 1)}
                />
              </View>
              <Text style={styles.itemTotal}>{formatRupiah(item.price * item.quantity)}</Text>
            </View>
          </Card>
        ))}

        {items.length > 0 ? (
          <Card>
            <View style={sharedStyles.between}>
              <Text style={sharedStyles.strong}>Subtotal</Text>
              <Text style={styles.subtotal}>{formatRupiah(subtotal)}</Text>
            </View>
            <Text style={sharedStyles.muted}>Ongkir dan biaya layanan dihitung saat checkout.</Text>
            <Divider />
            <FilledButton label="Lanjut ke Checkout" icon="shopping-bag" onPress={handleCheckout} />
          </Card>
        ) : null}
      </PageScroll>
    </View>
  );
}

function StepperButton({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: 'add' | 'remove';
  label: string;
  disabled: boolean;
  onPress: () => void;
}): React.JSX.Element {
  return (
    <TouchableOpacity
      style={[styles.stepperButton, disabled ? styles.stepperDisabled : null]}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}>
      <MaterialIcons name={icon} size={18} color={Colors.primary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  itemRow: { flexDirection: 'row', gap: 12 },
  thumb: {
    width: 74,
    height: 74,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceContainerHigh,
  },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  itemInfo: { flex: 1, gap: 2 },
  itemName: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.onSurface },
  itemTotal: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.primary },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    borderRadius: Radius.full,
  },
  stepperButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  stepperDisabled: { opacity: 0.35 },
  quantity: {
    minWidth: 26,
    textAlign: 'center',
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.onSurface,
  },
  subtotal: { fontFamily: Fonts.headlineMedium, fontSize: 20, color: Colors.primary },
});
