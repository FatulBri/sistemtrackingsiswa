import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpen, Plus } from "lucide-react";
import { getSession } from "@/lib/auth";

export default async function GuidePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const admin = session.role === "SUPER_ADMIN";
  const canEdit = session.role !== "PIMPINAN";
  const topics = [
    { title: "Menyiapkan tahun ajaran", href: "/academic-years", label: "Tahun Ajaran", steps: admin
      ? ["Buka Tahun Ajaran dan pilih Tambah Tahun.", "Isi nama periode, tanggal mulai, dan tanggal selesai. Centang Jadikan tahun aktif jika periode tersebut sedang berjalan, lalu simpan."]
      : ["Buka Tahun Ajaran untuk melihat periode yang tersedia.", "Cari periode bertanda Aktif. Hubungi Super Admin jika periode pendaftaran perlu ditambahkan."] },
    { title: canEdit ? "Menambahkan peserta didik" : "Mencari peserta didik", href: "/students", label: "Peserta Didik", steps: canEdit
      ? ["Cari nama peserta terlebih dahulu agar data tidak tercatat dua kali.", "Pilih Tambah Peserta, lengkapi identitas yang diwajibkan, lalu simpan. Untuk banyak peserta, pilih Impor Excel dan periksa pratinjau sebelum menyimpan."]
      : ["Masukkan nama peserta dan tekan Cari.", "Persempit hasil dengan filter tahun ajaran atau jenis kelamin."] },
    { title: canEdit ? "Mencatat pendaftaran" : "Memantau pendaftaran", href: "/registrations", label: "Pendaftaran", steps: canEdit
      ? ["Pastikan peserta dan tahun ajaran sudah tersedia. Pilih Pendaftaran Baru.", "Pilih peserta, tahun ajaran, serta Paket A, B, atau C. Isi sumber pendaftaran, perekomendasi bila ada, dan status, lalu simpan.", "Gunakan filter program atau status untuk menemukan kembali pendaftaran."]
      : ["Pilih tahun ajaran dan status yang ingin ditinjau.", "Pilih kartu Paket A, B, atau C untuk mempersempit daftar. Pilih Semua program untuk melihat seluruh paket."] },
    { title: "Membaca ringkasan dan peringkat", href: "/dashboard", label: "Ringkasan", steps: ["Lihat grafik bulanan untuk tahun ajaran aktif. Panel peserta per program menunjukkan jumlah dan persentase pendaftaran yang sudah memiliki program.", "Pada Perekomendasi teratas, pilih Lihat peringkat untuk melihat urutan berdasarkan jumlah rekomendasi."] },
    { title: "Mengunduh laporan pendaftaran", href: "/reports", label: "Laporan", steps: ["Buka Laporan dan cari Laporan Pendaftaran.", "Pilih Ekspor Excel. Buka berkas laporan-pendaftaran.xlsx dari folder unduhan browser."] },
    ...(admin ? [{ title: "Membuat akun pengurus", href: "/accounts", label: "Akun pengurus", steps: ["Masukkan nama dan email pengurus, lalu pilih Operator, Pimpinan, atau Super Admin sesuai tugasnya.", "Isi kata sandi dan konfirmasinya, lalu pilih Buat akun. Setelah muncul konfirmasi, pengurus dapat masuk menggunakan email dan kata sandi tersebut."] }] : []),
  ];
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="brand-banner"><BookOpen className="mb-3 text-[#ffe367]" size={27} /><h1 className="page-title">Panduan penggunaan</h1><p className="mt-2 text-sm text-white/90">Pilih tugas untuk melihat langkah dan membuka halaman terkait.</p></header>
      <section aria-label="Topik panduan" className="panel divide-y divide-[#e2e8df] py-1 sm:py-1">
        {topics.map(topic => (
          <details key={topic.href} className="group py-1">
            <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 rounded-md py-3 text-[15px] font-semibold marker:hidden">{topic.title}<Plus size={17} className="shrink-0 text-[#387649] transition-transform group-open:rotate-45" /></summary>
            <ol className="list-decimal space-y-2 pl-6 text-sm leading-6 text-slate-700">{topic.steps.map(step => <li key={step}>{step}</li>)}</ol>
            <Link href={topic.href} className="my-3 inline-flex min-h-10 items-center gap-2 rounded-md px-2 text-sm font-semibold text-[#256740] hover:bg-green-50">Buka {topic.label}<ArrowRight size={15} /></Link>
          </details>
        ))}
      </section>
    </div>
  );
}
