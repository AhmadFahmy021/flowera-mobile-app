import { Image } from 'expo-image';
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { OutlineButton, sharedStyles } from '@/components/ui/kit';
import { Colors, Radius } from '@/constants/theme';
import {
  copyQrLink,
  isSandboxQr,
  openMidtransSimulator,
  saveQrImage,
} from '@/lib/qris-actions';

/**
 * Gambar QRIS + aksinya. Tahan gambar (long-press) atau tekan "Salin Link"
 * untuk menyalin URL gambar QR; di sandbox, URL itu ditempel di simulator
 * Midtrans untuk mensimulasikan pembayaran.
 */
export function QrisCode({
  url,
  orderNumber,
  size = 220,
}: {
  url: string;
  orderNumber: string;
  size?: number;
}): React.JSX.Element {
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const sandbox = isSandboxQr(url);

  const copy = async (): Promise<void> => {
    const result = await copyQrLink(url);
    if (result === 'copied') {
      setNotice(
        sandbox
          ? 'Link QR disalin. Tempel di simulator Midtrans untuk membayar.'
          : 'Link QR disalin.'
      );
    } else if (result === 'failed') {
      setNotice('Gagal menyalin link QR.');
    } else {
      setNotice(null);
    }
  };

  const save = async (): Promise<void> => {
    setSaving(true);
    setNotice(null);
    try {
      const result = await saveQrImage(url, orderNumber);
      if (result.status === 'saved') setNotice('Gambar QR tersimpan di galeri.');
      else if (result.status === 'denied') {
        Alert.alert('Izin galeri dibutuhkan', 'Izinkan Flowera menyimpan foto untuk mengunduh QR.');
      } else if (result.status === 'error') Alert.alert('Gagal mengunduh QR', result.reason);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        onLongPress={() => void copy()}
        delayLongPress={350}
        accessibilityRole="imagebutton"
        accessibilityLabel="Kode QRIS"
        accessibilityHint="Tahan untuk menyalin link gambar QR">
        {({ pressed }) => (
          <Image
            source={{ uri: url }}
            style={[styles.qr, { width: size, height: size }, pressed ? styles.pressed : null]}
            contentFit="contain"
          />
        )}
      </Pressable>
      <Text style={[sharedStyles.muted, styles.hint]}>Tahan kode QR untuk menyalin link-nya.</Text>

      <View style={styles.actions}>
        <View style={styles.action}>
          <OutlineButton
            label={saving ? 'Mengunduh...' : 'Unduh QR'}
            icon="file-download"
            disabled={saving}
            onPress={() => void save()}
          />
        </View>
        <View style={styles.action}>
          <OutlineButton label="Salin Link" icon="content-copy" onPress={() => void copy()} />
        </View>
      </View>

      {sandbox ? (
        <View style={styles.fullWidth}>
          <OutlineButton
            label="Buka Simulator Midtrans"
            icon="open-in-new"
            onPress={() => void openMidtransSimulator()}
          />
        </View>
      ) : null}

      {notice ? <Text style={[sharedStyles.link, styles.hint]}>{notice}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8, alignSelf: 'stretch' },
  qr: { borderRadius: Radius.md, backgroundColor: Colors.surfaceContainerLowest },
  pressed: { opacity: 0.6 },
  hint: { textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 8, alignSelf: 'stretch' },
  action: { flex: 1 },
  fullWidth: { alignSelf: 'stretch' },
});
