import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("Admin123!", 12);
  await prisma.user.upsert({
    where: { email: "admin@sekolah.local" },
    update: {},
    create: {
      name: "Administrator",
      email: "admin@sekolah.local",
      passwordHash,
      role: Role.SUPER_ADMIN,
    },
  });

  await prisma.academicYear.upsert({
    where: { name: "2026/2027" },
    update: { isActive: true },
    create: {
      name: "2026/2027",
      startDate: new Date("2026-07-01"),
      endDate: new Date("2027-06-30"),
      isActive: true,
    },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
