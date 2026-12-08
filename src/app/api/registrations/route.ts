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
  return NextResponse.json(registrations, { headers: { "X-Can-Manage": "true", "X-Can-Delete": String(session.role === "SUPER_ADMIN") } });
}

export function POST(request: Request) { return saveRegistration(request, false); }
export function PUT(request: Request) { return saveRegistration(request, true); }

async function saveRegistration(request: Request, editing: boolean) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await request.json();
  if (editing && !z.string().min(1).safeParse(body?.id).success) return NextResponse.json({ error: "ID pendaftaran wajib diisi." }, { status: 400 });
  const parsed = schema.safeParse(body);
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

      const data = {
          studentId: parsed.data.studentId,
          academicYearId: parsed.data.academicYearId,
          program: parsed.data.program,
          referrerId,
          source: parsed.data.source,
          status: parsed.data.status ?? "DRAFT",
          registrationDate: parsed.data.registrationDate ? new Date(parsed.data.registrationDate) : new Date(),

          notes: parsed.data.notes,
      };
      const archived = editing ? null : await tx.registration.findFirst({
        where: { studentId: data.studentId, academicYearId: data.academicYearId, deletedAt: { not: null } },
        select: { id: true },
      });
      const saved = editing
        ? await tx.registration.update({ where: { id: body.id, deletedAt: null }, data })
         : archived
          ? await tx.registration.update({ where: { id: archived.id, deletedAt: { not: null } }, data: { ...data, notes: data.notes ?? null, deletedAt: null, operatorId: session.id } })
          : await tx.registration.create({ data: { ...data, operatorId: session.id } });
      await tx.registrationStatusHistory.create({
        data: { registrationId: saved.id, status: parsed.data.status ?? "DRAFT", changedById: session.id, notes: editing ? "Pendaftaran diubah" : "Pendaftaran dibuat" },
      });
      await tx.activityLog.create({
        data: { userId: session.id, action: editing ? "UPDATE" : "CREATE", entity: "REGISTRATION", entityId: saved.id },
      });
      return saved;
    });
    return NextResponse.json(registration, { status: editing ? 200 : 201 });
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
      where: { id: parsed.data.id, deletedAt: null },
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

export async function DELETE(request: NextRequest) {
  const session = await getSession();
  if (session?.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Akses ditolak." }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "ID wajib diisi." }, { status: 400 });
  const count = await prisma.$transaction(async (tx) => {
    const result = await tx.registration.updateMany({ where: { id, deletedAt: null }, data: { deletedAt: new Date() } });
    if (result.count) await tx.activityLog.create({ data: { userId: session.id, entity: "REGISTRATION", entityId: id, action: "DELETE" } });
    return result.count;
  });
  return count ? NextResponse.json({ success: true }) : NextResponse.json({ error: "Pendaftaran tidak ditemukan." }, { status: 404 });
}
