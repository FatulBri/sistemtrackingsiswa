import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(3),
  phone: z.string().optional(),
  occupation: z.string().optional(),
  relation: z.enum(["AYAH", "IBU", "WALI"]),
  address: z.string().optional(),
});

export async function GET(_request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const student = await prisma.student.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  if (!student) return NextResponse.json({ error: "Peserta didik tidak ditemukan" }, { status: 404 });
  return NextResponse.json(await prisma.guardian.findMany({ where: { studentId: id, deletedAt: null }, orderBy: { createdAt: "asc" } }));
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { id } = await context.params;
  const student = await prisma.student.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
  if (!student) return NextResponse.json({ error: "Peserta didik tidak ditemukan" }, { status: 404 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const guardian = await prisma.guardian.create({ data: { ...parsed.data, studentId: id } });
  await prisma.activityLog.create({ data: { userId: session.id, action: "CREATE", entity: "GUARDIAN", entityId: guardian.id, metadata: { studentId: id } } });
  return NextResponse.json(guardian, { status: 201 });
}
