import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const accountSchema = z.object({
  name: z.string().trim().min(1, "Masukkan nama pengurus.").max(120, "Nama maksimal 120 karakter."),
  email: z.string().trim().email("Periksa kembali alamat email.").max(254).toLowerCase(),
  role: z.enum(["OPERATOR", "PIMPINAN", "SUPER_ADMIN"]),
  password: z.string().min(8, "Gunakan sedikitnya 8 karakter untuk kata sandi.")
    .refine(value => Buffer.byteLength(value, "utf8") <= 72, "Kata sandi terlalu panjang. Gunakan maksimal 72 byte."),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session || session.role !== "SUPER_ADMIN") {
    return Response.json({ error: "Pembuatan akun memerlukan akses Super Admin." }, { status: session ? 403 : 401 });
  }

  const payload = await request.json().catch(() => null);
  const parsed = accountSchema.safeParse(payload);
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Periksa isian akun." }, { status: 400 });
  }

  const { name, email, password, role } = parsed.data;
  const duplicate = () => Response.json({ error: "Alamat email ini sudah terdaftar." }, { status: 409 });
  try {
    // Akun lama dapat menggunakan huruf besar pada alamat emailnya.
    const existing = await prisma.user.findFirst({
      where: { email: { equals: email, mode: "insensitive" } }, select: { id: true },
    });
    if (existing) return duplicate();
    const passwordHash = await bcrypt.hash(password, 12);
    await prisma.user.create({ data: { name, email, passwordHash, role }, select: { id: true } });
    return Response.json({ email }, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return duplicate();
    return Response.json({ error: "Akun belum dapat disimpan. Coba lagi." }, { status: 503 });
  }
}
