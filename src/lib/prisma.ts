import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getDatasourceUrl() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || process.env.NODE_ENV !== "production") return connectionString;

  const url = new URL(connectionString);
  url.searchParams.set("connection_limit", "1");
  if (url.port === "6543") url.searchParams.set("pgbouncer", "true");
  return url.toString();
}

const datasourceUrl = getDatasourceUrl();

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    ...(datasourceUrl ? { datasourceUrl } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
