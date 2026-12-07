"use client";

import { useEffect, useState } from "react";
import { Plus, Search, Trash2, UsersRound } from "lucide-react";
import { useToast } from "@/components/toast-provider";

type Referrer = { id: string; name: string; phone?: string; category: string; active: boolean; _count?: { registrations: number } };

export default function ReferrersPage() {
  const [items, setItems] = useState<Referrer[]>([]);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [canDeleteReferrers, setCanDeleteReferrers] = useState(false);
  const [deletingReferrerId, setDeletingReferrerId] = useState<string | null>(null);
  const { showToast } = useToast();
  useEffect(() => {
    let cancelled = false;
    async function fetchReferrers() {
      try {
        const response = await fetch("/api/referrers");
        if (!response.ok) throw new Error("Data perekomendasi gagal dimuat.");
        const result: Referrer[] = await response.json();
        if (!cancelled) {
          setItems(result);
          setCanDeleteReferrers(response.headers.get("X-Can-Delete-Referrers") === "true");
        }
      } catch (error) {
        if (!cancelled) showToast(error instanceof Error ? error.message : "Data perekomendasi gagal dimuat.", "error");
      }
    }
    void fetchReferrers();
    return () => { cancelled = true; };
  }, [showToast]);

  const normalizedSearch = search.trim().toLocaleLowerCase("id-ID");
  const filteredItems = items.filter((item) => {
    const searchableText = `${item.name} ${item.phone ?? ""} ${item.category.replaceAll("_", " ")}`.toLocaleLowerCase("id-ID");
    return searchableText.includes(normalizedSearch);
  });

  async function deleteReferrer(referrer: Referrer) {
    const confirmed = window.confirm(
      `Hapus perekomendasi "${referrer.name}" dari daftar?\n\nData akan diarsipkan, dan riwayat pendaftaran tetap tersimpan.`,
    );
    if (!confirmed) return;
    setDeletingReferrerId(referrer.id);
    try {
      const response = await fetch(`/api/referrers/${referrer.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Perekomendasi gagal dihapus.");
      setItems((current) => current.filter((item) => item.id !== referrer.id));
      showToast("Perekomendasi berhasil diarsipkan.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Perekomendasi gagal dihapus.", "error");
    } finally {
      setDeletingReferrerId(null);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(
      Array.from(form.entries())
        .filter(([, value]) => typeof value === "string" && value.trim() !== "")
        .map(([key, value]) => [key, value]),
    );
    try {
      const res = await fetch("/api/referrers", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify(body) });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Gagal menyimpan perekomendasi.");
      setOpen(false);
      const refreshed = await fetch("/api/referrers");
      if (!refreshed.ok) throw new Error("Data berhasil disimpan, tetapi daftar tidak dapat diperbarui.");
      setItems(await refreshed.json());
      showToast("Perekomendasi berhasil ditambahkan.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal menyimpan perekomendasi.", "error");
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="page-title">Perekomendasi</h1><p className="mt-1 text-sm text-slate-500">Kelola guru, alumni, mitra, dan masyarakat</p></div><button onClick={() => setOpen(true)} className="action-primary"><Plus size={16} /> Tambah</button></div>
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 p-4"><div className="relative max-w-sm"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label="Cari perekomendasi" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Cari nama, kategori, atau nomor HP..." className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></div></div>
        <div className="overflow-x-auto"><table className="w-full text-left"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Nama</th><th className="px-5 py-3">Kategori</th><th className="px-5 py-3">Nomor HP</th><th className="px-5 py-3">Total Siswa</th><th className="px-5 py-3">Status</th>{canDeleteReferrers && <th className="px-5 py-3 text-right">Aksi</th>}</tr></thead><tbody className="divide-y divide-slate-100">{filteredItems.map((item) => <tr key={item.id} className="text-sm"><td className="px-5 py-4"><div className="flex items-center"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><UsersRound size={17} /></span><span className="ml-3 font-semibold">{item.name}</span></div></td><td className="px-5 py-4">{item.category.replaceAll("_", " ")}</td><td className="px-5 py-4">{item.phone || "-"}</td><td className="px-5 py-4 font-bold">{item._count?.registrations ?? 0}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{item.active ? "Aktif" : "Nonaktif"}</span></td>{canDeleteReferrers && <td className="px-5 py-4 text-right"><button type="button" onClick={() => void deleteReferrer(item)} disabled={deletingReferrerId === item.id} aria-label={`Hapus perekomendasi ${item.name}`} className="inline-flex items-center rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-50"><Trash2 size={14} className="mr-1.5" />{deletingReferrerId === item.id ? "Mengarsipkan..." : "Hapus"}</button></td>}</tr>)}{filteredItems.length === 0 && <tr><td colSpan={canDeleteReferrers ? 6 : 5} className="py-12 text-center text-sm text-slate-400">{items.length === 0 ? "Belum ada perekomendasi." : "Tidak ada perekomendasi yang cocok."}{items.length > 0 && <button type="button" onClick={() => setSearch("")} className="ml-2 font-semibold text-emerald-700 hover:text-emerald-900">Hapus pencarian</button>}</td></tr>}</tbody></table></div>
      </div>
      {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4"><form onSubmit={submit} className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl"><h2 className="text-lg font-bold">Tambah Perekomendasi</h2><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium sm:col-span-2">Nama lengkap<input name="name" required className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label><label className="text-sm font-medium">Kategori<select name="category" className="mt-1 w-full rounded-lg border px-3 py-2.5"><option value="GURU">Guru</option><option value="ALUMNI">Alumni</option><option value="PENGURUS">Pengurus</option><option value="ORANG_TUA">Orang tua</option><option value="MASYARAKAT">Masyarakat umum</option><option value="MITRA_LEMBAGA">Mitra lembaga</option><option value="LAINNYA">Lainnya</option></select></label><label className="text-sm font-medium">Nomor HP<input name="phone" className="mt-1 w-full rounded-lg border px-3 py-2.5" /></label></div><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-4 py-2.5">Batal</button><button className="action-primary">Simpan</button></div></form></div>}
    </div>
  );
}
