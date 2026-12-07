import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

const schema = z.object({
  name: z.string().trim().min(3),
  phone: z.string().optional(),
  address: z.string().optional(),
  category: z.enum(["GURU", "ALUMNI", "PENGURUS", "ORANG_TUA", "MASYARAKAT", "MITRA_LEMBAGA", "LAINNYA"]),
  active: z.boolean().optional(),
  description: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const search = request.nextUrl.searchParams.get("search")?.trim();
  const where = { deletedAt: null, ...(search ? { name: { contains: search, mode: "insensitive" as const } } : {}) };
  const headers = {
    "X-Can-Delete-Referrers": session.role === "SUPER_ADMIN" ? "true" : "false",
  };
  if (session.role === "PIMPINAN") {
    const referrers = await prisma.referrer.findMany({
      where,
      select: {
        id: true,
        name: true,
        category: true,
        active: true,
        _count: { select: { registrations: true } },
      },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(referrers, { headers });
  }
  const referrers = await prisma.referrer.findMany({
    where,
    include: { _count: { select: { registrations: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json(referrers, { headers });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role === "PIMPINAN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  try {
    const referrer = await prisma.referrer.create({ data: parsed.data });
    await prisma.activityLog.create({ data: { userId: session.id, action: "CREATE", entity: "REFERRER", entityId: referrer.id } });
    return NextResponse.json(referrer, { status: 201 });
  } catch (error) {
    console.error("Failed to create referrer:", error);
    return NextResponse.json({ error: "Gagal menyimpan perekomendasi." }, { status: 400 });
  }
}
