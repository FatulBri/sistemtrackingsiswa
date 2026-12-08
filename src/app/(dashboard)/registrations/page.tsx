"use client";

import { FormEvent, useEffect, useState } from "react";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/toast-provider";

type Registration = {
  id: string;
  source: string;
  studentId: string;
  academicYearId: string;
  student: { fullName: string };
  academicYear: { name: string };
  program: "PAKET_A" | "PAKET_B" | "PAKET_C" | null;
  referrer?: { name: string };
  status: string;
  registrationDate: string;
};
type AcademicYear = { id: string; name: string; isActive: boolean };
type Referrer = { id: string; name: string; active: boolean };
type StudentOption = { id: string; fullName: string };

const programs = [
  { value: "PAKET_A", label: "Paket A", level: "Setara SD/MI" },
  { value: "PAKET_B", label: "Paket B", level: "Setara SMP/MTs" },
  { value: "PAKET_C", label: "Paket C", level: "Setara SMA/SMK/MA" },
] as const;

const statuses = [
  ["", "Semua status"],
  ["DRAFT", "Draft"],
  ["MENUNGGU_VERIFIKASI", "Menunggu verifikasi"],
  ["TERVERIFIKASI", "Terverifikasi"],
  ["DITERIMA", "Diterima"],
  ["DITOLAK", "Ditolak"],
  ["MENGUNDURKAN_DIRI", "Mengundurkan diri"],
];

const statusStyles: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  MENUNGGU_VERIFIKASI: "bg-amber-50 text-amber-800",
  TERVERIFIKASI: "bg-yellow-50 text-yellow-800",
  DITERIMA: "bg-emerald-50 text-emerald-800",
  DITOLAK: "bg-red-50 text-red-800",
  MENGUNDURKAN_DIRI: "bg-slate-100 text-slate-600",
};

function getStatusLabel(status: string) {
  return statuses.find(([value]) => value === status)?.[1] ?? status.replaceAll("_", " ");
}

