import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(5),
  startDate: z.string(),
  endDate: z.string(),
  isActive: z.boolean().optional(),
});

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await prisma.academicYear.findMany({ where: { deletedAt: null }, orderBy: { startDate: "desc" } }));
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const data = parsed.data;
  try {
    const year = await prisma.$transaction(async (tx) => {
      if (data.isActive) await tx.academicYear.updateMany({ data: { isActive: false }, where: { isActive: true } });
      return tx.academicYear.create({
        data: { name: data.name, startDate: new Date(data.startDate), endDate: new Date(data.endDate), isActive: data.isActive ?? false },
      });
    });
    return NextResponse.json(year, { status: 201 });
  } catch (error) {
    console.error("Failed to create academic year:", error);
    return NextResponse.json({ error: "Gagal menyimpan tahun ajaran." }, { status: 400 });
  }
}
