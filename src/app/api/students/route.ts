import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const studentSchema = z.object({
  studentNumber: z.string().optional(),
  diplomaNumber: z.string().trim().max(120).nullish(),
  nisn: z.string().optional(),
  nik: z.string().optional(),
  noKK: z.string().optional(),
  fullName: z.string().trim().min(3),
  gender: z.enum(["LAKI_LAKI", "PEREMPUAN"]),
  birthPlace: z.string().optional(),
  birthDate: z.string().optional(),
  religion: z.string().optional(),
  citizenship: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
  address: z.string().optional(),
  rtRw: z.string().optional(),
  village: z.string().optional(),
  district: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  postalCode: z.string().optional(),
  previousSchool: z.string().optional(),
  graduationYear: z.coerce.number().optional(),
  familyStatus: z.string().optional(),
  childOrder: z.coerce.number().int().optional(),
  siblingsCount: z.coerce.number().int().optional(),
  livingWith: z.string().optional(),
  transportation: z.string().optional(),
  distanceToSchool: z.coerce.number().optional(),
  disability: z.string().optional(),
  isKipRecipient: z.boolean().optional(),
  kipNumber: z.string().optional(),
  notes: z.string().optional(),
  guardians: z.array(z.object({
    name: z.string().trim().min(2),
    nik: z.string().optional(),
    birthYear: z.coerce.number().int().optional(),
    education: z.string().optional(),
    phone: z.string().optional(),
    occupation: z.string().optional(),
    income: z.string().optional(),
    relation: z.enum(["AYAH", "IBU", "WALI"]),
    address: z.string().optional(),
  })).optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const genderParam = request.nextUrl.searchParams.get("gender");
  const gender = genderParam
    ? z.enum(["LAKI_LAKI", "PEREMPUAN"]).safeParse(genderParam)
    : null;
  if (gender && !gender.success) {
    return NextResponse.json({ error: "Filter jenis kelamin tidak valid" }, { status: 400 });
  }
  const academicYearId = request.nextUrl.searchParams.get("academicYearId");
  const where = {
    deletedAt: null,
    ...(search
      ? {
          OR: session.role === "PIMPINAN"
            ? [{ fullName: { contains: search, mode: "insensitive" as const } }]
            : [{ fullName: { contains: search, mode: "insensitive" as const } }, { phone: { contains: search } }],
        }
      : {}),
    ...(gender?.success ? { gender: gender.data } : {}),
    ...(academicYearId ? { registrations: { some: { academicYearId, deletedAt: null } } } : {}),
  };
  const headers = {
    "X-Can-Manage-Students": session.role === "PIMPINAN" ? "false" : "true",
    "X-Can-Delete-Students": session.role === "SUPER_ADMIN" ? "true" : "false",
  };

  if (session.role === "PIMPINAN") {
    const students = await prisma.student.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        gender: true,
        nisn: true,
        phone: true,
        previousSchool: true,
        registrations: {
          where: { deletedAt: null },
          select: { academicYear: { select: { id: true, name: true, isActive: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(
      students.map((student) => ({
        ...student,
        nisn: student.nisn ? "****" : null,
        phone: student.phone ? "****" : null,
      })),
      { headers },
    );
  }

  const students = await prisma.student.findMany({
    where,
    include: {
      registrations: { where: { deletedAt: null }, include: { academicYear: true } },
      guardians: { where: { deletedAt: null } },
    },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(students, { headers });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const parsed = studentSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  try {
    const { guardians, ...studentData } = parsed.data;
    const student = await prisma.$transaction(async (tx) => {
      const created = await tx.student.create({
        data: {
          ...studentData,
          email: studentData.email || null,
          birthDate: studentData.birthDate ? new Date(studentData.birthDate) : null,
          citizenship: studentData.citizenship || "WNI",
          isKipRecipient: studentData.isKipRecipient ?? false,
          ...(guardians?.length ? { guardians: { create: guardians } } : {}),
        },
      });
      await tx.activityLog.create({
        data: { userId: session.id, action: "CREATE", entity: "STUDENT", entityId: created.id },
      });
      return created;
    });
    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    console.error("Failed to create student:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan peserta didik." },
      { status: 400 },
    );
  }
}
