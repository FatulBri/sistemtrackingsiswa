import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const requestSchema = z.object({
  message: z.string().trim().min(2).max(240),
});

const geminiResponseSchema = z.object({
  candidates: z.array(
    z.object({
      content: z.object({
        parts: z.array(z.object({ text: z.string().optional() }).passthrough()).optional(),
      }).passthrough().optional(),
    }).passthrough(),
  ).optional(),
}).passthrough();

const programNames: Record<string, string> = {
  a: "Paket A — setara SD/MI",
  b: "Paket B — setara SMP/MTs",
  c: "Paket C — setara SMA/SMK/MA",
};

const statusTerms: Record<string, "DITERIMA" | "DITOLAK" | "MENUNGGU_VERIFIKASI" | "TERVERIFIKASI" | "MENGUNDURKAN_DIRI" | "DRAFT"> = {
  diterima: "DITERIMA",
  lolos: "DITERIMA",
  ditolak: "DITOLAK",
  "menunggu verifikasi": "MENUNGGU_VERIFIKASI",
  "belum diverifikasi": "MENUNGGU_VERIFIKASI",
  terverifikasi: "TERVERIFIKASI",
  mengundurkan: "MENGUNDURKAN_DIRI",
  draft: "DRAFT",
};

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("id-ID");

const extractYear = (message: string) => message.match(/20\d{2}\s*[/-]\s*20\d{2}/)?.[0].replace(/\s/g, "").replace("-", "/");

const statusLabel = (status: string) =>
  status.replaceAll("_", " ").toLocaleLowerCase("id-ID").replace(/\b\p{L}/gu, (letter) => letter.toLocaleUpperCase("id-ID"));

const getFaqAnswer = (message: string): string | null => {
  if (/^(halo|hai|hei|selamat pagi|selamat siang|selamat sore|selamat malam|apa kabar)\b/.test(message)) {
    return "Halo! Saya bisa membantu pertanyaan umum, menjelaskan program Paket A/B/C, atau mencari ringkasan data sekolah.";
  }
  if (/(terima kasih|makasih|terimakasih|thanks)/.test(message)) {
    return "Sama-sama! Silakan tanyakan hal lain yang ingin Anda ketahui.";
  }
  if (/(siapa kamu|kamu siapa|asisten apa|tentang asisten)/.test(message)) {
    return "Saya asisten PKBM BINTANG. Saya dapat membantu pertanyaan umum, panduan penggunaan aplikasi, dan pencarian data operasional sesuai akses akun Anda.";
  }
  if (
    /(pkbm|pusat kegiatan belajar masyarakat)/.test(message) &&
    /(apa|arti|singkatan|pengertian|maksud)/.test(message)
  ) {
    return "PKBM adalah Pusat Kegiatan Belajar Masyarakat, satuan pendidikan nonformal yang menyelenggarakan kegiatan belajar bagi masyarakat. PKBM BINTANG menyediakan program kesetaraan Paket A, B, dan C.";
  }

  if (/(bagaimana|cara|langkah|mau|ingin).*(mendaftar|pendaftaran|daftar)/.test(message)) {
    return "Untuk mencatat pendaftaran di aplikasi, buka menu Pendaftaran lalu pilih Pendaftaran Baru. Pilih peserta, tahun ajaran, dan program, kemudian lengkapi informasi yang diminta. Untuk syarat, jadwal, atau biaya resmi, silakan konfirmasi kepada pengelola PKBM BINTANG.";
  }
  if (/(bagaimana|cara|langkah).*(tambah|input|buat).*(siswa|peserta)/.test(message)) {
    return "Untuk menambahkan peserta di aplikasi, buka menu Peserta Didik dan pilih Tambah Peserta. Isi data yang diperlukan lalu simpan. Pastikan data sesuai dokumen sumber.";
  }
  const mentionedPrograms = [...message.matchAll(/\bpaket\s*([abc])\b/g)]
    .map((match) => programNames[match[1]])
    .filter(Boolean);
  if (mentionedPrograms.length > 1 || /(program apa saja|program kesetaraan|beda paket|perbedaan paket)/.test(message)) {
    return `Program kesetaraan yang tersedia:\n${Object.values(programNames).join("\n")}`;
  }
  if (mentionedPrograms.length) return `${mentionedPrograms[0]}.`;
  if (/(cara pakai|cara menggunakan|fitur apa|bisa apa|pertanyaan apa|bantuan)/.test(message)) {
    return "Anda bisa bertanya dengan bahasa sehari-hari. Contohnya: “Berapa pendaftar tahun ini?”, “Cari siswa bernama Siti”, “Apa perbedaan Paket A, B, dan C?”, atau pertanyaan pengetahuan umum.";
  }
  return null;
};

