# Student Database & Referral Tracking System

Aplikasi administrasi peserta didik berbasis Next.js App Router, PostgreSQL, Prisma, dan TanStack Recharts.

## Fitur awal tersedia

- Dashboard berbasis database
- CRUD peserta didik
- Soft-delete peserta didik khusus Super Admin; data tetap tersimpan untuk audit
- CRUD perekomendasi
- Pendaftaran dan tracking rekomendasi
- Tahun ajaran aktif
- Ranking perekomendasi
- Status pendaftaran dan riwayat status
- Export Excel
- Asisten chat pencarian data dengan pilihan topik dan pertanyaan
- Filter tahun ajaran dan status pendaftaran
- Impor Excel peserta dengan pratinjau dan deteksi duplikasi
- Student and parent/guardian profile fields for Dapodik preparation
- Filter-aware, two-sheet workbook for manual Dapodik data entry
- Login berbasis cookie + role
- API authorization untuk operasi mutasi

## Asisten chat data

Buka **Tanya Data** di dashboard, lalu ketik pertanyaan tentang sistem atau gunakan tombol topik dan pertanyaan. Asisten menampilkan panduan aplikasi, jumlah pendaftaran, atau ringkasan perekomendasi.

## Persyaratan

- Node.js 20 atau lebih baru
- PostgreSQL / Neon / Supabase

## Konfigurasi lokal

1. Salin `.env.example` menjadi `.env`.
2. Isi `DATABASE_URL` dan `AUTH_SECRET`. Buat secret unik minimal 32 byte, misalnya dengan `openssl rand -base64 32`; jangan gunakan nilai contoh atau membagikan secret.
3. Jalankan:

```bash
npm install
npx prisma generate
npx prisma migrate dev --name init
npx prisma db seed
npm run dev
```

4. Buka `http://localhost:3000/login`.

Akun seed awal:

- Email: `admin@sekolah.local`
- Password: `Admin123!`

Ganti password akun seed sebelum penggunaan produksi.

The Dapodik workbook is a preparation aid for manual entry, not a verified official Dapodik import template. Verify the latest Dapodik fields and each student's source documents before use. Apply pending database migrations with `npx prisma migrate deploy` before deploying updated application code.

## Deployment Vercel

1. Buat database PostgreSQL pada Neon atau Supabase.
2. Untuk Supabase di Vercel, pilih **Transaction pooler** dari menu **Connect** dan gunakan URL port `6543` sebagai `DATABASE_URL`. Aplikasi membatasi pool Prisma menjadi satu koneksi per instance dan mengaktifkan `pgbouncer=true` untuk port transaction pooler. Jangan gunakan URL **Session pooler** port `5432` untuk fungsi serverless.
3. Tambahkan `AUTH_SECRET` unik minimal 32 byte pada Environment Variables Vercel. Jangan gunakan secret lokal atau membagikannya.
4. Gunakan build command default Vercel, `npm run build`. Sebelum deployment setelah ada migrasi baru, jalankan migrasi dari lingkungan yang punya akses ke database:

```bash
npx prisma migrate deploy
```

5. Jalankan seed produksi secara manual bila akun awal diperlukan.

## Keamanan

- Password menggunakan bcrypt.
- Session menggunakan JWT terenkripsi dalam cookie HTTP-only.
- Endpoint mutasi memeriksa role.
- Password dan secret tidak boleh diletakkan pada variabel `NEXT_PUBLIC_*`.
- Gunakan HTTPS dan batasi akses database.

# sistemtrackingsiswa
