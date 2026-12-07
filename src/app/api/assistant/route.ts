import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { assistantMenu } from "@/lib/assistant-menu";

const questions = Object.values(assistantMenu).flat();
const requestSchema = z.object({ message: z.string().refine(value => questions.includes(value)) });

const statusLabel = (status: string) =>
  status.replaceAll("_", " ").toLocaleLowerCase("id-ID").replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase("id-ID"));

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Silakan masuk kembali untuk menggunakan pencarian chat." }, { status: 401 });

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pilih pertanyaan dari menu asisten." }, { status: 400 });

  const question = parsed.data.message;
  switch (question) {
    case "Bagaimana cara mencatat pendaftaran?":
      if (session.role === "PIMPINAN") return NextResponse.json({ message: "Akun pimpinan memiliki akses baca. Hubungi pengelola untuk menambahkan pendaftaran." });
      return NextResponse.json({ message: "1. Buka menu Pendaftaran dan pilih Pendaftaran Baru.\n2. Pilih peserta, tahun ajaran, dan program.\n3. Periksa sumber, status, dan tanggal pendaftaran, lalu pilih Simpan." });
    case "Bagaimana cara menambah siswa?":
      if (session.role === "PIMPINAN") return NextResponse.json({ message: "Akun pimpinan memiliki akses baca. Hubungi pengelola untuk menambahkan peserta didik." });
      return NextResponse.json({ message: "1. Buka menu Peserta Didik.\n2. Pilih Tambah Peserta.\n3. Isi identitas sesuai dokumen, lalu pilih Simpan Data." });
    case "Berapa jumlah perekomendasi aktif?": {
      const total = await prisma.referrer.count({ where: { active: true, deletedAt: null } });
      return NextResponse.json({ message: `Ada ${total} perekomendasi aktif.` });
    }
  }

  const year = await prisma.academicYear.findFirst({ where: { isActive: true, deletedAt: null } });
  if (!year) return NextResponse.json({ message: "Belum ada tahun ajaran aktif." });
  const academicYearFilter = { academicYearId: year.id };
  const yearText = ` pada tahun ajaran ${year.name}`;
  if (question === "Siapa perekomendasi teratas?") {
    const groups = await prisma.registration.groupBy({
      by: ["referrerId"],
      where: {
        deletedAt: null,
        student: { is: { deletedAt: null } },
        referrer: { is: { deletedAt: null } },
        ...academicYearFilter,
      },
      _count: { _all: true },
      orderBy: { _count: { referrerId: "desc" } },
      take: 10,
    });
    const ids = groups.map((group) => group.referrerId).filter((id): id is string => !!id);
    const people = await prisma.referrer.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true, name: true, category: true },
    });
    const byId = new Map(people.map((person) => [person.id, person]));
    const items = groups.flatMap((group) => {
      const person = group.referrerId ? byId.get(group.referrerId) : undefined;
      return person
        ? [{ title: person.name, detail: `${group._count._all} peserta · ${statusLabel(person.category)}` }]
        : [];
    }).map((item, index) => ({ ...item, title: `${index + 1}. ${item.title}` }));
    return NextResponse.json({
      message: items.length
        ? `Berikut perekomendasi dengan siswa terbanyak${yearText}:`
        : `Belum ada data rekomendasi${yearText}.`,
      items,
    });
  }
  const pending = question === "Berapa pendaftar menunggu verifikasi?";
  const total = await prisma.registration.count({ where: {
    ...academicYearFilter, deletedAt: null, student: { is: { deletedAt: null } },
    ...(pending ? { status: "MENUNGGU_VERIFIKASI" as const } : {}),
  } });
  return NextResponse.json({ message: `Ada ${total} pendaftaran${pending ? " yang menunggu verifikasi" : ""}${yearText}.` });
}
