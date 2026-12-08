"use client";

import { FormEvent, useEffect, useState } from "react";
import { X } from "lucide-react";

type Guardian = {
  id: string;
  name: string;
  nik?: string | null;
  birthYear?: number | null;
  education?: string | null;
  phone?: string | null;
  occupation?: string | null;
  income?: string | null;
  relation: string;
  address?: string | null;
};

type StudentProfile = {
  id: string;
  studentNumber?: string | null;
  diplomaNumber?: string | null;
  nisn?: string | null;
  nik?: string | null;
  noKK?: string | null;
  fullName: string;
  gender: "LAKI_LAKI" | "PEREMPUAN";
  birthPlace?: string | null;
  birthDate?: string | null;
  religion?: string | null;
  citizenship?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  rtRw?: string | null;
  village?: string | null;
  district?: string | null;
  city?: string | null;
  province?: string | null;
  postalCode?: string | null;
  previousSchool?: string | null;
  graduationYear?: number | null;
  familyStatus?: string | null;
  childOrder?: number | null;
  siblingsCount?: number | null;
  livingWith?: string | null;
  transportation?: string | null;
  distanceToSchool?: number | null;
  disability?: string | null;
  isKipRecipient: boolean;
  kipNumber?: string | null;
  guardians: Guardian[];
};

const guardianRoles = [
  { key: "father", relation: "AYAH", label: "Ayah" },
  { key: "mother", relation: "IBU", label: "Ibu" },
  { key: "guardian", relation: "WALI", label: "Wali (jika ada)" },
];

const inputClass = "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10";

