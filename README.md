# Flowera

Flowera adalah marketplace buket bunga untuk Android. Pembeli sering ragu memesan
bunga secara online karena tidak tahu hasil rangkaiannya. Di Flowera, penjual
mengirim foto hasil rangkaian dulu, lalu pembeli menyetujuinya atau meminta revisi
sebelum buket dikirim.

Aplikasi ini dipakai oleh pembeli buket, pemilik toko bunga, dan admin. Dibuat
untuk Ujian Akhir Praktikum Pemrograman Mobile, Universitas Muhammadiyah Malang.

## Tampilan

| Beranda | Produk | Titik alamat |
|---|---|---|
| ![Beranda](docs/screenshots/beranda.jpg) | ![Detail produk](docs/screenshots/produk.jpg) | ![Pilih alamat di peta](docs/screenshots/peta.jpg) |

| Pembayaran | Cek foto hasil | Dasbor penjual |
|---|---|---|
| ![Pembayaran QRIS](docs/screenshots/pembayaran.jpg) | ![Detail pesanan](docs/screenshots/pesanan.jpg) | ![Dasbor penjual](docs/screenshots/penjual.jpg) |

Tangkapan layar memakai data contoh.

## Tech Stack

- **Aplikasi:** React Native 0.88, Expo SDK 58, Expo Router, TypeScript
- **Backend:** REST API NestJS dan TypeORM (repositori terpisah)
- **Database:** PostgreSQL di Supabase
- **Pembayaran:** QRIS lewat Midtrans Sandbox
- **Notifikasi:** Expo Notifications dan Firebase Cloud Messaging
- **Peta:** Leaflet dan OpenStreetMap

## Akun Demo

| Peran | Email | Password |
|---|---|---|
| Pembeli | `pembeli.demo@flowera.id` | `12345678` |
| Penjual | `penjual.demo@flowera.id` | `12345678` |
| Admin | `admin.demo@flowera.id` | `12345678` |

Beranda dan detail produk bisa dibuka tanpa login.

## Fitur Utama

1. **Autentikasi dan profil:** daftar, masuk, ubah password, serta foto profil dari kamera atau galeri.
2. **Katalog:** pencarian, kategori, varian, dan add-on seperti kartu ucapan.
3. **Keranjang dan checkout:** pilihan alamat lewat peta atau GPS, serta ongkir per kurir.
4. **Pembayaran QRIS:** kode QR bisa diunduh, dan status pembayarannya bisa dicek dari aplikasi.
5. **Booking tanggal:** buket dipesan untuk tanggal acara, dan penjual diingatkan saat mulai merangkai.
6. **Persetujuan foto hasil:** pembeli menyetujui atau meminta revisi dengan catatan.
7. **Notifikasi status pesanan** untuk pembeli dan penjual.
8. **Dasbor penjual:** ringkasan penjualan, produk, varian, serta pesanan dengan filter status.
9. **Panel admin:** pengguna, penjual, kategori, dan semua pesanan.

## Cara Menjalankan Lokal

Butuh Node.js versi LTS dan npm.

1. Salin konfigurasi:

   ```bash
   cp .env.example .env
   ```

2. Pasang dependency:

   ```bash
   npm install
   ```

3. Jalankan aplikasi:

   ```bash
   npx expo start --go
   ```

   Pindai kode QR dengan Expo Go, atau tekan `w` untuk membuka versi web.

Data tidak perlu di-seed karena `.env.example` mengarah ke API publik Flowera. Untuk
memakai backend sendiri, ubah `EXPO_PUBLIC_API_URL` di `.env`, lalu mulai ulang Metro
dengan `npx expo start -c`.

Notifikasi push tidak berjalan di Expo Go Android. Untuk mencobanya, pakai APK rilis
atau development build.

## Rilis APK

Unduh `app.apk` versi terbaru di halaman
[GitHub Releases](https://github.com/AhmadFahmy021/flowera-mobile-app/releases).

Untuk membuat berkas rilis sendiri:

```bash
npx eas-cli@latest build -p android --profile preview
npx expo export --platform web
```

Perintah pertama menghasilkan APK. Perintah kedua menghasilkan folder `dist/` untuk
`web-dist.zip`.

## Video Marketing

- Instagram: menyusul

## Dokumentasi Kode

Penjelasan struktur kode, alur data, dan pemetaan ke modul praktikum ada di
[Dokumentasi Alur Logika](docs/Dokumentasi-Alur-Logika-Flowera.pdf).

<details>
<summary>Catatan pengembang: push notification</summary>

- Izin, channel `orders`, dan Expo push token: `src/lib/push-notifications.ts`.
- Pendaftaran token ke backend setelah login: `src/contexts/push-context.tsx`.
- Tap notifikasi membuka detail pesanan: `src/hooks/use-notification-observer.ts`.

Kunci service account Firebase diunggah lewat `npx eas-cli@latest credentials` dan
**tidak boleh** di-commit. `google-services.json` juga tidak ikut repo. Untuk build
sendiri, unduh dari Firebase Console (package `com.flowera.praktikum`) dan simpan di
folder utama proyek.

</details>

<details>
<summary>Catatan pengembang: booking</summary>

- Tanggal paling cepat adalah hari ini ditambah lama kirim kurir dan 2 hari
  merangkai. Paling jauh 90 hari.
- Aturannya ada di backend dan diperiksa ulang di sana. Aplikasi memakai
  `src/utils/booking.ts` supaya kalender hanya menawarkan tanggal yang valid.
- Tombol "Mulai Kerjakan" baru aktif di hari mulai merangkai.

</details>
