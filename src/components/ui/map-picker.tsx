import React from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

import { Colors } from '@/constants/theme';
import { buildMapHtml, parseMapMessage, type MapPoint } from '@/utils/map-html';

export interface MapPickerProps {
  visible: boolean;
  /** Titik awal; `null` memusatkan peta di Indonesia. */
  center?: MapPoint | null;
  zoom?: number;
  confirmLabel?: string;
  hint?: string;
  onCancel: () => void;
  onConfirm: (point: MapPoint) => void;
}

/**
 * Peta pemilih titik untuk Android dan iOS.
 *
 * Leaflet berjalan di dalam `WebView`; titik dikirim balik lewat
 * `postMessage`/`onMessage` sehingga tidak ada modul native peta yang perlu
 * dibangun ulang. Ubin diambil dari OpenStreetMap, jadi tidak butuh kunci API.
 */
export function MapPicker({
  visible,
  center,
  zoom,
  confirmLabel = 'Pakai titik ini',
  hint,
  onCancel,
  onConfirm,
}: MapPickerProps): React.JSX.Element {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {visible ? (
          <WebView
            originWhitelist={['*']}
            source={{ html: buildMapHtml({ center, zoom, confirmLabel, hint }) }}
            style={styles.web}
            javaScriptEnabled
            domStorageEnabled
            // Peta butuh posisi awal dari aplikasi, bukan dari GPS internal WebView.
            geolocationEnabled={false}
            setSupportMultipleWindows={false}
            onMessage={(event) => {
              const message = parseMapMessage(event.nativeEvent.data);
              if (!message) return;
              if (message.type === 'cancel') onCancel();
              if (message.type === 'confirm') {
                onConfirm({ latitude: message.latitude, longitude: message.longitude });
              }
            }}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
  web: { flex: 1, backgroundColor: Colors.background },
});
