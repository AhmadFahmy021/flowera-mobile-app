/**
 * Salinan foto hasil image picker yang aman disimpan sampai diunggah.
 *
 * Image picker menaruh hasilnya di folder cache. Di Expo Go cache itu bisa
 * dibersihkan (mis. setelah aplikasi di-reload atau Expo Go ditutup), padahal
 * URI-nya masih tersimpan di state form → unggahan gagal dengan ENOENT. Foto
 * yang tidak langsung diunggah karena itu disalin ke folder dokumen milik
 * aplikasi sendiri, lalu salinan lama dibersihkan otomatis.
 */

import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

const FOLDER = 'pending-uploads';
/** Salinan yang lebih tua dari ini dianggap sudah tidak dipakai form mana pun. */
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

let cleaned = false;

function uploadsDirectory(): Directory {
  const directory = new Directory(Paths.document, FOLDER);
  directory.create({ intermediates: true, idempotent: true });
  return directory;
}

/** Nama file diawali timestamp, jadi umur salinan bisa dibaca dari namanya. */
function removeStaleCopies(directory: Directory): void {
  if (cleaned) return;
  cleaned = true;

  const now = Date.now();
  for (const entry of directory.list()) {
    const createdAt = Number(entry.name.split('-')[0]);
    if (entry instanceof File && Number.isFinite(createdAt) && now - createdAt > MAX_AGE_MS) {
      try {
        entry.delete();
      } catch {
        // Gagal menghapus salinan lama tidak boleh mengganggu pemilihan foto.
      }
    }
  }
}

/**
 * Salin foto hasil picker ke folder aplikasi dan kembalikan URI salinannya.
 * Di web, atau bila penyalinan gagal, URI asli dikembalikan apa adanya.
 */
export function keepPickedFile(uri: string): string {
  if (Platform.OS === 'web') return uri;

  try {
    const source = new File(uri);
    const directory = uploadsDirectory();
    removeStaleCopies(directory);

    const extension = source.extension || '.jpg';
    const random = Math.random().toString(36).slice(2, 8);
    const target = new File(directory, `${Date.now()}-${random}${extension}`);
    source.copySync(target);
    return target.uri;
  } catch (error) {
    if (__DEV__) console.warn('[picked-files] Gagal menyalin foto, pakai URI asli:', error);
    return uri;
  }
}
