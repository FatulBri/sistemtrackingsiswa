"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ArrowRight, BarChart3, CalendarDays, CheckCheck, ClipboardList, GraduationCap, Plus, UserRound, UsersRound } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type DashboardData = {
  totals: { students: number; candidates: number; registrations: number; accepted: number; referrers: number };
  programTotals: { PAKET_A: number; PAKET_B: number; PAKET_C: number };
  unassignedProgramCount: number;
  academicYear: string | null;
  monthly: { month: string; total: number }[];
  ranking: { name: string; total: number }[];
};

const metrics = [
  { key: "students", label: "Total peserta didik", icon: GraduationCap, tone: "bg-[#fff3b5] text-[#735600]" },
  { key: "candidates", label: "Calon peserta", icon: UserRound, tone: "bg-[#fbefdc] text-[#835c1d]" },
  { key: "registrations", label: "Pendaftaran", icon: ClipboardList, tone: "bg-[#e6f3e6] text-[#2f7041]" },
  { key: "accepted", label: "Peserta diterima", icon: CheckCheck, tone: "bg-[#e2f1e7] text-[#31754f]" },
  { key: "referrers", label: "Perekomendasi aktif", icon: UsersRound, tone: "bg-[#f0eaf7] text-[#735288]" },
] as const;

const programs = [
  { key: "PAKET_A", label: "Paket A", level: "Setara SD/MI", color: "bg-[#3a8950]" },
  { key: "PAKET_B", label: "Paket B", level: "Setara SMP/MTs", color: "bg-[#d9b51a]" },
  { key: "PAKET_C", label: "Paket C", level: "Setara SMA/SMK/MA", color: "bg-[#83529a]" },
] as const;

