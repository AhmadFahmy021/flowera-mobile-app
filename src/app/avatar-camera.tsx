import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Fonts, Radius } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';

/**
 * Kamera foto profil (`expo-camera`). Diarahkan ke kamera depan karena
 * tujuannya swafoto, dan hasil jepretan langsung diunggah ke API.
 */
export default function AvatarCameraScreen(): React.JSX.Element {
  const { updateAvatar } = useAuth();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const camera = useRef<CameraView>(null);

  const back = (): void => {
    if (router.canGoBack()) router.back();
    else router.replace('/profile');
  };

  const capture = async (): Promise<void> => {
    if (!camera.current || saving) return;

    setSaving(true);
    try {
      const photo = await camera.current.takePictureAsync({ quality: 0.8 });
      await updateAvatar(photo.uri);
      router.back();
    } catch (caught) {
      setSaving(false);
      Alert.alert('Gagal memakai foto', caught instanceof Error ? caught.message : 'Coba lagi.');
    }
  };

  if (!permission) {
    return (
      <View style={[styles.screen, styles.centered]}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.permissionScreen, styles.centered, { padding: 24 }]}>
        <MaterialIcons name="no-photography" size={52} color={Colors.outline} />
        <Text style={styles.permissionTitle}>Izin kamera dibutuhkan</Text>
        <Text style={styles.permissionText}>
          Flowera memakai kamera hanya untuk memotret foto profil kamu.
          {permission.canAskAgain
            ? ''
            : ' Izin sudah ditolak permanen; aktifkan kamera untuk Flowera di pengaturan perangkat.'}
        </Text>
        <TouchableOpacity
          style={styles.permissionButton}
          onPress={() =>
            void (permission.canAskAgain ? requestPermission() : Linking.openSettings())
          }
          activeOpacity={0.85}>
          <Text style={styles.permissionButtonText}>
            {permission.canAskAgain ? 'Izinkan Kamera' : 'Buka Pengaturan'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.permissionCancel} onPress={back} activeOpacity={0.8}>
          <Text style={styles.permissionCancelText}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <CameraView
        ref={camera}
        style={styles.camera}
        facing={facing}
        onCameraReady={() => setReady(true)}
      />

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity style={styles.iconButton} onPress={back} accessibilityLabel="Tutup kamera">
          <MaterialIcons name="close" size={22} color={Colors.onPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Foto Profil</Text>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => setFacing((current) => (current === 'front' ? 'back' : 'front'))}
          accessibilityLabel="Ganti kamera">
          <MaterialIcons name="flip-camera-ios" size={22} color={Colors.onPrimary} />
        </TouchableOpacity>
      </View>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={styles.hint}>
          {saving ? 'Mengunggah foto...' : 'Posisikan wajah di tengah, lalu tekan tombol.'}
        </Text>
        <TouchableOpacity
          style={[styles.shutter, { opacity: ready && !saving ? 1 : 0.5 }]}
          onPress={() => void capture()}
          disabled={!ready || saving}
          accessibilityRole="button"
          accessibilityLabel="Ambil foto">
          {saving ? (
            <ActivityIndicator color={Colors.primary} />
          ) : (
            <MaterialIcons name="photo-camera" size={34} color={Colors.primary} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#141010' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 12 },
  permissionScreen: { flex: 1, backgroundColor: Colors.background },
  camera: { flex: 1 },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(20, 16, 16, 0.45)',
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  title: { flex: 1, fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Colors.onPrimary },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 24,
    paddingTop: 20,
    backgroundColor: 'rgba(20, 16, 16, 0.45)',
  },
  hint: { fontFamily: Fonts.body, fontSize: 12, color: Colors.onPrimary, textAlign: 'center' },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.onPrimary,
  },
  permissionTitle: {
    fontFamily: Fonts.headlineMedium,
    fontSize: 20,
    color: Colors.onSurface,
    textAlign: 'center',
  },
  permissionText: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
  },
  permissionButton: {
    marginTop: 6,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: Radius.md,
    backgroundColor: Colors.primary,
  },
  permissionButtonText: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Colors.onPrimary,
  },
  permissionCancel: { paddingVertical: 8 },
  permissionCancelText: { fontFamily: Fonts.bodyMedium, fontSize: 12, color: Colors.primary },
});
