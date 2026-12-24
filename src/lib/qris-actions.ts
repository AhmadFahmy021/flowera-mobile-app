/**
 * Aksi untuk gambar QRIS Midtrans: salin link, simpan ke galeri, dan buka
 * simulator pembayaran sandbox.
 *
 * `expo-clipboard` dan `expo-media-library` adalah modul native. Build lama
 * (development build yang dibuat sebelum paket ini ditambahkan) belum
 * memilikinya, jadi keberadaannya dicek dulu dan ada jalur cadangan:
 * salin → lembar Bagikan (ada tombol "Salin" di Android), unduh → buka gambar
 * di browser.
 */

import { requireOptionalNativeModule } from 'expo';
import { File, Paths } from 'expo-file-system';
import * as WebBrowser from 'expo-web-browser';
import { Platform, Share } from 'react-native';

/** Simulator Midtrans sandbox: tempel URL gambar QR di sini untuk membayar. */
export const MIDTRANS_QRIS_SIMULATOR_URL = 'https://simulator.sandbox.midtrans.com/v2/qris/index';

export function isSandboxQr(url: string): boolean {
  return /sandbox\.midtrans\.com/i.test(url);
}

const hasClipboard =
  Platform.OS === 'web' || requireOptionalNativeModule('ExpoClipboard') !== null;
const hasMediaLibrary =
  Platform.OS !== 'web' && requireOptionalNativeModule('ExpoMediaLibraryNext') !== null;

export type CopyResult = 'copied' | 'shared' | 'failed';

/** Salin URL gambar QR ke clipboard (atau buka lembar Bagikan sebagai cadangan). */
export async function copyQrLink(url: string): Promise<CopyResult> {
  if (hasClipboard) {
    try {
      const Clipboard = await import('expo-clipboard');
      await Clipboard.setStringAsync(url);
      return 'copied';
    } catch (error) {
      if (__DEV__) console.warn('[qris] Gagal menyalin ke clipboard:', error);
    }
  }

  try {
    await Share.share({ message: url });
    return 'shared';
  } catch {
    return 'failed';
  }
}

export type SaveResult =
  | { status: 'saved' }
  | { status: 'denied' }
  | { status: 'opened' }
  | { status: 'error'; reason: string };

function safeName(value: string): string {
  return value.replace(/[^a-z0-9_-]+/gi, '-').slice(0, 60) || 'flowera';
}

/** Unduh gambar QR lalu simpan ke galeri; tanpa modul galeri, buka di browser. */
export async function saveQrImage(url: string, orderNumber: string): Promise<SaveResult> {
  if (!hasMediaLibrary) {
    await WebBrowser.openBrowserAsync(url);
    return { status: 'opened' };
  }

  try {
    const MediaLibrary = await import('expo-media-library');
    const permission = await MediaLibrary.requestPermissionsAsync(true, ['photo']);
    if (!permission.granted) return { status: 'denied' };

    const target = new File(Paths.cache, `qris-${safeName(orderNumber)}.png`);
    const file = await File.downloadFileAsync(url, target, { idempotent: true });
    await MediaLibrary.Asset.create(file.uri);
    return { status: 'saved' };
  } catch (error) {
    return {
      status: 'error',
      reason: error instanceof Error ? error.message : 'Gagal menyimpan gambar QR.',
    };
  }
}

export async function openMidtransSimulator(): Promise<void> {
  await WebBrowser.openBrowserAsync(MIDTRANS_QRIS_SIMULATOR_URL);
}
