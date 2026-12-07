import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(5).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;

  const year = await prisma.$transaction(async (tx) => {
    if (data.isActive) await tx.academicYear.updateMany({ where: { isActive: true, id: { not: id } }, data: { isActive: false } });
    return tx.academicYear.update({
      where: { id },
      data: {
        name: data.name,
        startDate: data.startDate ? new Date(data.startDate) : undefined,
        endDate: data.endDate ? new Date(data.endDate) : undefined,
        isActive: data.isActive,
      },
    });
  });
  await prisma.activityLog.create({ data: { userId: session.id, action: "UPDATE", entity: "ACADEMIC_YEAR", entityId: id } });
  return NextResponse.json(year);
}

export async function DELETE(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const count = await prisma.registration.count({ where: { academicYearId: id, deletedAt: null } });
  if (count > 0) return NextResponse.json({ error: "Tahun ajaran tidak dapat dihapus karena memiliki pendaftaran" }, { status: 409 });
  await prisma.academicYear.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
  await prisma.activityLog.create({ data: { userId: session.id, action: "SOFT_DELETE", entity: "ACADEMIC_YEAR", entityId: id } });
  return NextResponse.json({ success: true });
}
