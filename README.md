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
- Asisten chat pencarian data berbasis bahasa alami sederhana
- Filter tahun ajaran dan status pendaftaran
- Impor Excel peserta dengan pratinjau dan deteksi duplikasi
- Student and parent/guardian profile fields for Dapodik preparation
- Filter-aware, two-sheet workbook for manual Dapodik data entry
- Login berbasis cookie + role
- API authorization untuk operasi mutasi

## Asisten chat data

Tombol **Tanya Data** tersedia di dashboard setelah login. Asisten dapat mencari peserta, menghitung pendaftar, dan melihat ranking melalui query Prisma terstruktur; chat tidak menerima atau menjalankan SQL bebas. FAQ tentang PKBM dan penggunaan aplikasi dijawab secara lokal.

Pertanyaan umum yang tidak terkait data sekolah dapat dijawab Google Gemini. Hanya pertanyaan yang diketik pengguna yang dikirim ke Gemini; riwayat chat dan hasil database tidak ikut dikirim. Jangan masukkan nama, nomor identitas, kontak, atau informasi pribadi ke pertanyaan umum. Jawaban tentang biaya, syarat, alamat, dan kebijakan resmi sekolah tetap harus dikonfirmasi kepada pengelola. Tanpa `GEMINI_API_KEY`, fitur data dan FAQ lokal tetap tersedia, tetapi jawaban umum AI tidak aktif.

## Persyaratan

- Node.js 20 atau lebih baru
- PostgreSQL / Neon / Supabase

## Konfigurasi lokal

1. Salin `.env.example` menjadi `.env`.
2. Isi `DATABASE_URL` dan `AUTH_SECRET`. Buat secret unik minimal 32 byte, misalnya dengan `openssl rand -base64 32`; jangan gunakan nilai contoh atau membagikan secret. Untuk jawaban umum AI, tambahkan `GEMINI_API_KEY` dari Google AI Studio. `GEMINI_MODEL` opsional dan default-nya `gemini-3.1-flash-lite`.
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
2. Tambahkan `DATABASE_URL` dan `AUTH_SECRET` yang unik (minimal 32 byte acak) pada Environment Variables Vercel. Tambahkan `GEMINI_API_KEY` secara opsional untuk jawaban umum AI dan `GEMINI_MODEL` bila ingin mengganti model. Jangan gunakan secret lokal atau membagikannya.
3. Build command:

```bash
npx prisma generate && npx prisma migrate deploy && npm run build
```

4. Jalankan seed produksi secara manual bila akun awal diperlukan.

## Keamanan

- Password menggunakan bcrypt.
- Session menggunakan JWT terenkripsi dalam cookie HTTP-only.
- Endpoint mutasi memeriksa role.
- Password dan secret tidak boleh diletakkan pada variabel `NEXT_PUBLIC_*`.
- Gunakan HTTPS dan batasi akses database.

# sistemtrackingsiswa