const cleanupSearch = (message: string) =>
  normalize(message)
    .replace(/20\d{2}\s*[/-]\s*20\d{2}/g, " ")
    .replace(/\b(berapa|jumlah|total|data|daftar|cari|carikan|tolong|tampilkan|lihat|nama|bernama|siswa|peserta didik|peserta|pendaftar|pendaftaran|registrasi|yang|ada|untuk|tahun ajaran|tahun|ajaran|status|dengan|dari|oleh|dibawa|direkomendasikan|rekomendasi|perekomendasi|referrer|ranking|peringkat|terbanyak|terbanyaknya|top|siapa|saja|diterima|lolos|ditolak|belum diverifikasi|menunggu verifikasi|terverifikasi|mengundurkan diri|mandiri|draft|di|ke|pada|per|aktif|saya|bisa|mohon|bantu|cariin|nomor|no|nis|hp)\b/g, " ")
    .replace(/[^\p{L}\p{N}\s+]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Silakan masuk kembali untuk menggunakan pencarian chat." }, { status: 401 });

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Tulis pertanyaan antara 2 sampai 240 karakter." }, { status: 400 });

  const message = normalize(parsed.data.message);
  const yearName = extractYear(parsed.data.message);
  const programTerms: Record<string, "PAKET_A" | "PAKET_B" | "PAKET_C"> = {
    a: "PAKET_A",
    b: "PAKET_B",
    c: "PAKET_C",
  };
  const requestedProgram = message.match(/\bpaket\s*([abc])\b/)?.[1];
  const program = requestedProgram ? programTerms[requestedProgram] : undefined;
  const academicYear = yearName
    ? await prisma.academicYear.findFirst({ where: { name: yearName, deletedAt: null } })
    : await prisma.academicYear.findFirst({ where: { isActive: true, deletedAt: null } });
  const academicYearFilter = academicYear ? { academicYearId: academicYear.id } : {};
  const yearText = academicYear ? ` pada tahun ajaran ${academicYear.name}` : "";
  const status = Object.entries(statusTerms).find(([term]) => message.includes(term))?.[1];

  if (yearName && !academicYear) {
    return NextResponse.json({
      message: `Tahun ajaran ${yearName} belum terdaftar di sistem. Periksa halaman Tahun Ajaran terlebih dahulu.`,
      items: [],
    });
  }

  if (/(ranking|peringkat|terbanyak|teratas|paling banyak|top perekomendasi|siapa yang membawa)/.test(message)) {
    const groups = await prisma.registration.groupBy({
      by: ["referrerId"],
      where: {
        deletedAt: null,
        student: { is: { deletedAt: null } },
        referrerId: { not: null },
        ...academicYearFilter,
        ...(program ? { program } : {}),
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

  const asksForStudentCount = /(jumlah|total|berapa|banyak)/.test(message) && /(siswa|peserta didik|peserta)/.test(message);
  const asksForCount = /(jumlah|total|berapa|banyak)/.test(message);
  const asksForRegistrationCount = asksForCount && /(pendaftar|pendaftaran|registrasi)/.test(message);
  const searchTerm = cleanupSearch(parsed.data.message);
  const asksAboutNamedReferrer =
    searchTerm.length >= 2 &&
    (/(dari|oleh|dibawa)/.test(message) ||
      (/(siswa|peserta)/.test(message) && /(perekomendasi|rekomendasi|referrer)/.test(message)));

  if (asksAboutNamedReferrer) {
    const referrer = await prisma.referrer.findFirst({
      where: { name: { contains: searchTerm, mode: "insensitive" }, deletedAt: null },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    if (!referrer) {
      return NextResponse.json({
        message: `Saya tidak menemukan perekomendasi bernama “${searchTerm}”.`,
        items: [],
      });
    }

    const registrationWhere = {
      referrerId: referrer.id,
      deletedAt: null,
      student: { is: { deletedAt: null } },
      ...academicYearFilter,
      ...(program ? { program } : {}),
      ...(status ? { status } : {}),
    };
    if (asksForCount) {
      const total = await prisma.registration.count({ where: registrationWhere });
      return NextResponse.json({
        message: `${referrer.name} merekomendasikan ${total} peserta${status ? ` berstatus ${statusLabel(status)}` : ""}${yearText}.`,
        items: [],
      });
    }

    const registrations = await prisma.registration.findMany({
      where: registrationWhere,
      select: {
        student: { select: { fullName: true } },
        status: true,
        academicYear: { select: { name: true } },
      },
      orderBy: { registrationDate: "desc" },
      take: 10,
    });
    return NextResponse.json({
      message: registrations.length
        ? `Berikut peserta yang direkomendasikan oleh ${referrer.name}${yearText}:`
        : `Belum ada peserta yang tercatat dari ${referrer.name}${yearText}.`,
      items: registrations.map((registration) => ({
        title: registration.student.fullName,
        detail: `${registration.academicYear.name} · ${statusLabel(registration.status)}`,
      })),
    });
  }

  if (asksForRegistrationCount || (asksForStudentCount && !/(cari|nama|siapa)/.test(message))) {
    const where = {
      deletedAt: null,
      student: { is: { deletedAt: null } },
      ...academicYearFilter,
      ...(program ? { program } : {}),
      ...(status ? { status } : {}),
    };
    const total = await prisma.registration.count({ where });
    const label = status ? ` berstatus ${statusLabel(status)}` : "";
    return NextResponse.json({
      message: `Terdapat ${total} pendaftaran${label}${yearText}.`,
      items: [],
    });
  }

  if (asksForCount && /(referrer|perekomendasi|rekomendasi)/.test(message) && !/(siswa|peserta)/.test(message)) {
    const total = await prisma.referrer.count({ where: { deletedAt: null, active: true } });
    return NextResponse.json({ message: `Saat ini ada ${total} perekomendasi aktif.`, items: [] });
  }

  const phoneTerm = parsed.data.message.replace(/\D/g, "");
  const looksLikePhoneSearch = phoneTerm.length >= 5 && phoneTerm.length >= searchTerm.replace(/\s/g, "").length;

  if (/(cari|carikan|tampilkan|lihat|nama|siapa)/.test(message) && !/(perekomendasi|rekomendasi|referrer)/.test(message) && searchTerm.length >= 2) {
    const students = await prisma.student.findMany({
      where: {
        deletedAt: null,
        OR: [
          { fullName: { contains: searchTerm, mode: "insensitive" } },
          ...(looksLikePhoneSearch && session.role !== "PIMPINAN" ? [{ phone: { contains: phoneTerm } }] : []),
        ],
      },
      select: {
        id: true,
        fullName: true,
        studentNumber: true,
        phone: true,
        registrations: {
          where: { deletedAt: null },
          select: { status: true, academicYear: { select: { name: true } } },
          orderBy: { registrationDate: "desc" },
          take: 2,
        },
      },
      take: 8,
      orderBy: { fullName: "asc" },
    });
    const items = students.map((student) => ({
      title: student.fullName,
      detail: [
        student.studentNumber ? `NIS ${student.studentNumber}` : null,
        ...student.registrations.map((registration) => `${registration.academicYear.name} · ${statusLabel(registration.status)}`),
        student.phone ? `HP ${student.phone.slice(0, 4)}***` : null,
      ].filter(Boolean).join(" · ") || "Belum memiliki riwayat pendaftaran",
    }));
    return NextResponse.json({
      message: items.length ? `Saya menemukan ${items.length} peserta yang cocok:` : `Tidak ditemukan peserta dengan kata kunci “${searchTerm}”.`,
      items,
    });
  }

  if (/(perekomendasi|rekomendasi|referrer)/.test(message) && searchTerm.length >= 2) {
    const referrers = await prisma.referrer.findMany({
      where: { name: { contains: searchTerm, mode: "insensitive" }, deletedAt: null },
      include: {
        _count: {
          select: {
            registrations: {
              where: {
                deletedAt: null,
                student: { is: { deletedAt: null } },
                ...academicYearFilter,
                ...(program ? { program } : {}),
              },
            },
          },
        },
      },
      take: 8,
      orderBy: { name: "asc" },
    });
    const items = referrers.map((person) => ({
      title: person.name,
      detail: `${person._count.registrations} peserta${yearText} · ${statusLabel(person.category)}`,
    }));
    return NextResponse.json({
      message: items.length ? `Berikut data perekomendasi yang cocok:` : `Tidak ditemukan perekomendasi dengan kata kunci “${searchTerm}”.`,
      items,
    });
  }

  const asksForSchoolPolicy = /(biaya|spp|uang pangkal|alamat|kontak|nomor telepon|jadwal|jam buka|persyaratan|syarat)/.test(message) &&
    /(pkbm|bintang|benteng ilmu nusantara|paket\s*[abc]|pendaftaran pkbm|daftar di pkbm)/.test(message);
  if (asksForSchoolPolicy) {
    return NextResponse.json({
      message: "Saya belum memiliki informasi resmi tentang biaya, syarat, alamat, atau jadwal PKBM BINTANG. Silakan konfirmasi kepada pengelola agar mendapat informasi yang akurat.",
      items: [],
    });
  }

  const faqAnswer = getFaqAnswer(message);
  if (faqAnswer) return NextResponse.json({ message: faqAnswer, items: [] });

  const containsSensitiveIdentifier =
    /(?:\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b|\b(?:\+?62|0)8\d{7,12}\b|\b\d{16}\b)/i.test(parsed.data.message);
  const asksForSchoolRecords =
    /\b(data siswa|data peserta|peserta didik|pendaftar|pendaftaran|registrasi|perekomendasi|referrer|wali siswa|orang tua siswa|nisn|nik|nomor hp|no hp|tahun ajaran)\b/.test(message) ||
    /(cari|carikan|tampilkan|status|riwayat|jumlah|berapa).*\b(siswa|peserta)\b/.test(message);
  if (containsSensitiveIdentifier || asksForSchoolRecords) {
    return NextResponse.json({
      message: "Untuk menjaga privasi, pertanyaan tentang data sekolah atau identitas pribadi tidak dikirim ke Gemini. Coba gunakan pertanyaan data yang didukung, seperti jumlah pendaftar, status pendaftaran, pencarian peserta, atau ranking perekomendasi.",
      items: [],
      suggestions: [
        "Berapa pendaftar tahun ini?",
        "Siswa diterima tahun ini berapa?",
        "Perekomendasi teratas tahun ini",
      ],
    });
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json({
      error: "Jawaban umum AI belum aktif. Admin perlu mengatur GEMINI_API_KEY pada konfigurasi server.",
    }, { status: 503 });
  }
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.1-flash-lite";
  if (!/^[a-zA-Z0-9._-]{1,80}$/.test(model)) {
    return NextResponse.json({ error: "Konfigurasi model AI tidak valid." }, { status: 503 });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "Anda adalah asisten umum berbahasa Indonesia yang ramah dan ringkas. Jawab pertanyaan pengetahuan umum dengan jelas. Anda tidak memiliki akses ke database PKBM BINTANG: jangan mengaku mengetahui data peserta, pendaftaran, atau kebijakan sekolah yang tidak diberikan. Jika ditanya hal khusus tentang sekolah yang tidak diketahui, arahkan pengguna untuk mengonfirmasi kepada pengelola. Jangan meminta atau mengulang data pribadi.",
            }],
          },
          contents: [{ role: "user", parts: [{ text: parsed.data.message }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 512 },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      },
    );

    if (!response.ok) {
      console.error("Gemini general assistant returned an error", { status: response.status });
      return NextResponse.json({ error: "Jawaban AI umum sedang tidak tersedia. Coba lagi sebentar lagi." }, { status: 503 });
    }

    let payload: unknown;
    try {
      payload = await response.json();
    } catch {
      console.error("Gemini general assistant returned invalid JSON");
      return NextResponse.json({ error: "Jawaban AI umum tidak dapat diproses saat ini." }, { status: 502 });
    }

    const result = geminiResponseSchema.safeParse(payload);
    const answer = result.success
      ? result.data.candidates
          ?.flatMap((candidate) => candidate.content?.parts ?? [])
          .map((part) => part.text?.trim() ?? "")
          .filter(Boolean)
          .join("\n")
      : "";
    if (!answer) {
      console.error("Gemini general assistant returned no usable text");
      return NextResponse.json({ error: "Jawaban AI umum tidak dapat diproses saat ini." }, { status: 502 });
    }

    return NextResponse.json({ message: answer, items: [] });
  } catch (error) {
    const reason = error instanceof Error && error.name === "TimeoutError" ? "timeout" : "network";
    console.error("Gemini general assistant request failed", { reason });
    return NextResponse.json({ error: "Tidak dapat menghubungi layanan AI saat ini. Coba lagi nanti." }, { status: 503 });
  }
}
