# Kasir POS - Aplikasi Point of Sale

Aplikasi Point of Sale (POS) offline-first yang dibangun dengan Next.js, Clerk, Supabase, dan Dexie.

## Fitur

- **Offline-First**: Bekerja tanpa koneksi internet dengan sinkronisasi otomatis saat online
- **Autentikasi**: Login dengan Clerk dan PIN 6 digit untuk memilih peran (Pemilik/Karyawan)
- **Manajemen Produk**: Tambah, edit, dan hapus produk dengan pelacakan stok
- **Manajemen Layanan**: Tambah, edit, dan hapus layanan
- **Manajemen Pelanggan**: Tambah, edit, dan hapus data pelanggan
- **Kasir**: Transaksi penjualan dengan perhitungan otomatis
- **Laporan**: Laporan penjualan dan analisis bisnis
- **Pencarian**: Pencarian produk, layanan, dan pelanggan
- **Struk**: Cetak struk dengan printer thermal (Bluetooth)
- **Sinkronisasi**: Sinkronisasi data antara perangkat dan cloud

## Teknologi

- **Framework**: Next.js 14+ (App Router)
- **UI**: shadcn/ui, TailwindCSS, Lucide React
- **Autentikasi**: Clerk
- **Database**: Supabase (PostgreSQL) + Dexie (IndexedDB)
- **Sinkronisasi**: Delta sync dengan cursor-based
- **Pencarian**: Fuse.js
- **Barcode**: ZXing Browser
- **Grafik**: Recharts
- **Printing**: Web Bluetooth + ESC/POS

## Persyaratan Sistem

- Node.js 18+ 
- Browser modern dengan dukungan Web Bluetooth
- Printer thermal yang mendukung ESC/POS (opsional)

## Instalasi

1. Clone repository:
```bash
git clone <repository-url>
cd pos-app
```

2. Install dependencies:
```bash
npm install
```

3. Konfigurasi environment variables:
```bash
cp .env.local.example .env.local
```

Edit `.env.local` dan tambahkan:
```
# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# App Configuration
NEXT_PUBLIC_APP_NAME="Kasir POS"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

4. Jalankan aplikasi:
```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

## Penggunaan

1. **Registrasi/Login**: Buat akun baru atau login dengan akun yang sudah ada
2. **Pilih Peran**: Setelah login, pilih peran (Pemilik/Karyawan) dan masukkan PIN:
   - Pemilik: 123456
   - Karyawan: 654321
3. **Kasir**: Tambah produk/layanan ke keranjang, pilih pelanggan, dan proses pembayaran
4. **Manajemen**: Tambah/edit produk, layanan, dan pelanggan
5. **Laporan**: Lihat laporan penjualan dan analisis bisnis
6. **Pengaturan**: Ubah PIN, konfigurasi struk, dan printer

## Struktur Proyek

```
src/
├── app/                    # Next.js App Router
│   ├── kasir/             # Halaman kasir
│   ├── produk/            # Halaman produk
│   ├── layanan/           # Halaman layanan
│   ├── pelanggan/         # Halaman pelanggan
│   ├── laporan/           # Halaman laporan
│   ├── setting/           # Halaman pengaturan
│   └── layout.tsx         # Layout utama
├── components/            # Komponen React
│   ├── ui/                # Komponen UI shadcn
│   ├── layout/            # Komponen layout
│   └── forms/             # Komponen form
├── lib/                   # Library utilitas
│   ├── auth/              # Autentikasi
│   ├── db/                # Database (Dexie, Supabase)
│   ├── sync/              # Sinkronisasi
│   └── utils/             # Utilitas
├── types/                 # Type definitions
└── hooks/                 # Custom hooks
```

## Kontribusi

1. Fork repository
2. Buat branch fitur (`git checkout -b feature/AmazingFeature`)
3. Commit perubahan (`git commit -m 'Add some AmazingFeature'`)
4. Push ke branch (`git push origin feature/AmazingFeature`)
5. Buka Pull Request

## Integrasi Android (Capacitor Remote URL)

1. **Instal Capacitor**: pastikan dependencies `@capacitor/core` dan `@capacitor/cli` sudah terpasang (`npm install @capacitor/core @capacitor/cli`). Konfigurasi utama ada di `capacitor.config.ts`; setel `CAPACITOR_REMOTE_URL` atau ubah langsung nilai `server.url` ke domain produksi Next.js Anda (wajib HTTPS).
2. **Siapkan proyek Android**: jalankan `npx cap add android`, lalu `npx cap sync android` setiap kali ada perubahan pada konfigurasi atau plugin.
3. **Konfigurasi izin**: di `android/app/src/main/AndroidManifest.xml`, tambahkan izin `INTERNET`, `BLUETOOTH`, `BLUETOOTH_ADMIN`, dan `BLUETOOTH_CONNECT` (untuk Android 12+). Jika aplikasi memuat domain Supabase/Clerk berbeda, aktifkan juga third-party cookies untuk WebView.
4. **Plugin Bluetooth native**: implementasikan plugin `BluetoothPrinter` di sisi Android (mis. `BluetoothPrinterPlugin.java`) yang mengekspor method `listPrinters`, `connect`, `print`, dan `disconnect`. Registrasikan plugin di `MainActivity` atau `MainApplication`. Plugin menerima `content` bertipe string `encoding: 'text'`.
5. **Integrasi front-end**: `src/lib/printer/bluetooth-printer.ts` kini otomatis memakai plugin native ketika berjalan di platform Capacitor; bila plugin tidak tersedia, aplikasi kembali ke implementasi Web Bluetooth sehingga tetap berfungsi di browser.

## Catatan Perubahan Terbaru

- Menambahkan dukungan konfigurasi Capacitor Remote URL (`capacitor.config.ts`) dan dependensi terkait.
- Memutakhirkan layanan printer (`src/lib/printer/bluetooth-printer.ts`) agar memprioritaskan plugin Bluetooth native dengan fallback Web Bluetooth.
- Tombol "Tambah Perangkat Baru" pada halaman Setting kini memicu pemindaian printer Bluetooth dan menampilkan hasilnya (`src/app/setting/page.tsx`).
- Pemindaian barcode di halaman kasir kini memakai ZXing dan membaca produk langsung dari database lokal (`src/lib/barcode/barcode-scanner.ts`).
- Pesan fallback Web Bluetooth sekarang memberi instruksi ketika fitur dinonaktifkan (`src/lib/printer/bluetooth-printer.ts`).
- Membersihkan log inisialisasi Supabase Storage (`src/lib/storage/init.ts`) agar menggunakan karakter ASCII yang konsisten dan mudah dibaca.

## Lisensi

Proyek ini dilisensikan di bawah Lisensi MIT - lihat file [LICENSE](LICENSE) untuk detail.

## Dukungan

Jika Anda mengalami masalah atau memiliki pertanyaan, silakan buka issue di repository.
