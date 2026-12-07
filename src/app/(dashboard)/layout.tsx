import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { ToastProvider } from "@/components/toast-provider";
import DashboardNav from "./dashboard-nav";
import DataAssistant from "./data-assistant";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  return (
    <ToastProvider>
      <div className="min-h-screen">
        <a href="#konten" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:p-3">Langsung ke konten</a>
        <DashboardNav name={session.name} role={session.role} />
        <main id="konten" className="lg:ml-60">
          <div className="mx-auto max-w-[1520px] px-4 pt-6 pb-24 sm:px-7 lg:px-9 lg:pt-8">{children}</div>
        </main>
        <DataAssistant />
      </div>
    </ToastProvider>
  );
}
