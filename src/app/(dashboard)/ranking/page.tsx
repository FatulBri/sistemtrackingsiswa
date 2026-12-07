"use client";

import { useEffect, useState } from "react";


export default function PeringkatPage() {
  const [ranking, setPeringkat] = useState<{ name: string; total: number }[]>([]);
  useEffect(() => { fetch("/api/dashboard").then(async (r) => r.ok && setPeringkat((await r.json()).ranking ?? [])); }, []);
  return <div className="space-y-5"><div><h1 className="page-title">Peringkat Perekomendasi</h1><p className="mt-1 text-sm text-slate-500">Kontribusi siswa berdasarkan rekomendasi utama</p></div><div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm"><table className="w-full text-left"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-5 py-3">Peringkat</th><th className="px-5 py-3">Nama</th><th className="px-5 py-3">Total Siswa</th></tr></thead><tbody className="divide-y divide-slate-100">{ranking.map((item, index) => <tr key={item.name} className="text-sm"><td className="px-5 py-4"><span className={`flex h-9 w-9 items-center justify-center rounded-full ${index < 3 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600"}`}>{index + 1}</span></td><td className="px-5 py-4 font-semibold">{item.name}</td><td className="px-5 py-4 text-lg font-bold text-slate-900">{item.total}</td></tr>)}{ranking.length === 0 && <tr><td colSpan={3} className="py-12 text-center text-sm text-slate-400">Belum ada rekomendasi.</td></tr>}</tbody></table></div></div>;
}