export default function DashboardOverview({ canEdit }: { canEdit: boolean }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/dashboard", { signal: controller.signal });
        if (!response.ok) throw new Error();
        const result = await response.json();
        if (!controller.signal.aborted) setData(result);
      } catch {
        if (!controller.signal.aborted) setError("Ringkasan belum bisa dimuat. Silakan coba lagi.");
      }
    }
    void load();
    return () => controller.abort();
  }, [attempt]);

  const programTotal = data ? Object.values(data.programTotals).reduce((sum, count) => sum + count, 0) : 0;
  const period = data?.academicYear ? "Tahun ajaran " + data.academicYear : "Seluruh tahun ajaran";

  return (
    <div className="space-y-5">
      <header className="brand-banner flex flex-wrap items-center justify-between gap-5">
        <div>
          <h1 className="page-title">Ringkasan peserta didik</h1>
          <p className="mt-2 max-w-lg text-sm text-white/90">Pantau penerimaan peserta dan sebaran program kesetaraan.</p>
          <Link href="/guide" className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-sm text-sm font-semibold text-[#ffe367] hover:underline"><BookOpen size={16} />Panduan penggunaan</Link>
        </div>
        {canEdit && <div className="flex flex-wrap gap-2">
          <Link href="/students?new=true" className="banner-primary"><Plus size={17} />Tambah peserta</Link>
          <Link href="/registrations?new=true" className="banner-secondary"><ClipboardList size={16} />Pendaftaran baru</Link>
        </div>}
      </header>

      {error ? (
        <div role="alert" className="panel flex flex-wrap items-center justify-between gap-3 text-sm"><p>{error}</p>
          <button className="action-secondary" onClick={() => { setError(""); setAttempt(value => value + 1); }}>Coba lagi</button>
        </div>
      ) : !data ? (
        <div role="status" className="space-y-4">
          <span className="sr-only">Memuat ringkasan</span>
          <div className="metric-grid">{metrics.map(metric => <div key={metric.key} className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />)}</div>
          <div className="h-72 animate-pulse rounded-2xl bg-slate-200/60" />
        </div>
      ) : (
        <>
          <section aria-label="Statistik peserta" className="metric-grid">
            {metrics.map(({ key, label, icon: Icon, tone }) => (
              <div key={key} className={`metric ${key === "students" ? "metric-featured" : ""}`}>
                <div className="mb-4 flex items-center justify-between gap-2"><span className="text-[13px] leading-tight font-semibold">{label}</span><span className={`grid size-8 shrink-0 place-items-center rounded-lg ${tone}`}><Icon size={17} /></span></div>
                <p className="text-[30px] leading-tight font-semibold tracking-tight tabular-nums">{data.totals[key].toLocaleString("id-ID")}</p>
                
              </div>
            ))}
          </section>

          <div className="grid items-stretch gap-4 xl:grid-cols-[1.55fr_1fr]">
            <section className="panel min-w-0">
              <h2>Pendaftaran per bulan</h2>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600"><CalendarDays size={14} />{data.academicYear ? period : "Belum ada tahun ajaran aktif"}</p>
              <div className="mt-6 h-56">
                {data.monthly.some(item => item.total > 0) ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.monthly} margin={{ left: 0, right: 5, top: 10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#dde5df" />
                      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#475b52" }} />
                      <YAxis width={38} allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: "#475b52" }} />
                      <Tooltip cursor={{ fill: "#eef5ef" }} contentStyle={{ borderRadius: 10, borderColor: "#dce5df" }} />
                      <Bar dataKey="total" name="Pendaftar" fill="#3a8950" radius={[5, 5, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-3 rounded-xl bg-[#f5f8f5] px-5 text-center">
                    <BarChart3 className="text-[#587b64]" /><p className="text-sm text-slate-600">{data.academicYear ? "Belum ada pendaftaran pada tahun ajaran ini." : "Aktifkan tahun ajaran untuk melihat grafik bulanan."}</p>
                  </div>
                )}
              </div>
            </section>
            <section className="panel">
              <h2>Peserta per program</h2><p className="mt-1 text-xs text-slate-600">{period}</p>
              <div className="mt-6 space-y-5">
                {programs.map(program => {
                  const count = data.programTotals[program.key];
                  const percent = programTotal ? Math.round(count / programTotal * 100) : 0;
                  return (
                    <div key={program.key}>
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold">{program.label}<span className="ml-2 inline-block text-xs font-normal text-slate-600">{program.level}</span></p>
                        <p className="shrink-0 text-sm font-semibold tabular-nums">{count.toLocaleString("id-ID")} <span className="text-xs font-normal text-slate-600">({percent}%)</span></p>
                      </div>
                      <div className="mt-2.5 h-2 rounded-full bg-[#eff2ee]"><div className={`h-full rounded-full ${program.color}`} style={{ width: percent + "%" }} /></div>
                    </div>
                  );
                })}
              </div>
              {data.unassignedProgramCount > 0 && <p className="mt-5 rounded-lg bg-amber-50 p-3 text-xs text-amber-900">{data.unassignedProgramCount.toLocaleString("id-ID")} pendaftaran belum memiliki program.</p>}
            </section>
          </div>

          <section className="panel">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h2>Perekomendasi teratas</h2><p className="mt-1 text-xs text-slate-600">Sepuluh nama dengan rekomendasi terbanyak</p></div>
              <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#216249] hover:underline" href="/ranking">Lihat peringkat <ArrowRight size={15} /></Link>
            </div>
            {data.ranking.length ? <ol className="mt-4 divide-y divide-slate-100">{data.ranking.map((item, index) => (
              <li key={index} className="flex items-center gap-3 py-2.5 text-sm"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#edf3e8] font-semibold">{index + 1}</span><span className="flex-1 font-medium">{item.name}</span><span>{item.total.toLocaleString("id-ID")} siswa</span></li>
            ))}</ol> : <p className="mt-5 rounded-lg bg-[#f5f8f5] px-4 py-4 text-sm text-slate-600">Belum ada pendaftaran dengan perekomendasi.</p>}
          </section>
        </>
      )}
    </div>
  );
}
