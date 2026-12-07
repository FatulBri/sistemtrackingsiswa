import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "OPERATOR" | "PIMPINAN";
};

function getAuthSecret() {
  const value = process.env.AUTH_SECRET;
  const secret = value ? new TextEncoder().encode(value) : null;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be configured with at least 32 bytes.");
  }
  return secret;
}

const secret = getAuthSecret();

export async function createSession(user: SessionUser) {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(secret);
}

export const getSession = async (): Promise<SessionUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get("session")?.value;
  if (!token) return null;
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, secret));
  } catch {
    return null;
  }
  const legacyUser = payload.user;
  const userId =
    payload.sub ??
    (typeof legacyUser === "object" &&
    legacyUser !== null &&
    "id" in legacyUser &&
    typeof legacyUser.id === "string"
      ? legacyUser.id
      : null);
  if (!userId) return null;

  const user = await prisma.user.findFirst({
    where: { id: userId, active: true, deletedAt: null },
    select: { id: true, name: true, email: true, role: true },
  });
  return user;
};
