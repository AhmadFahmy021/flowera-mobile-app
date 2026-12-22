import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Device from 'expo-device';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { Card, PageScroll, Pill, ScreenHeader, sharedStyles } from '@/components/ui/kit';
import { resolveAssetUrl } from '@/constants/api';
import { Colors, Fonts, Radius } from '@/constants/theme';
import { roleLabel, useAuth } from '@/contexts/auth-context';
import { getProfile } from '@/data/account';
import { useAsyncData } from '@/hooks/use-async-data';
import { formatIsoDate } from '@/utils/date';

type MenuItem = {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  description: string;
  route: string;
};

export default function ProfileScreen(): React.JSX.Element {
  const { user, profile, roles, signOut, updateAvatar } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // Tanggal lahir dan tempat lahir hanya ada di `/user/profile/detail`, dan
  // nomor HP di sana sudah menyertakan sinkronisasi terbaru dari form edit.
  // Dimuat ulang setiap layar difokuskan agar data tidak basi.
  const load = useCallback(() => getProfile(), []);
  const { data: detail, reload } = useAsyncData(load);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload])
  );

  const isSeller = roles.includes('seller') || roles.includes('admin');
  const isAdmin = roles.includes('admin');
  const avatar = resolveAssetUrl(profile?.avatar_url ?? user?.avatar ?? null);
  const phone = detail?.no_hp ?? profile?.phone_number ?? null;
  const birthDate = formatIsoDate(detail?.birth_date);
  const birthPlace = detail?.birth_place?.trim() || null;

  const menu: MenuItem[] = [
    { icon: 'receipt-long', label: 'Pesanan Saya', description: 'Lacak dan konfirmasi pesanan', route: '/orders' },
    { icon: 'location-on', label: 'Alamat Pengiriman', description: 'Kelola alamat penerima', route: '/addresses' },
    { icon: 'notifications-none', label: 'Notifikasi', description: 'Push notification status pesanan', route: '/notifications' },
    { icon: 'edit', label: 'Edit Profil', description: 'Data diri dan nomor HP', route: '/profile-edit' },
    { icon: 'lock-outline', label: 'Ubah Password', description: 'Amankan akun kamu', route: '/password' },
  ];

  if (isSeller) {
    menu.push({
      icon: 'storefront',
      label: 'Toko Saya',
      description: 'Kelola toko, produk, dan pesanan',
      route: '/seller',
    });
  }
  if (isAdmin) {
    menu.push({
      icon: 'admin-panel-settings',
      label: 'Panel Admin',
      description: 'Kelola pengguna, kategori, dan pesanan',
      route: '/admin',
    });
  }

  const saveAvatar = async (uri: string): Promise<void> => {
    setUploadingAvatar(true);
    try {
      await updateAvatar(uri);
    } catch (caught) {
      Alert.alert(
        'Gagal menyimpan foto',
        caught instanceof Error ? caught.message : 'Coba lagi sebentar lagi.'
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const pickFromGallery = async (): Promise<void> => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Izin galeri dibutuhkan',
        permission.canAskAgain
          ? 'Flowera perlu izin galeri untuk memilih foto profil.'
          : 'Izin galeri sudah ditolak permanen. Aktifkan lewat pengaturan perangkat.'
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    const picked = result.canceled ? null : result.assets[0];
    if (picked) await saveAvatar(picked.uri);
  };

  const changeAvatar = (): void => {
    if (uploadingAvatar) return;

    // `Alert` di react-native-web tidak menampilkan apa pun (no-op), jadi di web
    // pilihan sumber diganti langsung ke galeri.
    if (Platform.OS === 'web') {
      void pickFromGallery();
      return;
    }

    Alert.alert('Ubah foto profil', 'Pilih sumber foto baru', [
      { text: 'Kamera', onPress: () => router.push('/avatar-camera') },
      { text: 'Galeri', onPress: () => void pickFromGallery() },
      { text: 'Batal', style: 'cancel' },
    ]);
  };

  const handleLogout = (): void => {
    Alert.alert('Keluar akun', 'Yakin ingin keluar dari Flowera?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            setSigningOut(true);
            try {
              await signOut();
              router.replace('/login');
            } catch (caught) {
              setSigningOut(false);
              Alert.alert('Gagal keluar', caught instanceof Error ? caught.message : 'Coba lagi.');
            }
          })();
        },
      },
    ]);
  };

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title="Profil"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/home'))}
      />
      <PageScroll>
        <Card style={styles.identity}>
          <TouchableOpacity
            onPress={changeAvatar}
            disabled={uploadingAvatar}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Ubah foto profil">
            {avatar ? (
              <Image source={{ uri: avatar }} style={styles.avatar} contentFit="cover" />
            ) : (
              <View style={[styles.avatar, styles.avatarFallback]}>
                <Text style={styles.avatarText}>
                  {(profile?.name ?? user?.email ?? 'F').slice(0, 1).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.avatarBadge}>
              {uploadingAvatar ? (
                <ActivityIndicator size="small" color={Colors.onPrimary} />
              ) : (
                <MaterialIcons name="photo-camera" size={14} color={Colors.onPrimary} />
              )}
            </View>
          </TouchableOpacity>
          <View style={styles.identityText}>
            <Text style={styles.name}>{profile?.name ?? user?.email?.split('@')[0]}</Text>
            <Text style={sharedStyles.muted}>{user?.email}</Text>
            <View style={styles.roleRow}>
              {(roles.length > 0 ? roles : ['user']).map((role) => (
                <Pill key={role} label={roleLabel(role === 'admin' ? 'admin' : role === 'seller' ? 'seller' : 'customer')} tone={role === 'admin' ? 'primary' : role === 'seller' ? 'success' : 'muted'} />
              ))}
            </View>
            <Text style={styles.avatarHint}>
              {uploadingAvatar ? 'Mengunggah foto...' : 'Ketuk foto untuk memakai kamera atau galeri'}
            </Text>
          </View>
        </Card>

        {profile ? (
          <Card style={sharedStyles.gap}>
            <InfoRow icon="call" label="Nomor HP" value={phone ?? 'Belum diisi'} />
            <InfoRow icon="cake" label="Tanggal lahir" value={birthDate ?? 'Belum diisi'} />
            <InfoRow icon="place" label="Tempat lahir" value={birthPlace ?? 'Belum diisi'} />
          </Card>
        ) : null}

        <Card style={sharedStyles.gap}>
          <Text style={styles.sectionTitle}>Tentang Perangkat</Text>
          <InfoRow icon="smartphone" label="Perangkat" value={[Device.manufacturer, Device.modelName].filter(Boolean).join(' ') || 'Tidak diketahui'} />
          <InfoRow icon="memory" label="Sistem Operasi" value={[Device.osName, Device.osVersion].filter(Boolean).join(' ') || 'Tidak diketahui'} />
          <InfoRow icon="devices" label="Tipe" value={Device.isDevice ? 'Perangkat fisik' : 'Emulator / simulator'} />
        </Card>

        <View style={styles.menu}>
          {menu.map((item) => (
            <TouchableOpacity
              key={item.route}
              style={styles.menuItem}
              onPress={() => router.push(item.route as never)}
              activeOpacity={0.8}>
              <View style={styles.menuIcon}>
                <MaterialIcons name={item.icon} size={20} color={Colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.menuLabel}>{item.label}</Text>
                <Text style={sharedStyles.muted}>{item.description}</Text>
              </View>
              <MaterialIcons name="chevron-right" size={22} color={Colors.outline} />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.logout}
          onPress={handleLogout}
          disabled={signingOut}
          activeOpacity={0.8}>
          <MaterialIcons name="logout" size={18} color={Colors.error} />
          <Text style={styles.logoutText}>{signingOut ? 'Keluar...' : 'Keluar Akun'}</Text>
        </TouchableOpacity>
      </PageScroll>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  value: string;
}): React.JSX.Element {
  return (
    <View style={styles.infoRow}>
      <MaterialIcons name={icon} size={18} color={Colors.outline} />
      <Text style={sharedStyles.muted}>{label}</Text>
      <Text style={styles.infoValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 68, height: 68, borderRadius: 34, backgroundColor: Colors.surfaceContainerHigh },
  avatarFallback: { alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primaryFixed },
  avatarText: { fontFamily: Fonts.headline, fontSize: 26, color: Colors.primary },
  avatarBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.surfaceContainerLowest,
  },
  avatarHint: { fontFamily: Fonts.body, fontSize: 10, color: Colors.outline, marginTop: 2 },
  identityText: { flex: 1, gap: 3 },
  name: { fontFamily: Fonts.headlineMedium, fontSize: 20, color: Colors.onSurface },
  roleRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  sectionTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  menu: { gap: 8 },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.outlineVariant,
    backgroundColor: Colors.surfaceContainerLowest,
  },
  menuIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primaryFixed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Colors.onSurface },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoValue: {
    marginLeft: 'auto',
    flexShrink: 1,
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Colors.onSurface,
    textAlign: 'right',
  },
  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.error,
    marginTop: 8,
  },
  logoutText: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Colors.error },
});
