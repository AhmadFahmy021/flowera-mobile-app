import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Radius } from '@/constants/theme';

/** Foto yang bisa ditekan untuk dilihat utuh di layar penuh. */
export function PhotoPreview({ uri, label }: { uri: string; label: string }): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const close = (): void => setOpen(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={`${label}, ketuk untuk memperbesar`}>
        <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
        <View style={styles.badge}>
          <MaterialIcons name="zoom-in" size={18} color={Colors.onPrimary} />
        </View>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close} accessibilityLabel="Tutup foto">
          <Image source={{ uri }} style={styles.full} contentFit="contain" />
        </Pressable>
        <Pressable
          style={[styles.close, { top: insets.top + 12 }]}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Tutup">
          <MaterialIcons name="close" size={24} color={Colors.onPrimary} />
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  thumb: { width: '100%', height: 180, borderRadius: Radius.md },
  badge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    padding: 6,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(32, 26, 27, 0.55)',
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(20, 16, 17, 0.95)' },
  full: { flex: 1 },
  close: {
    position: 'absolute',
    right: 16,
    padding: 8,
    borderRadius: Radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
});
