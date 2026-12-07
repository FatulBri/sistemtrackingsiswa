import { NextResponse } from "next/server";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

const credentialsSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Format permintaan login tidak valid." }, { status: 400 });
  }
  const parsed = credentialsSchema.safeParse(payload);
  if (!parsed.success) {
    return NextResponse.json({ error: "Email dan password yang valid wajib diisi." }, { status: 400 });
  }
  const { email, password } = parsed.data;

  try {
    const exact = await prisma.user.findUnique({ where: { email } });
    const user = exact ?? (email !== email.toLowerCase()
      ? await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
      : null);
    if (!user || !user.active || user.deletedAt) return NextResponse.json({ error: "Email atau password salah" }, { status: 401 });
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) return NextResponse.json({ error: "Email atau password salah" }, { status: 401 });

    const token = await createSession({ id: user.id, name: user.name, email: user.email, role: user.role });
    const response = NextResponse.json({ success: true, user: { name: user.name, role: user.role } });
    response.cookies.set("session", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Database belum dikonfigurasi" }, { status: 503 });
  }
}
