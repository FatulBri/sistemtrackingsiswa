import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.role === "PIMPINAN") {
    return NextResponse.json({ error: "Ekspor data identitas hanya tersedia untuk admin dan operator." }, { status: 403 });
  }

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const genderParam = request.nextUrl.searchParams.get("gender");
  const gender = genderParam ? z.enum(["LAKI_LAKI", "PEREMPUAN"]).safeParse(genderParam) : null;
  if (gender && !gender.success) {
    return NextResponse.json({ error: "Filter jenis kelamin tidak valid." }, { status: 400 });
  }
  const academicYearId = request.nextUrl.searchParams.get("academicYearId");
  const students = await prisma.student.findMany({
    where: {
      deletedAt: null,
      ...(search
        ? { OR: [{ fullName: { contains: search, mode: "insensitive" } }, { phone: { contains: search } }] }
        : {}),
      ...(gender?.success ? { gender: gender.data } : {}),
      ...(academicYearId ? { registrations: { some: { academicYearId, deletedAt: null } } } : {}),
    },
    include: { guardians: { where: { deletedAt: null } } },
    orderBy: { fullName: "asc" },
  });
  return NextResponse.json(students, {
    headers: {
      "Cache-Control": "private, no-store",
    },
  });
}
