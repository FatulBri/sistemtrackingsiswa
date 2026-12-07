import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  studentId: z.string().min(1),
  academicYearId: z.string().min(1),
  program: z.enum(["PAKET_A", "PAKET_B", "PAKET_C"]),
  referrerId: z.string().optional(),
  referrerName: z.string().trim().min(2).max(120).optional(),
  source: z.enum(["DIREKOMENDASIKAN", "MANUAL", "MEDIA_SOSIAL", "BROSUR", "LAINNYA"]),
  status: z.enum(["DRAFT", "MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITERIMA", "DITOLAK", "MENGUNDURKAN_DIRI"]).optional(),
  registrationDate: z.string().optional(),
  notes: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const status = request.nextUrl.searchParams.get("status");
  const academicYearId = request.nextUrl.searchParams.get("academicYearId");
  const validStatus = status
    ? z.enum(["DRAFT", "MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITERIMA", "DITOLAK", "MENGUNDURKAN_DIRI"]).safeParse(status)
    : null;
  if (validStatus && !validStatus.success) {
    return NextResponse.json({ error: "Filter status tidak valid" }, { status: 400 });
  }
  const where = {
    deletedAt: null,
    student: { is: { deletedAt: null } },
    ...(validStatus?.success ? { status: validStatus.data } : {}),
    ...(academicYearId ? { academicYearId } : {}),
  };
  if (session.role === "PIMPINAN") {
    const registrations = await prisma.registration.findMany({
      where,
      select: {
        id: true,
        student: { select: { id: true, fullName: true } },
        academicYear: { select: { id: true, name: true, isActive: true } },
        referrer: { select: { name: true } },
        operator: { select: { name: true } },
        program: true,
        status: true,
        registrationDate: true,
      },
      orderBy: { registrationDate: "desc" },
    });
    return NextResponse.json(registrations);
  }
  const registrations = await prisma.registration.findMany({
    where,
    include: { student: true, academicYear: true, referrer: true, operator: { select: { name: true } } },
    orderBy: { registrationDate: "desc" },
  });
  return NextResponse.json(registrations);
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  try {
    const registration = await prisma.$transaction(async (tx) => {
      let referrerId = parsed.data.referrerId || null;
      if (!referrerId && parsed.data.referrerName) {
        const existing = await tx.referrer.findFirst({
          where: {
            deletedAt: null,
            name: { equals: parsed.data.referrerName, mode: "insensitive" },
          },
          select: { id: true },
        });
        const referrer =
          existing ??
          (await tx.referrer.create({
            data: {
              name: parsed.data.referrerName,
              category: "LAINNYA",
              active: true,
            },
          }));
        referrerId = referrer.id;
      }

      const created = await tx.registration.create({
        data: {
          studentId: parsed.data.studentId,
          academicYearId: parsed.data.academicYearId,
          program: parsed.data.program,
          referrerId,
          source: parsed.data.source,
          status: parsed.data.status ?? "DRAFT",
          registrationDate: parsed.data.registrationDate ? new Date(parsed.data.registrationDate) : new Date(),
          operatorId: session.id,
          notes: parsed.data.notes,
        },
      });
      await tx.registrationStatusHistory.create({
        data: { registrationId: created.id, status: parsed.data.status ?? "DRAFT", changedById: session.id, notes: "Pendaftaran dibuat" },
      });
      await tx.activityLog.create({
        data: { userId: session.id, action: "CREATE", entity: "REGISTRATION", entityId: created.id },
      });
      return created;
    });
    return NextResponse.json(registration, { status: 201 });
  } catch (error) {
    console.error("Failed to create registration:", error);
    return NextResponse.json(
      { error: "Pendaftaran gagal disimpan. Periksa kembali peserta dan tahun ajaran." },
      { status: 409 },
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = z.object({
    id: z.string().min(1),
    status: z.enum(["DRAFT", "MENUNGGU_VERIFIKASI", "TERVERIFIKASI", "DITERIMA", "DITOLAK", "MENGUNDURKAN_DIRI"]),
    notes: z.string().optional(),
  }).safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const registration = await prisma.$transaction(async (tx) => {
    const updated = await tx.registration.update({
      where: { id: parsed.data.id },
      data: { status: parsed.data.status },
    });
    await tx.registrationStatusHistory.create({
      data: {
        registrationId: parsed.data.id,
        status: parsed.data.status,
        changedById: session.id,
        notes: parsed.data.notes,
      },
    });
    await tx.activityLog.create({
      data: { userId: session.id, action: "CHANGE_STATUS", entity: "REGISTRATION", entityId: parsed.data.id, metadata: { status: parsed.data.status } },
    });
    return updated;
  });
  return NextResponse.json(registration);
}
