"use client";

export default function ReportsPage() {
  async function exportExcel() {
    const [{ default: ExcelJS }] = await Promise.all([import("exceljs")]);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Pendaftar");
    sheet.columns = [{ header: "Peserta", key: "student", width: 25 }, { header: "Program", key: "program", width: 18 }, { header: "Tahun Ajaran", key: "year", width: 18 }, { header: "Perekomendasi", key: "referrer", width: 25 }, { header: "Status", key: "status", width: 20 }];
    const r = await fetch("/api/registrations");
    if (r.ok) {
      const rows = await r.json();
      rows.forEach((row: { student: { fullName: string }; program: "PAKET_A" | "PAKET_B" | "PAKET_C" | null; academicYear: { name: string }; referrer?: { name: string }; status: string }) => sheet.addRow({ student: row.student.fullName, program: row.program ? row.program.replace("_", " ") : "Belum ditentukan", year: row.academicYear.name, referrer: row.referrer?.name || "Mandiri", status: row.status }));
    }
    const buffer = await workbook.xlsx.writeBuffer();
    const url = URL.createObjectURL(new Blob([buffer]));
    const link = document.createElement("a");
    link.href = url;
    link.download = "laporan-pendaftaran.xlsx";
    link.click();
    URL.revokeObjectURL(url);
  }

  return <div className="space-y-5"><div><h1 className="page-title">Laporan</h1><p className="mt-1 text-sm text-slate-500">Unduh dan cetak laporan administrasi.</p></div><div className="grid gap-4 md:grid-cols-2"><div className="panel"><h2 className="font-bold">Laporan Pendaftaran</h2><p className="mt-2 text-sm text-slate-500">Semua riwayat pendaftaran beserta perekomendasi.</p><button onClick={exportExcel} className="action-primary mt-5">Ekspor Excel</button></div><div className="panel"><h2 className="font-bold">Laporan Perekomendasi</h2><p className="mt-2 text-sm text-slate-500">Ranking dan total siswa yang direkomendasikan.</p><button onClick={() => window.print()} className="action-secondary mt-5">Cetak PDF / Print</button></div></div></div>;
}