export default function RegistrationsPage() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [items, setItems] = useState<Registration[]>([]);
  const [open, setOpen] = useState(() => searchParams.get("new") === "true");
  const [editing, setEditing] = useState<Registration | null>(null);
  const [canManage, setCanManage] = useState(false);
  const [canDelete, setCanDelete] = useState(false);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [referrers, setReferrers] = useState<Referrer[]>([]);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [selectedYear, setSelectedYear] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [selectedProgram, setSelectedProgram] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const { showToast } = useToast();

  useEffect(() => {
    let cancelled = false;
    async function fetchOptions() {
      const [studentsResponse, referrersResponse, yearsResponse] = await Promise.all([
        fetch("/api/students"),
        fetch("/api/referrers"),
        fetch("/api/academic-years"),
      ]);
      if (cancelled) return;
      if (studentsResponse.ok) setStudents(await studentsResponse.json());
      if (referrersResponse.ok) setReferrers(await referrersResponse.json());
      if (yearsResponse.ok) setYears(await yearsResponse.json());
    }
    void fetchOptions();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchRegistrations() {
      setLoading(true);
      const params = new URLSearchParams();
      if (selectedYear) params.set("academicYearId", selectedYear);
      if (selectedStatus) params.set("status", selectedStatus);
      try {
        const response = await fetch(`/api/registrations?${params}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Data pendaftaran gagal dimuat.");
        if (!cancelled) {
          setItems(result);
          setCanManage(response.headers.get("X-Can-Manage") === "true");
          setCanDelete(response.headers.get("X-Can-Delete") === "true");
        }
      } catch (error) {
        if (!cancelled) {
          setItems([]);
          showToast(error instanceof Error ? error.message : "Data pendaftaran gagal dimuat.", "error");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchRegistrations();
    return () => { cancelled = true; };
  }, [selectedYear, selectedStatus, refreshKey, showToast]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const referrerName = String(form.get("referrerName") ?? "").trim();
    const existingReferrer = referrers.find(
      (referrer) => referrer.name.toLocaleLowerCase() === referrerName.toLocaleLowerCase(),
    );
    try {
      const response = await fetch("/api/registrations", {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          id: editing?.id,
          studentId: form.get("studentId"),
          academicYearId: form.get("academicYearId"),
          program: form.get("program"),
          referrerId: existingReferrer?.id || undefined,
          referrerName: referrerName && !existingReferrer ? referrerName : undefined,
          source: referrerName ? "DIREKOMENDASIKAN" : form.get("source"),
          status: form.get("status"),
          registrationDate: form.get("registrationDate"),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        const detail = typeof result.detail === "string" ? `: ${result.detail}` : "";
        throw new Error(`${result.error || "Gagal membuat pendaftaran"}${detail}`);
      }
      closeRegistrationForm();
      setRefreshKey((key) => key + 1);
      showToast(editing ? "Perubahan disimpan." : "Pendaftaran berhasil ditambahkan.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Gagal membuat pendaftaran.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: Registration) {
    if (!window.confirm(`Hapus pendaftaran ${item.student.fullName} untuk ${item.academicYear.name}?`)) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/registrations?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Pendaftaran gagal dihapus.");
      setRefreshKey((key) => key + 1);
      showToast("Pendaftaran dihapus.", "success");
    } catch {
      showToast("Pendaftaran gagal dihapus. Muat ulang dan coba lagi.", "error");
    } finally {
      setSaving(false);
    }
  }

  function actions(item: Registration) {
    return <div className="flex gap-3 text-sm font-semibold">
      <button disabled={saving} className="text-emerald-700" onClick={() => { setEditing(item); setOpen(true); }}>Ubah</button>
      {canDelete && <button disabled={saving} className="text-red-700" onClick={() => remove(item)}>Hapus</button>}
    </div>;
  }

  const visibleItems = selectedProgram
    ? selectedProgram === "UNASSIGNED"
      ? items.filter((item) => !item.program)
      : items.filter((item) => item.program === selectedProgram)
    : items;

  function closeRegistrationForm() {
    setEditing(null);
    setOpen(false);
    if (searchParams.get("new") === "true") router.replace(pathname, { scroll: false });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="page-title">Pendaftaran</h1><p className="mt-1 text-sm text-slate-500">Pantau peserta, status, dan sumber rekomendasi</p></div>
        {canManage && <button onClick={() => setOpen(true)} className="action-primary"><Plus size={16} /> Pendaftaran Baru</button>}
      </div>
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-700"><SlidersHorizontal size={16} className="text-slate-400" /> Filter pendaftaran</div>
          <div className="flex flex-wrap gap-2">
            <label className="relative">
              <span className="sr-only">Filter tahun ajaran</span>
              <select value={selectedYear} onChange={(event) => { setLoading(true); setSelectedYear(event.target.value); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                <option value="">Semua tahun ajaran</option>
                {years.map((year) => <option key={year.id} value={year.id}>{year.name}{year.isActive ? " (Aktif)" : ""}</option>)}
              </select>
            </label>
            <label>
              <span className="sr-only">Filter status</span>
              <select value={selectedStatus} onChange={(event) => { setLoading(true); setSelectedStatus(event.target.value); }} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
                {statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-b border-slate-100 p-4 sm:grid-cols-4">
          <button type="button" onClick={() => setSelectedProgram("")} aria-pressed={!selectedProgram} className={`rounded-xl border px-3 py-2.5 text-left transition ${!selectedProgram ? "border-emerald-300 bg-emerald-50 ring-2 ring-emerald-500/10" : "border-slate-200 hover:border-emerald-200 hover:bg-emerald-50/50"}`}>
            <span className="block text-xs font-semibold text-slate-500">Semua program</span>
            <span className="mt-1 block text-lg font-extrabold text-slate-900">{items.length}</span>
          </button>
          {programs.map((program) => {
            const count = items.filter((item) => item.program === program.value).length;
            const active = selectedProgram === program.value;
            return (
              <button key={program.value} type="button" onClick={() => setSelectedProgram(program.value)} aria-pressed={active} className={`rounded-xl border px-3 py-2.5 text-left transition ${active ? "border-emerald-300 bg-emerald-50 ring-2 ring-emerald-500/10" : "border-slate-200 hover:border-emerald-200 hover:bg-emerald-50/50"}`}>
                <span className="block text-xs font-semibold text-slate-500">{program.label} <span className="font-normal">· {program.level}</span></span>
                <span className="mt-1 block text-lg font-extrabold text-slate-900">{count}</span>
              </button>
            );
          })}
          <button type="button" onClick={() => setSelectedProgram("UNASSIGNED")} aria-pressed={selectedProgram === "UNASSIGNED"} className={`rounded-xl border px-3 py-2.5 text-left transition ${selectedProgram === "UNASSIGNED" ? "border-amber-300 bg-amber-50 ring-2 ring-amber-500/10" : "border-slate-200 hover:border-amber-200 hover:bg-amber-50/50"}`}>
            <span className="block text-xs font-semibold text-slate-500">Belum ditentukan</span>
            <span className="mt-1 block text-lg font-extrabold text-slate-900">{items.filter((item) => !item.program).length}</span>
          </button>
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3.5">Peserta</th><th className="px-5 py-3.5">Program</th><th className="px-5 py-3.5">Tahun Ajaran</th><th className="px-5 py-3.5">Perekomendasi</th><th className="px-5 py-3.5">Status</th><th className="px-5 py-3.5">Tanggal</th>{canManage && <th className="px-5 py-3.5">Aksi</th>}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading && <tr><td colSpan={canManage ? 7 : 6} className="px-5 py-8"><div className="space-y-4" role="status" aria-label="Memuat pendaftaran">{[0, 1, 2].map((row) => <div key={row} className="flex animate-pulse items-center gap-3"><span className="h-4 flex-1 rounded bg-slate-100" /><span className="h-4 w-24 rounded bg-slate-100" /><span className="h-4 w-20 rounded bg-slate-100" /></div>)}</div></td></tr>}
              {!loading && visibleItems.map((item) => <tr key={item.id} className="text-sm transition hover:bg-slate-50/70">
                <td className="px-5 py-4 font-semibold text-slate-800">{item.student.fullName}</td>
                <td className="px-5 py-4 text-slate-600">{programs.find((program) => program.value === item.program)?.label ?? "Belum ditentukan"}</td>
                <td className="px-5 py-4 text-slate-600">{item.academicYear.name}</td>
                <td className="px-5 py-4 text-slate-600">{item.referrer?.name || "Mandiri"}</td>
                <td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyles[item.status] ?? "bg-slate-100 text-slate-700"}`}>{getStatusLabel(item.status)}</span></td>
                <td className="px-5 py-4 text-slate-500">{new Date(item.registrationDate).toLocaleDateString("id-ID")}</td>
                {canManage && <td className="px-5 py-4">{actions(item)}</td>}
              </tr>)}
              {!loading && visibleItems.length === 0 && <tr><td colSpan={canManage ? 7 : 6} className="py-12 text-center">
                <Search size={26} className="mx-auto text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-700">Belum ada pendaftaran yang cocok</p>
                <p className="mt-1 text-xs text-slate-400">Ubah filter atau mulai dengan pendaftaran baru.</p>
                {canManage && <button onClick={() => setOpen(true)} className="mt-3 inline-flex items-center rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"><Plus size={14} className="mr-1.5" /> Buat pendaftaran</button>}
              </td></tr>}
            </tbody>
        </table>
      </div>
      <div className="space-y-3 p-3 md:hidden">
        {loading && <div className="space-y-3" role="status" aria-label="Memuat pendaftaran">{[0, 1, 2].map((row) => <div key={row} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />)}</div>}
        {!loading && visibleItems.map((item) => (
          <article key={item.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-slate-900">{item.student.fullName}</h3>
                <p className="mt-1 text-xs text-slate-500">{item.academicYear.name} · {new Date(item.registrationDate).toLocaleDateString("id-ID")}</p>
              </div>
              <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[item.status] ?? "bg-slate-100 text-slate-700"}`}>{getStatusLabel(item.status)}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-xs">
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-800">{programs.find((program) => program.value === item.program)?.label ?? "Program belum ditentukan"}</span>
              <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-600">{item.referrer?.name || "Mandiri"}</span>
            </div>
            {canManage && <div className="mt-3 border-t border-slate-100 pt-3">{actions(item)}</div>}
          </article>
        ))}
        {!loading && visibleItems.length === 0 && <div className="px-3 py-8 text-center">
          <Search size={26} className="mx-auto text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">Belum ada pendaftaran yang cocok</p>
          <p className="mt-1 text-xs text-slate-400">Ubah filter atau mulai dengan pendaftaran baru.</p>
          {canManage && <button onClick={() => setOpen(true)} className="mt-3 inline-flex items-center rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"><Plus size={14} className="mr-1.5" /> Buat pendaftaran</button>}
        </div>}
      </div>
      </div>

      {canManage && open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 sm:p-4"><form onSubmit={submit} className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-6"><h2 className="text-lg font-bold text-slate-900">{editing ? "Ubah Pendaftaran" : "Pendaftaran Baru"}</h2><p className="mt-1 text-sm text-slate-500">Pilih program kesetaraan yang akan diikuti peserta.</p><div className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium sm:col-span-2">Peserta didik<select defaultValue={editing?.studentId} name="studentId" required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"><option value="">Pilih peserta</option>{students.map((student) => <option key={student.id} value={student.id}>{student.fullName}</option>)}</select></label><label className="text-sm font-medium sm:col-span-2">Tahun ajaran<select defaultValue={editing?.academicYearId} name="academicYearId" required className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10"><option value="">Pilih tahun</option>{years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}</select></label><fieldset className="sm:col-span-2"><legend className="text-sm font-semibold text-slate-700">Program yang diambil <span className="text-red-500">*</span></legend><div className="mt-2 grid gap-2 sm:grid-cols-3">{programs.map((program) => <label key={program.value} className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3 transition hover:border-emerald-300 hover:bg-emerald-50/50 has-[:checked]:border-emerald-500 has-[:checked]:bg-emerald-50 has-[:checked]:ring-2 has-[:checked]:ring-emerald-500/10"><input type="radio" name="program" value={program.value} defaultChecked={editing?.program === program.value} required className="mt-0.5 h-4 w-4 accent-[#087c68]" /><span><span className="block text-sm font-bold text-slate-800">{program.label}</span><span className="mt-0.5 block text-[11px] text-slate-500">{program.level}</span></span></label>)}</div></fieldset><label className="text-sm font-medium sm:col-span-2">Nama perekomendasi<input defaultValue={editing?.referrer?.name} name="referrerName" list="referrer-suggestions" autoComplete="off" placeholder="Ketik atau pilih nama" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /><datalist id="referrer-suggestions">{referrers.filter((referrer) => referrer.active).map((referrer) => <option key={referrer.id} value={referrer.name} />)}</datalist><span className="mt-1 block text-xs font-normal text-slate-500">Nama baru otomatis disimpan.</span></label><label className="text-sm font-medium">Sumber<select defaultValue={editing?.source} name="source" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5"><option value="DIREKOMENDASIKAN">Direkomendasikan</option><option value="MANUAL">Mandiri</option><option value="MEDIA_SOSIAL">Media sosial</option><option value="BROSUR">Brosur</option><option value="LAINNYA">Lainnya</option></select></label><label className="text-sm font-medium">Status<select defaultValue={editing?.status} name="status" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5">{statuses.slice(1).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="text-sm font-medium sm:col-span-2">Tanggal pendaftaran<input type="date" name="registrationDate" defaultValue={editing?.registrationDate.slice(0, 10) ?? new Date().toISOString().slice(0, 10)} className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label></div><div className="mt-6 flex justify-end gap-3"><button type="button" onClick={closeRegistrationForm} disabled={saving} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 disabled:opacity-50">Batal</button><button disabled={saving} className="action-primary disabled:cursor-wait disabled:opacity-60">{saving ? "Menyimpan..." : "Simpan"}</button></div></form></div>}
    </div>
  );
}
