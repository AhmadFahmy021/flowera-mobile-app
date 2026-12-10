import React, { useEffect, useRef } from 'react';
import { Modal, StyleSheet, View } from 'react-native';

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
 * Peta pemilih titik untuk web.
 *
 * `react-native-webview` tidak mendukung web (komponennya hanya menampilkan
 * teks "tidak didukung"), jadi dokumen yang sama dari `buildMapHtml` dimuat ke
 * `iframe` lewat `srcdoc`. Komunikasi memakai `postMessage` dengan `origin`
 * dokumen `srcdoc` ("null"), dan hanya pesan berbentuk JSON peta yang diterima.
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
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const html = buildMapHtml({ center, zoom, confirmLabel, hint });

  // Pendengar dipasang sekali saat modal tampil; `html` ikut berubah bila titik
  // awal berubah, dan iframe memuat ulang dokumen barunya sendiri.
  useEffect(() => {
    if (!visible) return;

    const onMessage = (event: MessageEvent): void => {
      if (event.source !== iframeRef.current?.contentWindow) return;

      const message = parseMapMessage(event.data);
      if (!message) return;
      if (message.type === 'cancel') onCancel();
      if (message.type === 'confirm') {
        onConfirm({ latitude: message.latitude, longitude: message.longitude });
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [visible, onCancel, onConfirm]);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCancel}>
      <View style={styles.screen}>
        {visible ? (
          <iframe
            ref={iframeRef}
            title="Pilih titik alamat"
            srcDoc={html}
            style={{ border: '0', flex: 1, width: '100%', height: '100%' }}
          />
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.background },
});
