import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { assistantMenu } from "@/lib/assistant-menu";

const questions = Object.values(assistantMenu).flat();
const requestSchema = z.object({ message: z.string().trim().min(1).max(240) });

function resolveQuestion(input: string) {
  const text = input.toLowerCase().replace(/[?!.]+$/g, "").replace(/\s+/g, " ").trim();
  const exact = questions.find(question => question.toLowerCase().replace(/\?$/, "") === text);
  if (exact) return exact;

  const phrase = text.replace(/^(?:tolong |mau tanya |saya ingin tahu )/, "")
    .replace(/ (?:ya|dong|di sistem|di aplikasi)$/, "");
  if (/^(?:(?:bagaimana|gimana) (?:caranya? |cara )?|cara |langkah )?(?:menambah(?:kan)?|tambah|input|buat|memasukkan) (?:data )?(?:siswa|peserta(?: didik)?)(?: baru)?$/.test(phrase))
    return "Bagaimana cara menambah siswa?";
  if (/^(?:(?:bagaimana|gimana) (?:cara )?|cara |langkah )?(?:mendaftar(?:kan)?|daftar|mencatat pendaftaran|buat pendaftaran|tambah pendaftaran)(?: (?:siswa|peserta|baru))?$/.test(phrase))
    return "Bagaimana cara mencatat pendaftaran?";
  if (/^(?:(?:ada )?berapa (?:jumlah )?|jumlah |total )(?:pendaftar|pendaftaran|siswa yang mendaftar)(?: tahun (?:ajaran aktif|ini))?$/.test(phrase))
    return "Berapa jumlah pendaftar?";
  if (/^(?:(?:ada )?berapa|total|jumlah) (?:jumlah )?(?:pendaftar|pendaftaran)(?: yang)? (?:menunggu verifikasi|belum diverifikasi)$/.test(phrase))
    return "Berapa pendaftar menunggu verifikasi?";
  if (/^(?:(?:ada )?berapa|jumlah|total) (?:jumlah )?perekomendasi(?: yang)? aktif$/.test(phrase))
    return "Berapa jumlah perekomendasi aktif?";
  if (/^siapa (?:yang )?paling banyak (?:bawa|membawa|merekomendasikan) (?:siswa|peserta|pendaftar)$/.test(phrase))
    return "Siapa perekomendasi teratas?";
  if (/^(?:semua pendaftar|semua pendaftaran)$/.test(phrase))
    return "Berapa jumlah pendaftar?";
  if (/^(?:yang )?(?:menunggu verifikasi|belum diverifikasi)$/.test(phrase))
    return "Berapa pendaftar menunggu verifikasi?";
  if (/^(?:(?:siapa )?perekomendasi (?:teratas|terbanyak)|(?:ranking|peringkat) perekomendasi)$/.test(phrase))
    return "Siapa perekomendasi teratas?";
}

const statusLabel = (status: string) =>
  status.replaceAll("_", " ").toLocaleLowerCase("id-ID").replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase("id-ID"));

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Silakan masuk kembali untuk menggunakan pencarian chat." }, { status: 401 });

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Ketik pertanyaan sepanjang 1 sampai 240 karakter." }, { status: 400 });

  const question = resolveQuestion(parsed.data.message);
  if (!question && /\b(?:pendaftar|pendaftaran)\b/i.test(parsed.data.message)) {
    return NextResponse.json({
      message: "Mau lihat jumlah semua pendaftar atau yang menunggu verifikasi?",
      suggestions: assistantMenu["Data pendaftaran"],
    });
  }
  if (!question) return NextResponse.json({
    message: "Saya bisa membantu dengan cara menambah peserta, mencatat pendaftaran, jumlah pendaftar, dan data perekomendasi. Pilih topik atau ketik ulang pertanyaan Anda.",
    suggestions: Object.keys(assistantMenu),
  });
  switch (question) {
    case "Bagaimana cara mencatat pendaftaran?":
      if (session.role === "PIMPINAN") return NextResponse.json({ message: "Akun pimpinan memiliki akses baca. Hubungi pengelola untuk menambahkan pendaftaran." });
      return NextResponse.json({ message: "1. Buka menu Pendaftaran dan pilih Pendaftaran Baru.\n2. Pilih peserta, tahun ajaran, dan program.\n3. Periksa sumber, status, dan tanggal pendaftaran, lalu pilih Simpan." });
    case "Bagaimana cara menambah siswa?":
      if (session.role === "PIMPINAN") return NextResponse.json({ message: "Akun pimpinan memiliki akses baca. Hubungi pengelola untuk menambahkan peserta didik." });
      return NextResponse.json({ message: "1. Buka menu Peserta Didik.\n2. Pilih Tambah Peserta.\n3. Isi identitas sesuai dokumen, lalu pilih Simpan Data." });
    case "Berapa jumlah perekomendasi aktif?": {
      const total = await prisma.referrer.count({ where: { active: true, deletedAt: null } });
      return NextResponse.json({ message: `Ada ${total} perekomendasi aktif di seluruh tahun ajaran.` });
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
