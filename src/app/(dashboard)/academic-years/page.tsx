"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { useToast } from "@/components/toast-provider";

type Year = { id: string; name: string; startDate: string; endDate: string; isActive: boolean };

export default function AcademicYearsPage() {
  const [items, setItems] = useState<Year[]>([]);
  const [open, setOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { showToast } = useToast();
  useEffect(() => {
    let cancelled = false;
    async function fetchYears() {
      const response = await fetch("/api/academic-years");
      if (response.ok) {
        const result = await response.json();
        if (!cancelled) setItems(result);
      }
    }
    void fetchYears();
    return () => { cancelled = true; };
  }, [refreshKey]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/academic-years", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ name: form.get("name"), startDate: form.get("startDate"), endDate: form.get("endDate"), isActive: form.get("isActive") === "on" }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tahun ajaran gagal disimpan.");
      setOpen(false);
      setRefreshKey((key) => key + 1);
      showToast("Tahun ajaran berhasil ditambahkan.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Tahun ajaran gagal disimpan.", "error");
    }
  }
  return <div className="space-y-5"><div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="page-title">Tahun Ajaran</h1><p className="mt-1 text-sm text-slate-500">Kelola periode pendaftaran</p></div><button onClick={() => setOpen(true)} className="action-primary"><Plus size={16} /> Tambah Tahun</button></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{items.map((item) => <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><h2 className="font-bold text-slate-900">{item.name}</h2>{item.isActive && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Aktif</span>}</div><p className="mt-3 text-sm text-slate-500">{new Date(item.startDate).toLocaleDateString("id-ID")} - {new Date(item.endDate).toLocaleDateString("id-ID")}</p></div>)}{items.length === 0 && <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-400 md:col-span-2 xl:col-span-3">Belum ada tahun ajaran.</div>}</div>{open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 p-4"><form onSubmit={submit} className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"><h2 className="text-lg font-bold">Tambah Tahun Ajaran</h2><div className="mt-5 space-y-4"><label className="block text-sm font-medium">Nama tahun ajaran<input name="name" required placeholder="2026/2027" className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label><label className="block text-sm font-medium">Tanggal mulai<input type="date" name="startDate" required className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label><label className="block text-sm font-medium">Tanggal selesai<input type="date" name="endDate" required className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isActive" className="accent-[#087c68]" /> Jadikan tahun aktif</label></div><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={() => setOpen(false)} className="rounded-lg border px-4 py-2.5">Batal</button><button className="action-primary">Simpan</button></div></form></div>}</div>;
}
