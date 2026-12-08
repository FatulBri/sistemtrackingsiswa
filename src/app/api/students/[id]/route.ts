import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  studentNumber: z.string().optional().nullable(),
  diplomaNumber: z.string().trim().max(120).nullish(),
  nisn: z.string().optional().nullable(),
  nik: z.string().optional().nullable(),
  noKK: z.string().optional().nullable(),
  fullName: z.string().trim().min(3).optional(),
  gender: z.enum(["LAKI_LAKI", "PEREMPUAN"]).optional(),
  birthPlace: z.string().optional().nullable(),
  birthDate: z.string().optional().nullable(),
  religion: z.string().optional().nullable(),
  citizenship: z.string().optional(),
  phone: z.string().optional().nullable(),
  email: z.string().email().optional().nullable().or(z.literal("")),
  address: z.string().optional().nullable(),
  rtRw: z.string().optional().nullable(),
  village: z.string().optional().nullable(),
  district: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  province: z.string().optional().nullable(),
  postalCode: z.string().optional().nullable(),
  previousSchool: z.string().optional().nullable(),
  graduationYear: z.coerce.number().optional().nullable(),
  familyStatus: z.string().optional().nullable(),
  childOrder: z.coerce.number().int().optional().nullable(),
  siblingsCount: z.coerce.number().int().optional().nullable(),
  livingWith: z.string().optional().nullable(),
  transportation: z.string().optional().nullable(),
  distanceToSchool: z.coerce.number().optional().nullable(),
  disability: z.string().optional().nullable(),
  isKipRecipient: z.boolean().optional(),
  kipNumber: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
  guardians: z.array(z.object({
    id: z.string().optional(),
    name: z.string().trim().min(2),
    nik: z.string().optional().nullable(),
    birthYear: z.coerce.number().int().optional().nullable(),
    education: z.string().optional().nullable(),
    phone: z.string().optional().nullable(),
    occupation: z.string().optional().nullable(),
    income: z.string().optional().nullable(),
    relation: z.enum(["AYAH", "IBU", "WALI"]),
    address: z.string().optional().nullable(),
  })).optional(),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  if (session.role === "PIMPINAN") {
    const student = await prisma.student.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        fullName: true,
        gender: true,
        nisn: true,
        phone: true,
        previousSchool: true,
        registrations: {
          where: { deletedAt: null },
          select: {
            id: true,
            program: true,
            status: true,
            registrationDate: true,
            academicYear: { select: { id: true, name: true, isActive: true } },
            referrer: { select: { name: true } },
          },
        },
      },
    });
    if (!student) return NextResponse.json({ error: "Peserta didik tidak ditemukan" }, { status: 404 });
    return NextResponse.json({
      ...student,
      nisn: student.nisn ? "****" : null,
      phone: student.phone ? "****" : null,
    });
  }

  const student = await prisma.student.findFirst({
    where: { id, deletedAt: null },
    include: {
      guardians: { where: { deletedAt: null } },
      registrations: { where: { deletedAt: null }, include: { academicYear: true, referrer: true, statusHistory: { include: { changedBy: { select: { name: true } } }, orderBy: { changedAt: "desc" } } } },
    },
  });
  if (!student) return NextResponse.json({ error: "Peserta didik tidak ditemukan" }, { status: 404 });
  return NextResponse.json(student);
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    const { guardians, ...studentData } = parsed.data;
    const student = await prisma.$transaction(async (tx) => {
      const updateResult = await tx.student.updateMany({
        where: { id, deletedAt: null },
        data: {
          ...studentData,
          birthDate: studentData.birthDate ? new Date(studentData.birthDate) : studentData.birthDate,
          email: studentData.email === "" ? null : studentData.email,
        },
      });
      if (updateResult.count === 0) return null;
      if (guardians) {
        const existing = await tx.guardian.findMany({
          where: { studentId: id, deletedAt: null },
          select: { id: true },
        });
        const submittedIds = guardians.map((guardian) => guardian.id).filter((guardianId): guardianId is string => !!guardianId);
        const removedIds = existing.filter((guardian) => !submittedIds.includes(guardian.id)).map((guardian) => guardian.id);
        if (removedIds.length) {
          await tx.guardian.updateMany({
            where: { id: { in: removedIds }, studentId: id },
            data: { deletedAt: new Date() },
          });
        }
        for (const guardian of guardians) {
          const { id: guardianId, ...guardianData } = guardian;
          if (guardianId) {
            await tx.guardian.updateMany({
              where: { id: guardianId, studentId: id, deletedAt: null },
              data: guardianData,
            });
          } else {
            await tx.guardian.create({ data: { ...guardianData, studentId: id } });
          }
        }
      }
      await tx.activityLog.create({ data: { userId: session.id, action: "UPDATE", entity: "STUDENT", entityId: id } });
      return tx.student.findUniqueOrThrow({
        where: { id },
        include: { guardians: { where: { deletedAt: null } } },
      });
    });
    if (!student) return NextResponse.json({ error: "Peserta didik tidak ditemukan." }, { status: 404 });
    return NextResponse.json(student);
  } catch {
    return NextResponse.json({ error: "Gagal memperbarui peserta didik" }, { status: 400 });
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const result = await tx.student.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (result.count === 0) return false;
      await tx.activityLog.create({
        data: { userId: session.id, action: "SOFT_DELETE", entity: "STUDENT", entityId: id },
      });
      return true;
    });
    if (!deleted) return NextResponse.json({ error: "Peserta didik tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to soft-delete student:", error);
    return NextResponse.json({ error: "Peserta didik gagal dihapus." }, { status: 500 });
  }
}