export default function StudentFormDialog({
  studentId,
  onClose,
  onSaved,
}: {
  studentId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [loading, setLoading] = useState(!!studentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!studentId) return;
    let cancelled = false;
    async function fetchProfile() {
      try {
        const response = await fetch(`/api/students/${studentId}`);
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Data peserta tidak dapat dimuat.");
        if (!cancelled) setProfile(result);
      } catch (reason) {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Data peserta tidak dapat dimuat.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchProfile();
    return () => { cancelled = true; };
  }, [studentId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const value = (key: string) => String(form.get(key) ?? "").trim();
    const toNumber = (key: string) => value(key) ? Number(value(key)) : null;
    const guardianData = guardianRoles.flatMap((role) => {
      const name = value(`${role.key}Name`);
      if (!name) return [];
      return [{
        ...(value(`${role.key}Id`) ? { id: value(`${role.key}Id`) } : {}),
        name,
        relation: role.relation,
        nik: value(`${role.key}Nik`) || null,
        birthYear: toNumber(`${role.key}BirthYear`),
        education: value(`${role.key}Education`) || null,
        phone: value(`${role.key}Phone`) || null,
        occupation: value(`${role.key}Occupation`) || null,
        income: value(`${role.key}Income`) || null,
      }];
    });
    const body = {
      studentNumber: value("studentNumber") || null,
      diplomaNumber: value("diplomaNumber") || null,
      nisn: value("nisn") || null,
      nik: value("nik") || null,
      noKK: value("noKK") || null,
      fullName: value("fullName"),
      gender: value("gender"),
      birthPlace: value("birthPlace") || null,
      birthDate: value("birthDate") || null,
      religion: value("religion") || null,
      citizenship: value("citizenship") || "WNI",
      phone: value("phone") || null,
      email: value("email") || null,
      address: value("address") || null,
      rtRw: value("rtRw") || null,
      village: value("village") || null,
      district: value("district") || null,
      city: value("city") || null,
      province: value("province") || null,
      postalCode: value("postalCode") || null,
      previousSchool: value("previousSchool") || null,
      graduationYear: toNumber("graduationYear"),
      familyStatus: value("familyStatus") || null,
      childOrder: toNumber("childOrder"),
      siblingsCount: toNumber("siblingsCount"),
      livingWith: value("livingWith") || null,
      transportation: value("transportation") || null,
      distanceToSchool: toNumber("distanceToSchool"),
      disability: value("disability") || null,
      isKipRecipient: form.get("isKipRecipient") === "on",
      kipNumber: value("kipNumber") || null,
      guardians: guardianData,
    };
    const requestBody = studentId
      ? body
      : Object.fromEntries(
          Object.entries({
            ...body,
            guardians: guardianData.map((guardian) =>
              Object.fromEntries(Object.entries(guardian).filter(([, value]) => value !== null && value !== "")),
            ),
          }).filter(([, value]) => value !== null && value !== ""),
        );

    try {
      const response = await fetch(studentId ? `/api/students/${studentId}` : "/api/students", {
        method: studentId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(requestBody),
      });
      const result = await response.json();
      if (!response.ok) {
        const detail = typeof result.detail === "string" ? `: ${result.detail}` : "";
        throw new Error(`${result.error || "Data peserta gagal disimpan"}${detail}`);
      }
      onSaved();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Data peserta gagal disimpan.");
    } finally {
      setSaving(false);
    }
  }

  const guardianFor = (relation: string) => profile?.guardians.find((guardian) => guardian.relation === relation);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-2 sm:p-5">
      <section className="flex max-h-[96vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-7">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700">Data peserta didik · Dapodik 2026/2027</p>
            <h2 className="mt-1 text-lg font-bold text-slate-900">{studentId ? "Lengkapi Profil Peserta" : "Tambah Peserta Didik"}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup form" className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={19} /></button>
        </header>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">Memuat profil peserta...</div>
        ) : (
          <form key={profile?.id ?? "new-student"} onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-7">
              <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                <h3 className="font-bold text-slate-900">Identitas peserta didik</h3>
                <p className="mt-1 text-xs text-slate-500">Isi data sesuai dokumen kependudukan dan data sekolah.</p>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Nama lengkap" name="fullName" required value={profile?.fullName} />
                  <Field label="NIS internal" name="studentNumber" value={profile?.studentNumber} />
                  <Field label="Nomor Ijazah" name="diplomaNumber" value={profile?.diplomaNumber} />
                  <Field label="NISN" name="nisn" value={profile?.nisn} />
                  <Field label="NIK peserta" name="nik" value={profile?.nik} />
                  <Field label="Nomor KK" name="noKK" value={profile?.noKK} />
                  <SelectField label="Jenis kelamin" name="gender" value={profile?.gender ?? "LAKI_LAKI"} options={[["LAKI_LAKI", "Laki-laki"], ["PEREMPUAN", "Perempuan"]]} />
                  <Field label="Tempat lahir" name="birthPlace" value={profile?.birthPlace} />
                  <Field label="Tanggal lahir" name="birthDate" type="date" value={profile?.birthDate?.slice(0, 10)} />
                  <SelectField label="Agama" name="religion" value={profile?.religion} options={["Islam", "Kristen", "Katolik", "Hindu", "Buddha", "Konghucu", "Lainnya"].map((item) => [item, item])} allowEmpty />
                  <SelectField label="Kewarganegaraan" name="citizenship" value={profile?.citizenship ?? "WNI"} options={[["WNI", "WNI"], ["WNA", "WNA"]]} />
                  <Field label="Nomor HP peserta" name="phone" type="tel" value={profile?.phone} />
                  <Field label="Email peserta" name="email" type="email" value={profile?.email} />
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                <h3 className="font-bold text-slate-900">Alamat tempat tinggal</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Alamat lengkap" name="address" value={profile?.address} className="sm:col-span-2 lg:col-span-3" />
                  <Field label="RT/RW" name="rtRw" value={profile?.rtRw} />
                  <Field label="Desa/Kelurahan" name="village" value={profile?.village} />
                  <Field label="Kecamatan" name="district" value={profile?.district} />
                  <Field label="Kabupaten/Kota" name="city" value={profile?.city ?? "Kabupaten Tangerang"} />
                  <Field label="Provinsi" name="province" value={profile?.province ?? "Banten"} />
                  <Field label="Kode pos" name="postalCode" value={profile?.postalCode} />
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                <h3 className="font-bold text-slate-900">Data keluarga dan sekolah</h3>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <Field label="Asal sekolah" name="previousSchool" value={profile?.previousSchool} />
                  <Field label="Tahun lulus" name="graduationYear" type="number" value={profile?.graduationYear} />
                  <SelectField label="Status dalam keluarga" name="familyStatus" value={profile?.familyStatus} options={["Anak kandung", "Anak tiri", "Anak angkat", "Lainnya"].map((item) => [item, item])} allowEmpty />
                  <Field label="Anak ke-" name="childOrder" type="number" value={profile?.childOrder} />
                  <Field label="Jumlah saudara kandung" name="siblingsCount" type="number" value={profile?.siblingsCount} />
                  <SelectField label="Tinggal bersama" name="livingWith" value={profile?.livingWith} options={["Orang tua", "Ayah", "Ibu", "Wali", "Sendiri", "Lainnya"].map((item) => [item, item])} allowEmpty />
                  <SelectField label="Transportasi ke sekolah" name="transportation" value={profile?.transportation} options={["Jalan kaki", "Sepeda", "Sepeda motor", "Mobil", "Angkutan umum", "Diantar", "Lainnya"].map((item) => [item, item])} allowEmpty />
                  <Field label="Jarak ke sekolah (km)" name="distanceToSchool" type="number" value={profile?.distanceToSchool} />
                  <SelectField label="Disabilitas" name="disability" value={profile?.disability} options={["Tidak ada", "Netra", "Rungu", "Wicara", "Daksa", "Grahita", "Lainnya"].map((item) => [item, item])} allowEmpty />
                  <div className="flex flex-col justify-end">
                    <label className="flex min-h-[42px] items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700">
                      <input type="checkbox" name="isKipRecipient" defaultChecked={profile?.isKipRecipient} className="h-4 w-4 rounded border-slate-300 text-emerald-700" />
                      Penerima KIP
                    </label>
                  </div>
                  <Field label="Nomor KIP" name="kipNumber" value={profile?.kipNumber} />
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4 sm:p-5">
                <h3 className="font-bold text-slate-900">Data orang tua / wali</h3>
                <p className="mt-1 text-xs text-slate-500">Kolom boleh dikosongkan jika data tidak tersedia.</p>
                <div className="mt-4 space-y-4">
                  {guardianRoles.map((role) => {
                    const guardian = guardianFor(role.relation);
                    return (
                      <div key={role.key} className="rounded-xl bg-slate-50 p-3 sm:p-4">
                        <h4 className="mb-3 text-sm font-bold text-slate-700">{role.label}</h4>
                        <input type="hidden" name={`${role.key}Id`} value={guardian?.id ?? ""} />
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          <Field label={`Nama ${role.label.toLocaleLowerCase()}`} name={`${role.key}Name`} value={guardian?.name} />
                          <Field label="NIK" name={`${role.key}Nik`} value={guardian?.nik} />
                          <Field label="Tahun lahir" name={`${role.key}BirthYear`} type="number" value={guardian?.birthYear} />
                          <SelectField label="Pendidikan terakhir" name={`${role.key}Education`} value={guardian?.education} options={["Tidak sekolah", "SD", "SMP", "SMA/SMK", "D1", "D2", "D3", "D4/S1", "S2", "S3"].map((item) => [item, item])} allowEmpty />
                          <Field label="Pekerjaan" name={`${role.key}Occupation`} value={guardian?.occupation} />
                          <SelectField label="Penghasilan per bulan" name={`${role.key}Income`} value={guardian?.income} options={["Tidak berpenghasilan", "< Rp500.000", "Rp500.000–Rp999.999", "Rp1.000.000–Rp1.999.999", "Rp2.000.000–Rp4.999.999", "≥ Rp5.000.000"].map((item) => [item, item])} allowEmpty />
                          <Field label="Nomor HP" name={`${role.key}Phone`} type="tel" value={guardian?.phone} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            </div>

            <footer className="flex justify-between gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:px-7">
              <p className="hidden self-center text-[11px] text-slate-400 sm:block">Pastikan ejaan dan nomor identitas sesuai dokumen.</p>
              <div className="ml-auto flex gap-2">
                <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Batal</button>
                <button disabled={saving} className="rounded-xl bg-gradient-to-r from-[#087c68] to-[#10935d] px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{saving ? "Menyimpan..." : "Simpan Data"}</button>
              </div>
            </footer>
          </form>
        )}
      </section>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  value,
  required = false,
  className = "",
}: {
  label: string;
  name: string;
  type?: string;
  value?: string | number | null;
  required?: boolean;
  className?: string;
}) {
  return (
    <label className={`block text-xs font-semibold text-slate-600 ${className}`}>
      {label}
      <input name={name} type={type} required={required} defaultValue={value ?? ""} className={inputClass} />
    </label>
  );
}

function SelectField({
  label,
  name,
  value,
  options,
  allowEmpty = false,
}: {
  label: string;
  name: string;
  value?: string | null;
  options: [string, string][];
  allowEmpty?: boolean;
}) {
  return (
    <label className="block text-xs font-semibold text-slate-600">
      {label}
      <select name={name} defaultValue={value ?? ""} className={inputClass}>
        {allowEmpty && <option value="">Pilih jika diketahui</option>}
        {options.map(([optionValue, optionLabel]) => <option key={optionValue} value={optionValue}>{optionLabel}</option>)}
      </select>
    </label>
  );
}
