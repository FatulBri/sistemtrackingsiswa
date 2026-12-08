"use client";

import { ChangeEvent, useEffect, useState } from "react";
import { Download, FileSpreadsheet, Pencil, Plus, Search, Trash2, Upload, UserRound, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useToast } from "@/components/toast-provider";
import StudentFormDialog from "./student-form-dialog";

type Student = { id: string; fullName: string; phone?: string; gender: string; previousSchool?: string; diplomaNumber?: string | null; nisn?: string | null };
type AcademicYear = { id: string; name: string };
type ImportStudent = {
  fullName: string;
  gender: "LAKI_LAKI" | "PEREMPUAN";
  studentNumber?: string;
  diplomaNumber?: string;
  nisn?: string;
  nik?: string;
  noKK?: string;
  phone?: string;
  email?: string;
  birthPlace?: string;
  birthDate?: string;
  religion?: string;
  citizenship?: string;
  address?: string;
  rtRw?: string;
  village?: string;
  district?: string;
  city?: string;
  province?: string;
  postalCode?: string;
  previousSchool?: string;
  graduationYear?: number;
  familyStatus?: string;
  childOrder?: number;
  siblingsCount?: number;
  livingWith?: string;
  transportation?: string;
  distanceToSchool?: number;
  disability?: string;
  isKipRecipient?: boolean;
  kipNumber?: string;
  guardians?: { name: string; relation: "AYAH" | "IBU" | "WALI"; nik?: string; birthYear?: number; education?: string; phone?: string; occupation?: string; income?: string }[];
};
type Duplicate = { index: number; name: string; reason: string };
type ImportPreview = { rows: ImportStudent[]; invalid: string[]; duplicates: Duplicate[] };

const normalizeHeader = (value: string) =>
  value.trim().toLocaleLowerCase("id-ID").replace(/[\s_()-]+/g, "");

const headerAliases: Record<string, string[]> = {
  fullName: ["namalengkap", "nama", "fullname", "name"],
  gender: ["jeniskelamin", "jk", "gender", "sex"],
  studentNumber: ["nis", "nisinternal", "nomorinduk", "nomorsiswa", "studentnumber"],
  diplomaNumber: ["nomor ijazah", "no ijazah", "nomorijazah", "noijazah"],
  nisn: ["nisn"],
  nik: ["nik", "nomorindukkependudukan"],
  noKK: ["nokk", "nomorkk", "kartukeluarga"],
  phone: ["nohp", "nomorhp", "telepon", "phone", "handphone"],
  email: ["email", "surel"],
  birthPlace: ["tempatlahir", "birthplace"],
  birthDate: ["tanggallahir", "tgllahir", "birthdate"],
  religion: ["agama", "religion"],
  citizenship: ["kewarganegaraan", "citizenship"],
  address: ["alamat", "address"],
  rtRw: ["rtrw"],
  village: ["desakelurahan", "kelurahan", "desa"],
  district: ["kecamatan", "district"],
  city: ["kabupatenkota", "kotakabupaten", "city"],
  province: ["provinsi", "province"],
  postalCode: ["kodepos", "postalcode"],
  previousSchool: ["asalsekolah", "sekolahasal", "previousschool"],
  graduationYear: ["tahunlulus", "graduationyear"],
  familyStatus: ["statusdalamkeluarga", "statuskeluarga", "familystatus"],
  childOrder: ["anakke", "childorder"],
  siblingsCount: ["jumlahsaudara", "saudarakandung", "siblingscount"],
  livingWith: ["tinggalbersama", "livingwith"],
  transportation: ["transportasikesekolah", "transportasi", "transportation"],
  distanceToSchool: ["jarakkesekolahkm", "jarakkesekolah", "distancetoschool"],
  disability: ["disabilitas", "disability"],
  isKipRecipient: ["penerimakip", "iskiprecipient"],
  kipNumber: ["nomorkip", "kipnumber"],
  fatherName: ["namaayah"],
  fatherNik: ["nikayah"],
  fatherBirthYear: ["tahunlahirayah"],
  fatherEducation: ["pendidikanayah"],
  fatherOccupation: ["pekerjaanayah"],
  fatherIncome: ["penghasilanayah"],
  fatherPhone: ["nohpayah", "nomorhpayah"],
  motherName: ["namaibu"],
  motherNik: ["nikibu"],
  motherBirthYear: ["tahunlahiribu"],
  motherEducation: ["pendidikanibu"],
  motherOccupation: ["pekerjaanibu"],
  motherIncome: ["penghasilanibu"],
  motherPhone: ["nohpibu", "nomorhpibu"],
  guardianName: ["namawali"],
  guardianNik: ["nikwali"],
  guardianBirthYear: ["tahunlahirwali"],
  guardianEducation: ["pendidikanwali"],
  guardianOccupation: ["pekerjaanwali"],
  guardianIncome: ["penghasilanwali"],
  guardianPhone: ["nohpwali", "nomorhpwali"],
};

