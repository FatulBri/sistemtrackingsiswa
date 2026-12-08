import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const rowSchema = z.object({
  studentNumber: z.string().trim().optional(),
  diplomaNumber: z.string().trim().max(120).nullish(),
  nisn: z.string().trim().optional(),
  nik: z.string().trim().optional(),
  noKK: z.string().trim().optional(),
  fullName: z.string().trim().min(3),
  gender: z.enum(["LAKI_LAKI", "PEREMPUAN"]),
  birthPlace: z.string().trim().optional(),
  birthDate: z.string().refine((value) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!match) return false;
    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }).optional(),
  religion: z.string().trim().optional(),
  citizenship: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().trim().optional(),
  rtRw: z.string().trim().optional(),
  village: z.string().trim().optional(),
  district: z.string().trim().optional(),
  city: z.string().trim().optional(),
  province: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  previousSchool: z.string().trim().optional(),
  graduationYear: z.coerce.number().int().optional(),
  familyStatus: z.string().trim().optional(),
  childOrder: z.coerce.number().int().optional(),
  siblingsCount: z.coerce.number().int().optional(),
  livingWith: z.string().trim().optional(),
  transportation: z.string().trim().optional(),
  distanceToSchool: z.coerce.number().optional(),
  disability: z.string().trim().optional(),
  isKipRecipient: z.boolean().optional(),
  kipNumber: z.string().trim().optional(),
  guardians: z.array(z.object({
    name: z.string().trim().min(2),
    relation: z.enum(["AYAH", "IBU", "WALI"]),
    nik: z.string().trim().optional(),
    birthYear: z.coerce.number().int().optional(),
    education: z.string().trim().optional(),
    phone: z.string().trim().optional(),
    occupation: z.string().trim().optional(),
    income: z.string().trim().optional(),
  })).optional(),
});

const requestSchema = z.object({
  mode: z.enum(["preview", "import"]),
  rows: z.array(rowSchema).min(1).max(500),
});

const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") {
    return NextResponse.json({ error: "Hanya admin dan operator yang dapat mengimpor data." }, { status: 403 });
  }

  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Periksa format data Excel.", detail: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const rows = parsed.data.rows.map((row) => ({
    ...row,
    studentNumber: row.studentNumber || undefined,
    nisn: row.nisn || undefined,
    nik: row.nik || undefined,
    email: row.email || undefined,
    birthDate: row.birthDate ? new Date(row.birthDate) : undefined,
  }));
  const identityFilters = rows.flatMap((row) => [
    ...(row.studentNumber ? [{ studentNumber: row.studentNumber }] : []),
    ...(row.nisn ? [{ nisn: row.nisn }] : []),
    ...(row.nik ? [{ nik: row.nik }] : []),
    ...(row.birthDate ? [{ fullName: { equals: row.fullName, mode: "insensitive" as const }, birthDate: row.birthDate }] : []),
  ]);
  const existing = identityFilters.length
    ? await prisma.student.findMany({
        where: { OR: identityFilters },
        select: { id: true, fullName: true, studentNumber: true, nisn: true, nik: true, birthDate: true, deletedAt: true },
      })
    : [];
  const existingKeys = new Set<string>();
  for (const student of existing) {
    if (student.studentNumber) existingKeys.add(`nis:${student.studentNumber}`);
    if (student.nisn) existingKeys.add(`nisn:${student.nisn}`);
    if (student.nik) existingKeys.add(`nik:${student.nik}`);
    if (!student.deletedAt && student.birthDate) {
      existingKeys.add(`person:${normalizeName(student.fullName)}:${student.birthDate.toISOString().slice(0, 10)}`);
    }
  }

  const seen = new Set<string>();
  const duplicates: { index: number; name: string; reason: string }[] = [];
  const accepted: typeof rows = [];

  rows.forEach((row, index) => {
    const keys = [
      ...(row.studentNumber ? [`nis:${row.studentNumber}`] : []),
      ...(row.nisn ? [`nisn:${row.nisn}`] : []),
      ...(row.nik ? [`nik:${row.nik}`] : []),
      ...(row.birthDate ? [`person:${normalizeName(row.fullName)}:${row.birthDate.toISOString().slice(0, 10)}`] : []),
    ];
    const match = keys.find((key) => existingKeys.has(key) || seen.has(key));
    if (match) {
      duplicates.push({
        index,
        name: row.fullName,
        reason: match.startsWith("nis:")
          ? "NIS sudah tercatat"
          : match.startsWith("nisn:")
            ? "NISN sudah tercatat"
          : match.startsWith("nik:")
            ? "NIK sudah tercatat"
            : "Nama dan tanggal lahir sudah tercatat",
      });
      return;
    }
    keys.forEach((key) => seen.add(key));
    accepted.push(row);
  });

  if (parsed.data.mode === "preview") {
    return NextResponse.json({
      total: rows.length,
      valid: accepted.length,
      duplicates,
    });
  }

  if (accepted.length === 0) {
    return NextResponse.json({
      imported: 0,
      skipped: duplicates.length,
      duplicates,
    });
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      for (const row of accepted) {
        const { guardians, ...studentData } = row;
        await tx.student.create({
          data: {
            ...studentData,
            birthDate: studentData.birthDate ?? null,
            studentNumber: studentData.studentNumber ?? null,
            diplomaNumber: studentData.diplomaNumber || null,
            nisn: studentData.nisn ?? null,
            nik: studentData.nik ?? null,
            noKK: studentData.noKK ?? null,
            email: studentData.email ?? null,
            birthPlace: studentData.birthPlace ?? null,
            phone: studentData.phone ?? null,
            address: studentData.address ?? null,
            previousSchool: studentData.previousSchool ?? null,
            citizenship: studentData.citizenship || "WNI",
            isKipRecipient: studentData.isKipRecipient ?? false,
            ...(guardians?.length ? { guardians: { create: guardians } } : {}),
          },
        });
      }
      await tx.activityLog.create({
        data: {
          userId: session.id,
          action: "IMPORT",
          entity: "STUDENT",
          metadata: { imported: accepted.length, skipped: duplicates.length },
        },
      });
      return accepted.length;
    }, { timeout: 60_000 });

    return NextResponse.json({
      imported: result,
      skipped: duplicates.length,
      duplicates,
    });
  } catch (error) {
    console.error("Failed to import students:", error);
    return NextResponse.json(
      { error: "Impor gagal; pastikan NIS, NISN, dan NIK tidak digunakan data lain." },
      { status: 409 },
    );
  }
}
