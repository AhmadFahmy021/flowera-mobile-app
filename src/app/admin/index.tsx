import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Card, PageScroll, Pill, ScreenHeader, sharedStyles } from '@/components/ui/kit';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';

const MENU = [
  { icon: 'people', title: 'Pengguna', description: 'Akun pelanggan dan admin', route: '/admin/users' },
  { icon: 'storefront', title: 'Penjual', description: 'Akun penjual dan toko', route: '/admin/sellers' },
  { icon: 'category', title: 'Kategori Produk', description: 'Kategori utama katalog', route: '/admin/categories' },
  { icon: 'account-tree', title: 'Sub-kategori', description: 'Jenis produk di tiap kategori', route: '/admin/subcategories' },
  { icon: 'receipt-long', title: 'Semua Pesanan', description: 'Pantau dan ubah status pesanan', route: '/admin/orders' },
] as const;

export default function AdminHomeScreen(): React.JSX.Element {
  const { roles } = useAuth();

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Panel Admin"
        subtitle="Kontrol operasional Flowera"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
      />
      <PageScroll>
        <Card style={styles.hero}>
          <MaterialIcons name="admin-panel-settings" size={30} color={Colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.heroTitle}>Selamat datang, Admin</Text>
            <Text style={sharedStyles.muted}>Akses penuh untuk mengelola marketplace.</Text>
          </View>
          <Pill label={roles.includes('admin') ? 'Admin' : 'Terbatas'} tone="primary" />
        </Card>

        <View style={styles.menu}>
          {MENU.map((item) => (
            <TouchableOpacity
              key={item.route}
              style={styles.menuItem}
              onPress={() => router.push(item.route)}
              activeOpacity={0.8}>
              <View style={styles.iconWrap}>
                <MaterialIcons name={item.icon} size={22} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={sharedStyles.muted}>{item.description}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color={Colors.outline} />
            </TouchableOpacity>
          ))}
        </View>
      </PageScroll>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroTitle: { fontFamily: Fonts.headlineMedium, fontSize: 18, color: Colors.onSurface },
  menu: { gap: 8 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Colors.onSurface },
});
