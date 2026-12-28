# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Backend API

Beranda memuat kategori, produk, dan florist dari Flowera REST API
(`GET /api/user/home`). Alamat API default diturunkan dari host Metro
(`http://<host-metro>:3001/api`) agar perangkat fisik bisa mengakses backend
di LAN. Override bila backend berjalan di host lain:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.10:3001/api npx expo start
```

Kalau `EXPO_PUBLIC_API_URL` berisi URL publik (mis. tunnel
`https://flowera-api.ayubi.my.id/api`), nilainya dipakai apa adanya dan
`EXPO_PUBLIC_API_HOST` diabaikan.

`EXPO_PUBLIC_FILE_URL` mengatur origin gambar upload; default-nya origin API.

## Booking (pesan untuk tanggal tertentu)

Di checkout pembeli bisa memilih **Booking tanggal**. Pesanannya tetap pesanan
biasa yang dibayar lunas lewat QRIS, hanya ditambah target tanggal tiba.

- Paling cepat: hari ini + lama kirim kurir + 2 hari merangkai. Paling jauh 90
  hari. Aturannya di backend (`src/common/helpers/booking.helper.ts`); aplikasi
  memakai `src/utils/booking.ts` supaya kalender hanya menawarkan tanggal valid.
- Penjual bisa langsung mengonfirmasi, tetapi "Mulai Kerjakan" baru aktif di
  hari mulai merangkai. Backend juga menolak kalau terlalu awal.
- Di hari itu penjual dan pembeli menerima push pengingat, dicek tiap jam pukul
  08.00-20.00 WIB (`src/booking/booking-reminder.scheduler.ts` di backend).
- Pilihan booking hanya muncul bila backend sudah mendukungnya. Setup backend:
  `pnpm migration:run` (kolom baru di tabel `ORDER`), lalu restart API.

## Push notification status pesanan

Pembeli dan penjual menerima push notification setiap status pesanan berubah
(dibayar, dikonfirmasi penjual, dikerjakan, foto hasil siap dicek, revisi,
dikirim, diterima). Tap notifikasi membuka detail pesanan (`/order/<id>` untuk
pembeli, `/seller/order/<id>` untuk penjual). Status izin notifikasi
ada di **Profil → Notifikasi**.

- Kode aplikasi: `src/lib/push-notifications.ts` (izin, channel `orders`,
  Expo push token), `src/contexts/push-context.tsx` (daftar token ke backend
  setiap login), `src/hooks/use-notification-observer.ts` (terima notifikasi
  dan perutean saat di-tap).
- Backend: modul `src/push` (tabel `PUSH_TOKEN`, endpoint
  `/api/user/push-token`, pengiriman lewat Expo Push API).

Push remote **tidak jalan di Expo Go Android** (sejak SDK 53); pakai
development build. Setup sekali:

1. `npx eas-cli@latest init` — membuat project EAS dan menulis
   `extra.eas.projectId` ke `app.json`.
2. Firebase Console → buat project → tambah aplikasi Android dengan package
   `com.flowera.praktikum` → unduh `google-services.json` ke root project ini.
3. Firebase → Project settings → Service accounts → *Generate new private key*,
   lalu unggah lewat `npx eas-cli@latest credentials` (Android → development →
   Google Service Account → *Manage your Google Service Account Key for Push
   Notifications (FCM V1)*). File kunci ini **jangan** di-commit.
4. `npx eas-cli@latest build --profile development --platform android`, pasang
   APK-nya, lalu `npx expo start` dan buka lewat development build.
5. Backend: `pnpm migration:run` (membuat tabel `PUSH_TOKEN`), lalu restart API.

Cara mencoba: masuk sebagai pembeli di perangkat, lalu ubah status pesanannya
dari akun penjual. Notifikasi lokal muncul setelah akun baru berhasil dibuat.

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
