import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(3).optional(),
  phone: z.string().optional().nullable(),
  address: z.string().optional().nullable(),
  category: z.enum(["GURU", "ALUMNI", "PENGURUS", "ORANG_TUA", "MASYARAKAT", "MITRA_LEMBAGA", "LAINNYA"]).optional(),
  active: z.boolean().optional(),
  description: z.string().optional().nullable(),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;

  if (session.role === "PIMPINAN") {
    const referrer = await prisma.referrer.findFirst({
      where: { id, deletedAt: null },
      select: {
        id: true,
        name: true,
        category: true,
        active: true,
        registrations: {
          where: { deletedAt: null, student: { is: { deletedAt: null } } },
          select: {
            id: true,
            program: true,
            status: true,
            registrationDate: true,
            student: { select: { id: true, fullName: true } },
            academicYear: { select: { id: true, name: true } },
          },
          orderBy: { registrationDate: "desc" },
        },
      },
    });
    return referrer
      ? NextResponse.json(referrer)
      : NextResponse.json({ error: "Perekomendasi tidak ditemukan" }, { status: 404 });
  }

  const referrer = await prisma.referrer.findFirst({
    where: { id, deletedAt: null },
    include: { registrations: { where: { deletedAt: null, student: { is: { deletedAt: null } } }, include: { student: true, academicYear: true }, orderBy: { registrationDate: "desc" } } },
  });
  return referrer
    ? NextResponse.json(referrer)
    : NextResponse.json({ error: "Perekomendasi tidak ditemukan" }, { status: 404 });
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const referrer = await prisma.referrer.update({ where: { id }, data: parsed.data });
  await prisma.activityLog.create({ data: { userId: session.id, action: "UPDATE", entity: "REFERRER", entityId: id } });
  return NextResponse.json(referrer);
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  try {
    const deleted = await prisma.$transaction(async (tx) => {
      const result = await tx.referrer.updateMany({
        where: { id, deletedAt: null },
        data: { deletedAt: new Date(), active: false },
      });
      if (result.count === 0) return false;
      await tx.activityLog.create({
        data: { userId: session.id, action: "SOFT_DELETE", entity: "REFERRER", entityId: id },
      });
      return true;
    });
    if (!deleted) return NextResponse.json({ error: "Perekomendasi tidak ditemukan." }, { status: 404 });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to soft-delete referrer:", error);
    return NextResponse.json({ error: "Perekomendasi gagal dihapus." }, { status: 500 });
  }
}
