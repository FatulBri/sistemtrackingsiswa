import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import DashboardOverview from "./dashboard-overview";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <DashboardOverview canEdit={session.role !== "PIMPINAN"} />;
}
