import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const name = request.nextUrl.searchParams.get("name")?.trim();
  const nik = request.nextUrl.searchParams.get("nik")?.trim();
  if (!name && !nik) return NextResponse.json([]);

  const matches = await prisma.student.findMany({
    where: {
      deletedAt: null,
      OR: [
        ...(name ? [{ fullName: { equals: name, mode: "insensitive" as const } }] : []),
        ...(nik ? [{ nik }] : []),
      ],
    },
    select: {
      id: true,
      fullName: true,
      nik: session.role !== "PIMPINAN",
      phone: session.role !== "PIMPINAN",
      birthDate: true,
      registrations: { select: { academicYear: { select: { name: true } } } },
    },
  });
  return NextResponse.json(matches);
}