function getCellValue(value: unknown): string | number | Date {
  if (value instanceof Date || typeof value === "number" || typeof value === "string") return value;
  if (value && typeof value === "object" && "text" in value) {
    return String((value as { text: unknown }).text ?? "");
  }
  return "";
}

function parseBirthDate(value: string | number | Date): string | undefined {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === "number" && value > 0) {
    return new Date(Math.round((value - 25569) * 86400 * 1000)).toISOString().slice(0, 10);
  }
  if (typeof value === "string" && value.trim()) {
    const text = value.trim();
    const localDate = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (localDate) {
      const [, dayText, monthText, yearText] = localDate;
      const day = Number(dayText);
      const month = Number(monthText);
      const year = Number(yearText);
      const date = new Date(Date.UTC(year, month - 1, day));
      if (date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day) {
        return `${yearText}-${monthText.padStart(2, "0")}-${dayText.padStart(2, "0")}`;
      }
      return undefined;
    }
    const date = new Date(text);
    if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  }
  return undefined;
}

export default function StudentsPage() {
  const { showToast } = useToast();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [gender, setGender] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [open, setOpen] = useState(() => searchParams.get("new") === "true");
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [canManageStudents, setCanManageStudents] = useState(false);
  const [canDeleteStudents, setCanDeleteStudents] = useState(false);
  const [deletingStudentId, setDeletingStudentId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function fetchYears() {
      try {
        const response = await fetch("/api/academic-years");
        if (response.ok) {
          const result = await response.json();
          if (!cancelled) setYears(result);
        }
      } catch {
        if (!cancelled) setYears([]);
      }
    }
    void fetchYears();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchStudents() {
      setLoadingStudents(true);
      const params = new URLSearchParams();
      if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
      if (selectedYear) params.set("academicYearId", selectedYear);
      if (gender) params.set("gender", gender);
      try {
        const response = await fetch(`/api/students?${params.toString()}`);
        if (!response.ok) throw new Error("Data peserta gagal dimuat.");
        if (response.ok) {
          const result = await response.json();
          if (!cancelled) {
            setStudents(result);
            setCanManageStudents(response.headers.get("X-Can-Manage-Students") === "true");
            setCanDeleteStudents(response.headers.get("X-Can-Delete-Students") === "true");
          }
        }
      } catch (error) {
        if (!cancelled) {
          setStudents([]);
          showToast(error instanceof Error ? error.message : "Data peserta gagal dimuat.", "error");
        }
      } finally {
        if (!cancelled) setLoadingStudents(false);
      }
    }
    void fetchStudents();
    return () => { cancelled = true; };
  }, [appliedSearch, selectedYear, gender, refreshKey, showToast]);

  async function deleteStudent(student: Student) {
    const confirmed = window.confirm(
      `Hapus peserta didik "${student.fullName}" dari daftar?\n\nData akan diarsipkan dan tidak dihapus permanen.`,
    );
    if (!confirmed) return;
    setDeletingStudentId(student.id);
    try {
      const response = await fetch(`/api/students/${student.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Peserta didik gagal dihapus.");
      setRefreshKey((key) => key + 1);
      showToast("Peserta didik berhasil diarsipkan.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Peserta didik gagal dihapus.", "error");
    } finally {
      setDeletingStudentId(null);
    }
  }

  function closeStudentForm() {
    setOpen(false);
    setEditingStudentId(null);
    if (searchParams.get("new") === "true") router.replace(pathname, { scroll: false });
  }

  async function exportExcel() {
    try {
      const params = new URLSearchParams();
      if (appliedSearch.trim()) params.set("search", appliedSearch.trim());
      if (selectedYear) params.set("academicYearId", selectedYear);
      if (gender) params.set("gender", gender);
      const response = await fetch(`/api/students/dapodik-export?${params.toString()}`, { credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Ekspor gagal.");
      const [{ default: ExcelJS }] = await Promise.all([import("exceljs")]);
      const workbook = new ExcelJS.Workbook();
      workbook.creator = "PKBM BINTANG Benteng Ilmu Nusantara Tangerang";
      workbook.subject = "Workbook persiapan input data Dapodik";
      const studentsSheet = workbook.addWorksheet("Data Peserta Didik");
      studentsSheet.addRow(["PKBM BINTANG Benteng Ilmu Nusantara Tangerang"]);
      studentsSheet.addRow(["Workbook persiapan input manual — bukan format impor resmi Dapodik. Verifikasi data dengan dokumen sumber."]);
      const studentColumns = [
        ["NIS Internal", "studentNumber", 16], ["Nomor Ijazah", "diplomaNumber", 24], ["NISN", "nisn", 16], ["NIK", "nik", 20], ["Nomor KK", "noKK", 20],
        ["Nama Lengkap", "fullName", 30], ["Jenis Kelamin", "gender", 16], ["Tempat Lahir", "birthPlace", 20],
        ["Tanggal Lahir", "birthDate", 18], ["Agama", "religion", 16], ["Kewarganegaraan", "citizenship", 18],
        ["Nomor HP", "phone", 18], ["Email", "email", 28], ["Alamat", "address", 32], ["RT/RW", "rtRw", 14],
        ["Desa/Kelurahan", "village", 22], ["Kecamatan", "district", 22], ["Kabupaten/Kota", "city", 24],
        ["Provinsi", "province", 18], ["Kode Pos", "postalCode", 12], ["Asal Sekolah", "previousSchool", 28],
        ["Tahun Lulus", "graduationYear", 14], ["Status Keluarga", "familyStatus", 20], ["Anak Ke", "childOrder", 12],
        ["Jumlah Saudara", "siblingsCount", 16], ["Tinggal Bersama", "livingWith", 18], ["Transportasi", "transportation", 20],
        ["Jarak ke Sekolah (km)", "distanceToSchool", 20], ["Disabilitas", "disability", 18], ["Penerima KIP", "isKipRecipient", 16],
        ["Nomor KIP", "kipNumber", 18],
      ] as const;
      studentsSheet.addRow(studentColumns.map(([header]) => header));
      studentsSheet.getRow(1).font = { bold: true, size: 15, color: { argb: "FF163B70" } };
      studentsSheet.getRow(2).font = { italic: true, color: { argb: "FF64748B" } };
      studentsSheet.getRow(2).alignment = { wrapText: true };
      studentsSheet.getRow(2).height = 30;
      studentsSheet.getRow(3).font = { bold: true, color: { argb: "FFFFFFFF" } };
      studentsSheet.getRow(3).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF163B70" } };
      studentsSheet.columns = studentColumns.map(([, key, width]) => ({ key, width }));
      for (const student of result) {
        studentsSheet.addRow({
          ...student,
          gender: student.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan",
          birthDate: student.birthDate ? String(student.birthDate).slice(0, 10) : "",
          isKipRecipient: student.isKipRecipient ? "Ya" : "Tidak",
        });
      }
      studentsSheet.views = [{ state: "frozen", ySplit: 3 }];
      studentsSheet.autoFilter = { from: "A3", to: `${studentsSheet.getColumn(studentColumns.length).letter}3` };

      const guardiansSheet = workbook.addWorksheet("Data Orang Tua-Wali");
      guardiansSheet.addRow(["PKBM BINTANG Benteng Ilmu Nusantara Tangerang"]);
      guardiansSheet.addRow(["Data orang tua/wali untuk persiapan input manual."]);
      const guardianColumns = [
        ["Nomor Ijazah", "diplomaNumber", 24], ["NISN", "nisn", 16], ["Nama Peserta Didik", "fullName", 30],
        ["Nama Ayah", "fatherName", 28], ["NIK Ayah", "fatherNik", 20], ["Tahun Lahir Ayah", "fatherBirthYear", 18],
        ["Pendidikan Ayah", "fatherEducation", 18], ["Pekerjaan Ayah", "fatherOccupation", 22], ["Penghasilan Ayah", "fatherIncome", 22], ["HP Ayah", "fatherPhone", 18],
        ["Nama Ibu", "motherName", 28], ["NIK Ibu", "motherNik", 20], ["Tahun Lahir Ibu", "motherBirthYear", 18],
        ["Pendidikan Ibu", "motherEducation", 18], ["Pekerjaan Ibu", "motherOccupation", 22], ["Penghasilan Ibu", "motherIncome", 22], ["HP Ibu", "motherPhone", 18],
        ["Nama Wali", "guardianName", 28], ["NIK Wali", "guardianNik", 20], ["Tahun Lahir Wali", "guardianBirthYear", 18],
        ["Pendidikan Wali", "guardianEducation", 18], ["Pekerjaan Wali", "guardianOccupation", 22], ["Penghasilan Wali", "guardianIncome", 22], ["HP Wali", "guardianPhone", 18],
      ] as const;
      guardiansSheet.addRow(guardianColumns.map(([header]) => header));
      guardiansSheet.getRow(1).font = { bold: true, size: 15, color: { argb: "FF163B70" } };
      guardiansSheet.getRow(2).font = { italic: true, color: { argb: "FF64748B" } };
      guardiansSheet.getRow(3).font = { bold: true, color: { argb: "FFFFFFFF" } };
      guardiansSheet.getRow(3).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF163B70" } };
      guardiansSheet.columns = guardianColumns.map(([, key, width]) => ({ key, width }));
      for (const student of result) {
        const getGuardian = (relation: string) => student.guardians?.find((guardian: { relation: string }) => guardian.relation === relation) ?? {};
        const father = getGuardian("AYAH");
        const mother = getGuardian("IBU");
        const guardian = getGuardian("WALI");
        guardiansSheet.addRow({
          diplomaNumber: student.diplomaNumber, nisn: student.nisn, fullName: student.fullName,
          fatherName: father.name, fatherNik: father.nik, fatherBirthYear: father.birthYear, fatherEducation: father.education,
          fatherOccupation: father.occupation, fatherIncome: father.income, fatherPhone: father.phone,
          motherName: mother.name, motherNik: mother.nik, motherBirthYear: mother.birthYear, motherEducation: mother.education,
          motherOccupation: mother.occupation, motherIncome: mother.income, motherPhone: mother.phone,
          guardianName: guardian.name, guardianNik: guardian.nik, guardianBirthYear: guardian.birthYear, guardianEducation: guardian.education,
          guardianOccupation: guardian.occupation, guardianIncome: guardian.income, guardianPhone: guardian.phone,
        });
      }
      guardiansSheet.views = [{ state: "frozen", ySplit: 3 }];
      guardiansSheet.autoFilter = { from: "A3", to: `${guardiansSheet.getColumn(guardianColumns.length).letter}3` };

      const buffer = await workbook.xlsx.writeBuffer();
      const url = URL.createObjectURL(new Blob([buffer]));
      const link = document.createElement("a");
      link.href = url;
      link.download = "pkbm-bintang-persiapan-dapodik.xlsx";
      link.click();
      URL.revokeObjectURL(url);
      showToast("Ekspor data berhasil diunduh.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Ekspor data gagal.", "error");
    }
  }

  async function downloadTemplate() {
    const [{ default: ExcelJS }] = await Promise.all([import("exceljs")]);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Template Peserta");
    sheet.columns = [
      { header: "Nama Lengkap", key: "fullName", width: 28 },
      { header: "Jenis Kelamin", key: "gender", width: 16 },
      { header: "NIS Internal", key: "studentNumber", width: 16 },
      { header: "Nomor Ijazah", key: "diplomaNumber", width: 24 },
      { header: "NISN", key: "nisn", width: 16 },
      { header: "NIK", key: "nik", width: 20 },
      { header: "Nomor KK", key: "noKK", width: 20 },
      { header: "Nomor HP", key: "phone", width: 18 },
      { header: "Email", key: "email", width: 28 },
      { header: "Tempat Lahir", key: "birthPlace", width: 20 },
      { header: "Tanggal Lahir", key: "birthDate", width: 18 },
      { header: "Agama", key: "religion", width: 16 },
      { header: "Kewarganegaraan", key: "citizenship", width: 18 },
      { header: "Alamat", key: "address", width: 32 },
      { header: "RT/RW", key: "rtRw", width: 14 },
      { header: "Desa/Kelurahan", key: "village", width: 22 },
      { header: "Kecamatan", key: "district", width: 22 },
      { header: "Kabupaten/Kota", key: "city", width: 24 },
      { header: "Provinsi", key: "province", width: 18 },
      { header: "Kode Pos", key: "postalCode", width: 12 },
      { header: "Asal Sekolah", key: "previousSchool", width: 28 },
      { header: "Tahun Lulus", key: "graduationYear", width: 16 },
      { header: "Status Keluarga", key: "familyStatus", width: 20 },
      { header: "Anak Ke", key: "childOrder", width: 12 },
      { header: "Jumlah Saudara", key: "siblingsCount", width: 16 },
      { header: "Tinggal Bersama", key: "livingWith", width: 18 },
      { header: "Transportasi ke Sekolah", key: "transportation", width: 24 },
      { header: "Jarak ke Sekolah (km)", key: "distanceToSchool", width: 20 },
      { header: "Disabilitas", key: "disability", width: 18 },
      { header: "Penerima KIP", key: "isKipRecipient", width: 16 },
      { header: "Nomor KIP", key: "kipNumber", width: 18 },
      { header: "Nama Ayah", key: "fatherName", width: 28 },
      { header: "NIK Ayah", key: "fatherNik", width: 20 },
      { header: "Tahun Lahir Ayah", key: "fatherBirthYear", width: 18 },
      { header: "Pendidikan Ayah", key: "fatherEducation", width: 18 },
      { header: "Pekerjaan Ayah", key: "fatherOccupation", width: 22 },
      { header: "Penghasilan Ayah", key: "fatherIncome", width: 22 },
      { header: "No HP Ayah", key: "fatherPhone", width: 18 },
      { header: "Nama Ibu", key: "motherName", width: 28 },
      { header: "NIK Ibu", key: "motherNik", width: 20 },
      { header: "Tahun Lahir Ibu", key: "motherBirthYear", width: 18 },
      { header: "Pendidikan Ibu", key: "motherEducation", width: 18 },
      { header: "Pekerjaan Ibu", key: "motherOccupation", width: 22 },
      { header: "Penghasilan Ibu", key: "motherIncome", width: 22 },
      { header: "No HP Ibu", key: "motherPhone", width: 18 },
      { header: "Nama Wali", key: "guardianName", width: 28 },
      { header: "NIK Wali", key: "guardianNik", width: 20 },
      { header: "Tahun Lahir Wali", key: "guardianBirthYear", width: 18 },
      { header: "Pendidikan Wali", key: "guardianEducation", width: 18 },
      { header: "Pekerjaan Wali", key: "guardianOccupation", width: 22 },
      { header: "Penghasilan Wali", key: "guardianIncome", width: 22 },
      { header: "No HP Wali", key: "guardianPhone", width: 18 },
    ];
    sheet.getColumn("diplomaNumber").numFmt = "@";
    const header = sheet.getRow(1);
    header.font = { bold: true, color: { argb: "FFFFFFFF" } };
    header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF163B70" } };
    const buffer = await workbook.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer]));
    const link = document.createElement("a");
    link.href = url;
    link.download = "template-impor-peserta.xlsx";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function previewExcel(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.name.toLocaleLowerCase().endsWith(".xlsx") || file.size > 5 * 1024 * 1024) {
      showToast("Pilih file .xlsx dengan ukuran maksimal 5 MB.", "error");
      event.target.value = "";
      return;
    }
    setFileName(file.name);
    setPreview(null);
    try {
      const [{ default: ExcelJS }] = await Promise.all([import("exceljs")]);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(await file.arrayBuffer());
      const worksheet = workbook.worksheets[0];
      if (!worksheet || worksheet.rowCount < 2) throw new Error("File harus berisi header dan setidaknya satu baris data.");

      const headers = worksheet.getRow(1).values as unknown[];
      const columns = new Map<string, number>();
      headers.forEach((header, index) => {
        if (header != null && String(header).trim()) {
          const normalized = normalizeHeader(String(header));
          const field = Object.entries(headerAliases).find(([, aliases]) => aliases.includes(normalized))?.[0];
          if (field) columns.set(field, index);
        }
      });
      if (!columns.has("fullName") || !columns.has("gender")) {
        throw new Error("Kolom wajib tidak ditemukan. Pastikan ada header Nama Lengkap dan Jenis Kelamin.");
      }

      const rows: ImportStudent[] = [];
      const invalid: string[] = [];
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const get = (field: string) =>
          columns.has(field) ? getCellValue(row.getCell(columns.get(field)!).value).toString().trim() : "";
        const fullName = get("fullName");
        if (!fullName) return;
        const genderValue = normalizeHeader(get("gender"));
        const normalizedGender =
          ["l", "lk", "lakilaki", "pria", "male"].includes(genderValue)
            ? "LAKI_LAKI"
            : ["p", "pr", "perempuan", "wanita", "female"].includes(genderValue)
              ? "PEREMPUAN"
              : null;
        if (!normalizedGender || fullName.length < 3) {
          invalid.push(`Baris ${rowNumber}: nama atau jenis kelamin tidak valid.`);
          return;
        }

        const getOptional = (field: string) => get(field) || undefined;
        const email = getOptional("email");
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          invalid.push(`Baris ${rowNumber}: format email tidak valid.`);
          return;
        }
        const graduationText = get("graduationYear");
        const graduationYear = graduationText ? Number(graduationText) : undefined;
        if (graduationText && !Number.isInteger(graduationYear)) {
          invalid.push(`Baris ${rowNumber}: tahun lulus harus berupa angka.`);
          return;
        }
        const getOptionalNumber = (field: string) => {
          const value = get(field);
          if (!value) return undefined;
          const number = Number(value);
          return Number.isFinite(number) ? number : undefined;
        };
        const numberFields = ["childOrder", "siblingsCount", "distanceToSchool", "fatherBirthYear", "motherBirthYear", "guardianBirthYear"];
        if (numberFields.some((field) => get(field) && getOptionalNumber(field) === undefined)) {
          invalid.push(`Baris ${rowNumber}: kolom jumlah, jarak, atau tahun lahir orang tua harus berupa angka.`);
          return;
        }
        const integerFields = ["childOrder", "siblingsCount", "fatherBirthYear", "motherBirthYear", "guardianBirthYear"];
        if (integerFields.some((field) => get(field) && !Number.isInteger(getOptionalNumber(field)))) {
          invalid.push(`Baris ${rowNumber}: jumlah anak/saudara dan tahun lahir harus berupa bilangan bulat.`);
          return;
        }
        const dateIndex = columns.get("birthDate");
        const birthDateValue = dateIndex !== undefined ? getCellValue(row.getCell(dateIndex).value) : "";
        const birthDate = parseBirthDate(birthDateValue);
        if (birthDateValue && !birthDate) {
          invalid.push(`Baris ${rowNumber}: format tanggal lahir tidak valid.`);
          return;
        }
        const guardians = [
          { prefix: "father", relation: "AYAH" as const },
          { prefix: "mother", relation: "IBU" as const },
          { prefix: "guardian", relation: "WALI" as const },
        ].flatMap(({ prefix, relation }) => {
          const name = get(`${prefix}Name`);
          if (!name) return [];
          return [{
            name,
            relation,
            nik: get(`${prefix}Nik`) || undefined,
            birthYear: getOptionalNumber(`${prefix}BirthYear`),
            education: get(`${prefix}Education`) || undefined,
            phone: get(`${prefix}Phone`) || undefined,
            occupation: get(`${prefix}Occupation`) || undefined,
            income: get(`${prefix}Income`) || undefined,
          }];
        });
        const kipValue = normalizeHeader(get("isKipRecipient"));
        if (kipValue && !["ya", "yes", "1", "true", "tidak", "no", "0", "false"].includes(kipValue)) {
          invalid.push(`Baris ${rowNumber}: Penerima KIP isi dengan Ya atau Tidak.`);
          return;
        }
        rows.push({
          fullName,
          gender: normalizedGender,
          studentNumber: getOptional("studentNumber"),
          diplomaNumber: getOptional("diplomaNumber"),
          nisn: getOptional("nisn"),
          nik: getOptional("nik"),
          noKK: getOptional("noKK"),
          phone: getOptional("phone"),
          email,
          birthPlace: getOptional("birthPlace"),
          birthDate,
          religion: getOptional("religion"),
          citizenship: getOptional("citizenship"),
          address: getOptional("address"),
          rtRw: getOptional("rtRw"),
          village: getOptional("village"),
          district: getOptional("district"),
          city: getOptional("city"),
          province: getOptional("province"),
          postalCode: getOptional("postalCode"),
          previousSchool: getOptional("previousSchool"),
          graduationYear: Number.isInteger(graduationYear) ? graduationYear : undefined,
          familyStatus: getOptional("familyStatus"),
          childOrder: getOptionalNumber("childOrder"),
          siblingsCount: getOptionalNumber("siblingsCount"),
          livingWith: getOptional("livingWith"),
          transportation: getOptional("transportation"),
          distanceToSchool: getOptionalNumber("distanceToSchool"),
          disability: getOptional("disability"),
          isKipRecipient: kipValue ? ["ya", "yes", "1", "true"].includes(kipValue) : undefined,
          kipNumber: getOptional("kipNumber"),
          guardians,
        });
      });
      if (!rows.length) throw new Error("Tidak ada baris valid untuk diperiksa.");
      if (rows.length > 500) throw new Error("Maksimal 500 baris data per impor.");

      const response = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ mode: "preview", rows }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal memeriksa duplikasi data.");
      setPreview({ rows, invalid, duplicates: result.duplicates });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "File Excel tidak dapat dibaca.", "error");
    }
    event.target.value = "";
  }

  async function importPreview() {
    if (!preview) return;
    setImporting(true);
    try {
      const response = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ mode: "import", rows: preview.rows }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Impor gagal.");
      showToast(`Impor selesai: ${result.imported} data ditambahkan, ${result.skipped} data duplikat dilewati.`, "success");
      setImportOpen(false);
      setPreview(null);
      setFileName("");
      setRefreshKey((key) => key + 1);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Impor gagal.", "error");
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Peserta Didik</h1>
          <p className="mt-1 text-sm text-slate-500">Cari dan kelola identitas peserta didik.</p>
        </div>
        {canManageStudents && <div className="flex flex-wrap gap-2">
          <button onClick={() => { setImportOpen(true); setPreview(null); }} className="flex items-center rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
            <Upload size={16} className="mr-2" /> Impor Excel
          </button>
          <button onClick={() => { setEditingStudentId(null); setOpen(true); }} className="action-primary">
            <Plus size={16} /> Tambah Peserta
          </button>
        </div>}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <form onSubmit={(event) => { event.preventDefault(); setAppliedSearch(search); }} className="flex w-full items-center gap-2 lg:max-w-md"><div className="relative min-w-0 flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input aria-label="Cari peserta didik" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={canManageStudents ? "Cari nama atau nomor HP..." : "Cari nama peserta..."} className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10" /></div><button className="action-secondary" type="submit">Cari</button>
          </form>
          <div className="flex flex-wrap gap-2">
            <select value={selectedYear} onChange={(event) => setSelectedYear(event.target.value)} aria-label="Filter tahun ajaran" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
              <option value="">Semua tahun ajaran</option>
              {years.map((year) => <option key={year.id} value={year.id}>{year.name}</option>)}
            </select>
            <select value={gender} onChange={(event) => setGender(event.target.value)} aria-label="Filter jenis kelamin" className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10">
              <option value="">Semua jenis kelamin</option>
              <option value="LAKI_LAKI">Laki-laki</option>
              <option value="PEREMPUAN">Perempuan</option>
            </select>
            {canManageStudents && <button onClick={() => void exportExcel()} className="flex items-center rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"><Download size={15} className="mr-2" /> Ekspor Dapodik</button>}
          </div>
        </div>
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3.5">Peserta</th><th className="px-5 py-3.5">Jenis Kelamin</th><th className="px-5 py-3.5">Nomor HP</th><th className="px-5 py-3.5">Asal Sekolah</th>{(canManageStudents || canDeleteStudents) && <th className="px-5 py-3.5 text-right">Aksi</th>}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loadingStudents && <tr><td colSpan={canManageStudents || canDeleteStudents ? 5 : 4} className="px-5 py-8"><div className="space-y-4" role="status" aria-label="Memuat peserta">{[0, 1, 2].map((row) => <div key={row} className="flex animate-pulse items-center gap-3"><span className="h-9 w-9 rounded-full bg-slate-100" /><span className="h-4 flex-1 rounded bg-slate-100" /><span className="h-4 w-24 rounded bg-slate-100" /></div>)}</div></td></tr>}
              {!loadingStudents && students.map((student) => (
                <tr key={student.id} className="text-sm text-slate-700 transition hover:bg-slate-50/70">
                  <td className="px-5 py-4"><div className="flex items-center"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><UserRound size={17} /></span><span className="ml-3"><span className="block font-semibold">{student.fullName}</span>{student.diplomaNumber && <span className="block text-xs text-slate-500">No. ijazah {student.diplomaNumber}</span>}{student.nisn && <span className="text-xs text-slate-400">NISN: {student.nisn}</span>}</span></div></td>
                  <td className="px-5 py-4">{student.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan"}</td>
                  <td className="px-5 py-4">{student.phone || "-"}</td>
                  <td className="px-5 py-4">{student.previousSchool || "-"}</td>
                  {(canManageStudents || canDeleteStudents) && <td className="px-5 py-4 text-right"><div className="flex justify-end gap-2">
                    {canManageStudents && <button onClick={() => { setEditingStudentId(student.id); setOpen(true); }} aria-label={`Edit profil ${student.fullName}`} className="inline-flex items-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"><Pencil size={14} className="mr-1.5" /> Lengkapi</button>}
                    {canDeleteStudents && <button onClick={() => void deleteStudent(student)} disabled={deletingStudentId === student.id} aria-label={`Hapus peserta ${student.fullName}`} className="inline-flex items-center rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-50"><Trash2 size={14} className="mr-1.5" />{deletingStudentId === student.id ? "Menghapus..." : "Hapus"}</button>}
                  </div></td>}
                </tr>
              ))}
              {!loadingStudents && students.length === 0 && <tr><td colSpan={canManageStudents || canDeleteStudents ? 5 : 4} className="px-5 py-12 text-center">
                <UserRound size={28} className="mx-auto text-slate-300" />
                <p className="mt-2 text-sm font-semibold text-slate-700">{appliedSearch || selectedYear || gender ? "Peserta tidak ditemukan" : "Belum ada peserta didik"}</p>
                <p className="mt-1 text-xs text-slate-400">{appliedSearch || selectedYear || gender ? "Coba ubah kata kunci atau filter yang dipilih." : canManageStudents ? "Tambahkan data peserta agar mulai terlihat di sini." : "Data peserta dikelola oleh administrator."}</p>
                {appliedSearch || selectedYear || gender ? (
                  <button onClick={() => { setSearch(""); setAppliedSearch(""); setSelectedYear(""); setGender(""); }} className="mt-3 text-xs font-bold text-emerald-700 hover:text-emerald-900">Hapus semua filter</button>
                ) : canManageStudents && (
                  <button onClick={() => { setEditingStudentId(null); setOpen(true); }} className="mt-3 inline-flex items-center rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"><Plus size={14} className="mr-1.5" /> Tambah peserta</button>
                )}
              </td></tr>}
            </tbody>
          </table>
        </div>
        <div className="space-y-3 p-3 md:hidden">
          {loadingStudents && <div className="space-y-3" role="status" aria-label="Memuat peserta">{[0, 1, 2].map((row) => <div key={row} className="h-32 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />)}</div>}
          {!loadingStudents && students.map((student) => (
            <article key={student.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#087c68]"><UserRound size={18} /></span>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-slate-900">{student.fullName}</h3>
                  {student.diplomaNumber && <p className="text-xs text-slate-500">No. ijazah {student.diplomaNumber}</p>}
                  {student.nisn && <p className="mt-0.5 text-xs text-slate-500">NISN: {student.nisn}</p>}
                </div>
                <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{student.gender === "LAKI_LAKI" ? "Laki-laki" : "Perempuan"}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-xs">
                <div><p className="text-slate-400">Nomor HP</p><p className="mt-1 truncate font-medium text-slate-700">{student.phone || "-"}</p></div>
                <div><p className="text-slate-400">Asal sekolah</p><p className="mt-1 truncate font-medium text-slate-700">{student.previousSchool || "-"}</p></div>
              </div>
              {(canManageStudents || canDeleteStudents) && <div className="mt-3 flex flex-wrap gap-2">
                {canManageStudents && <button onClick={() => { setEditingStudentId(student.id); setOpen(true); }} aria-label={`Edit profil ${student.fullName}`} className="inline-flex items-center rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800"><Pencil size={14} className="mr-1.5" /> Lengkapi</button>}
                {canDeleteStudents && <button onClick={() => void deleteStudent(student)} disabled={deletingStudentId === student.id} aria-label={`Hapus peserta ${student.fullName}`} className="inline-flex items-center rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-wait disabled:opacity-50"><Trash2 size={14} className="mr-1.5" />{deletingStudentId === student.id ? "Menghapus..." : "Hapus"}</button>}
              </div>}
            </article>
          ))}
          {!loadingStudents && students.length === 0 && <div className="px-3 py-8 text-center">
            <UserRound size={28} className="mx-auto text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-700">{appliedSearch || selectedYear || gender ? "Peserta tidak ditemukan" : "Belum ada peserta didik"}</p>
            <p className="mt-1 text-xs text-slate-400">{appliedSearch || selectedYear || gender ? "Coba ubah kata kunci atau filter yang dipilih." : canManageStudents ? "Tambahkan data peserta agar mulai terlihat di sini." : "Data peserta dikelola oleh administrator."}</p>
            {appliedSearch || selectedYear || gender ? (
              <button onClick={() => { setSearch(""); setAppliedSearch(""); setSelectedYear(""); setGender(""); }} className="mt-3 text-xs font-bold text-emerald-700 hover:text-emerald-900">Hapus semua filter</button>
            ) : canManageStudents && (
              <button onClick={() => { setEditingStudentId(null); setOpen(true); }} className="mt-3 inline-flex items-center rounded-lg bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 hover:bg-emerald-100"><Plus size={14} className="mr-1.5" /> Tambah peserta</button>
            )}
          </div>}
        </div>
      </div>

      {canManageStudents && open && <StudentFormDialog
        studentId={editingStudentId ?? undefined}
        onClose={closeStudentForm}
        onSaved={() => { closeStudentForm(); setRefreshKey((key) => key + 1); }}
      />}

      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-3 sm:p-5">
          <section className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div><h2 className="font-bold text-slate-900">Impor Peserta dari Excel</h2><p className="mt-1 text-xs text-slate-500">Pratinjau dan pemeriksaan duplikasi sebelum disimpan</p></div>
              <button onClick={() => setImportOpen(false)} aria-label="Tutup impor" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button>
            </header>
            <div className="space-y-4 overflow-y-auto p-5">
              <div className="rounded-xl border border-green-100 bg-green-50 p-4 text-xs leading-5 text-green-900">
                File .xlsx maksimal 5 MB. Header wajib: <b>Nama Lengkap</b> dan <b>Jenis Kelamin</b>. Template mencakup identitas, alamat, data keluarga, KIP, dan orang tua/wali. NIS, NISN, NIK, atau nama+tanggal lahir yang sama akan ditandai sebagai duplikat.
                <button type="button" onClick={() => void downloadTemplate()} className="ml-1 inline-flex items-center font-bold underline underline-offset-2 hover:text-emerald-700"><Download size={12} className="mr-1" />Unduh template</button>
              </div>
              <label className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm font-semibold text-slate-700 transition hover:border-emerald-400 hover:bg-emerald-50/50">
                <FileSpreadsheet size={20} className="text-emerald-700" />
                <span>{fileName || "Pilih file Excel (.xlsx)"}</span>
                <input type="file" accept=".xlsx" onChange={previewExcel} className="sr-only" />
              </label>
              {preview && (
                <>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs text-slate-500">Baris valid</p><p className="mt-1 text-xl font-bold text-slate-900">{preview.rows.length - preview.duplicates.length}</p></div>
                    <div className="rounded-xl bg-amber-50 p-3"><p className="text-xs text-amber-700">Duplikat akan dilewati</p><p className="mt-1 text-xl font-bold text-amber-800">{preview.duplicates.length}</p></div>
                    <div className="rounded-xl bg-red-50 p-3"><p className="text-xs text-red-700">Baris tidak valid</p><p className="mt-1 text-xl font-bold text-red-800">{preview.invalid.length}</p></div>
                  </div>
                  <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-slate-500"><tr><th className="px-3 py-2.5">Nama</th><th className="px-3 py-2.5">JK</th><th className="px-3 py-2.5">NIS</th><th className="px-3 py-2.5">Status impor</th></tr></thead>
                      <tbody className="divide-y divide-slate-100">
                        {preview.rows.slice(0, 12).map((row, index) => {
                          const duplicate = preview.duplicates.find((item) => item.index === index);
                          return <tr key={`${row.fullName}-${index}`}><td className="px-3 py-2.5 font-medium text-slate-800">{row.fullName}</td><td className="px-3 py-2.5 text-slate-600">{row.gender === "LAKI_LAKI" ? "L" : "P"}</td><td className="px-3 py-2.5 text-slate-600">{row.studentNumber || "-"}</td><td className={`px-3 py-2.5 font-semibold ${duplicate ? "text-amber-700" : "text-emerald-700"}`}>{duplicate ? duplicate.reason : "Siap diimpor"}</td></tr>;
                        })}
                      </tbody>
                    </table>
                    {preview.rows.length > 12 && <p className="border-t border-slate-100 px-3 py-2 text-xs text-slate-500">Menampilkan 12 dari {preview.rows.length} baris.</p>}
                  </div>
                  {preview.invalid.length > 0 && <p className="text-xs text-red-700">{preview.invalid.slice(0, 3).join(" ")}{preview.invalid.length > 3 ? ` Dan ${preview.invalid.length - 3} baris lainnya.` : ""}</p>}
                </>
              )}
            </div>
            <footer className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button onClick={() => setImportOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600">Batal</button>
              <button onClick={() => void importPreview()} disabled={!preview || importing || preview.rows.length === preview.duplicates.length} className="action-primary disabled:cursor-not-allowed disabled:opacity-50">{importing ? "Mengimpor..." : "Impor Data Valid"}</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
