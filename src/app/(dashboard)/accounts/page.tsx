import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import AccountActions from "./account-actions";
import AccountForm from "./account-form";

const roleNames = { SUPER_ADMIN: "Super Admin", OPERATOR: "Operator", PIMPINAN: "Pimpinan" };

export default async function AccountsPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (session.role !== "SUPER_ADMIN") redirect("/dashboard");
  const accounts = await prisma.user.findMany({
    where: { deletedAt: null }, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, name: true, email: true, active: true, role: true },
  });
  return (
    <div className="space-y-5">
      <header><h1 className="page-title">Akun pengurus</h1><p className="mt-2 text-sm text-slate-600">Berikan akses portal sesuai tugas pengurus.</p></header>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <AccountForm />
        <section className="panel"><h2>Pengurus terdaftar <span className="ml-1 text-sm font-medium text-slate-600">({accounts.length})</span></h2>
          <ul className="mt-3 divide-y divide-slate-100">{accounts.map(user => (
            <li key={user.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
              <div className="min-w-0"><p className="break-words text-sm font-semibold">{user.name}</p><p className="break-all text-sm text-slate-600">{user.email}</p></div>
              <span className="rounded-md bg-[#f3f6ed] px-2 py-1 text-xs font-semibold">{roleNames[user.role]}{!user.active && " · Nonaktif"}</span>
              <AccountActions user={user} current={user.id === session.id} />
            </li>
          ))}</ul>
        </section>
      </div>
    </div>
  );
}
