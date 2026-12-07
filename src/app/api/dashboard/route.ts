import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const activeYear = await prisma.academicYear.findFirst({
      where: { isActive: true, deletedAt: null },
    });

    const [students, candidates, registrations, accepted, referrers, ranking, monthlyRows, programRows] =
      await Promise.all([
        prisma.student.count({ where: { deletedAt: null } }),
        prisma.registration.count({ where: { deletedAt: null, status: { not: "DITERIMA" } } }),
        prisma.registration.count({
          where: { deletedAt: null, ...(activeYear ? { academicYearId: activeYear.id } : {}) },
        }),
        prisma.registration.count({ where: { deletedAt: null, status: "DITERIMA" } }),
        prisma.referrer.count({ where: { active: true, deletedAt: null } }),
        prisma.registration.groupBy({
          by: ["referrerId"],
          where: { deletedAt: null, referrerId: { not: null } },
          _count: { _all: true },
          orderBy: { _count: { referrerId: "desc" } },
          take: 10,
        }),
        activeYear
          ? prisma.registration.findMany({
              where: { academicYearId: activeYear.id, deletedAt: null },
              select: { registrationDate: true },
            })
          : Promise.resolve([]),
        prisma.registration.groupBy({
          by: ["program"],
          where: { deletedAt: null, ...(activeYear ? { academicYearId: activeYear.id } : {}) },
          _count: { _all: true },
        }),
      ]);

    const programTotals = { PAKET_A: 0, PAKET_B: 0, PAKET_C: 0 };
    let unassignedProgramCount = 0;
    for (const row of programRows) {
      if (row.program) programTotals[row.program] = row._count._all;
      else unassignedProgramCount = row._count._all;
    }

    const rankingIds = ranking.map((row) => row.referrerId).filter((id): id is string => !!id);
    const referrerRows = await prisma.referrer.findMany({
      where: { id: { in: rankingIds }, deletedAt: null },
      select: { id: true, name: true },
    });
    const names = new Map(referrerRows.map((item) => [item.id, item.name]));

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
    const monthly = monthNames.map((month, index) => ({
      month,
      total: monthlyRows.filter((row) => new Date(row.registrationDate).getMonth() === index).length,
    }));

    return NextResponse.json({
      totals: {
        students,
        candidates,
        registrations,
        accepted,
        referrers,
      },
      programTotals,
      unassignedProgramCount,
      academicYear: activeYear?.name ?? null,
      monthly,
      ranking: ranking.map((row) => ({
        name: names.get(row.referrerId as string) ?? "Tanpa nama",
        total: row._count._all,
      })),
    });
  } catch (error) {
    console.error("Failed to load dashboard data:", error);
    return NextResponse.json(
      { error: "Data ringkasan tidak dapat dimuat saat ini." },
      { status: 503 },
    );
  }
}
