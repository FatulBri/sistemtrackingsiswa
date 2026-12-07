"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { BookOpen, UserCog, BarChart3, CalendarDays, ChevronRight, ClipboardList, FileText, GraduationCap, LayoutDashboard, LogOut, Menu, UsersRound, X } from "lucide-react";

function navigationGroups(role: string) {
  return [
  { label: "Administrasi", items: [
    { href: "/dashboard", label: "Ringkasan", icon: LayoutDashboard },
    { href: "/students", label: "Peserta Didik", icon: GraduationCap },
    { href: "/registrations", label: "Pendaftaran", icon: ClipboardList },
    { href: "/referrers", label: "Perekomendasi", icon: UsersRound },
    { href: "/academic-years", label: "Tahun Ajaran", icon: CalendarDays },
  ] },
  { label: "Analisis", items: [
    { href: "/ranking", label: "Peringkat", icon: BarChart3 },
    { href: "/reports", label: "Laporan", icon: FileText },
  ] },
  { label: "Portal", items: [
    { href: "/guide", label: "Panduan penggunaan", icon: BookOpen },
    ...(role === "SUPER_ADMIN" ? [{ href: "/accounts", label: "Akun pengurus", icon: UserCog }] : []),
  ] },
  ];
}

function Navigation({ groups, pathname, close }: { groups: ReturnType<typeof navigationGroups>; pathname: string; close?: () => void }) {
  return (
    <div className="flex min-h-full flex-col bg-[#184f36] text-white">
      <div className="flex items-center gap-3 border-b border-white/15 px-5 py-6">
        <Image src="/logo-pkbm-bintang.png" alt="" width={44} height={44} className="size-11 rounded-xl bg-white object-contain p-1" />
        <div><p className="text-sm font-bold tracking-wide">PKBM BINTANG</p><p className="mt-1 text-xs text-emerald-100/80">Benteng Ilmu Nusantara</p></div>
        {close && <button onClick={close} aria-label="Tutup menu" className="ml-auto rounded-lg p-2 hover:bg-white/10"><X size={18} /></button>}
      </div>
      <nav aria-label="Menu utama" className="space-y-4 p-4 pt-5">
        {groups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[.14em] text-[#a7c4b9]">{group.label}</p>
            {group.items.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link key={href} href={href} onClick={close} aria-current={active ? "page" : undefined}
                  className={`my-1 flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition ${active ? "bg-[#ffe367] text-[#263c20]" : "text-[#e1ece7] hover:bg-white/10"}`}>
                  <Icon size={18} />{label}
                  {active && <ChevronRight size={15} className="ml-auto" />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );
}

export default function DashboardNav({ name, role }: { name: string; role: string }) {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const groups = navigationGroups(role);
  const section = groups.flatMap(group => group.items).find(item => pathname === item.href || pathname.startsWith(item.href + "/"));
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 overflow-y-auto lg:block"><Navigation groups={groups} pathname={pathname} /></aside>
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 sm:px-7 lg:ml-60">
        <div className="flex items-center gap-3 text-sm">
          <button onClick={() => drawer.current?.showModal()} aria-label="Buka menu utama" aria-haspopup="dialog" className="grid size-11 place-items-center rounded-lg border border-slate-200 lg:hidden"><Menu size={20} /></button>
          <span className="hidden text-slate-500 sm:inline">Administrasi</span><ChevronRight size={14} className="hidden text-slate-400 sm:inline" />
          <span className="font-semibold">{section?.label}</span>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e7efdc] text-sm font-bold text-[#29533f]" aria-hidden="true">{name.trim().slice(0,1).toUpperCase()}</span>
          <div className="hidden min-w-0 sm:block"><p className="truncate text-sm font-semibold">{name}</p><p className="text-xs capitalize text-slate-500">{role.replaceAll("_", " ").toLowerCase()}</p></div>
          <a href="/api/auth/logout" aria-label="Keluar" title="Keluar" className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-700"><LogOut size={17} /></a>
        </div>
      </header>
      <dialog ref={drawer} aria-label="Menu utama" className="fixed inset-y-0 left-0 m-0 h-dvh max-h-dvh w-72 max-w-[90vw] overflow-auto border-0 p-0 backdrop:bg-slate-950/45" onClick={event => {
        if (event.target === drawer.current && event.clientX >= event.currentTarget.getBoundingClientRect().right) drawer.current?.close();
      }}>
        <Navigation groups={groups} pathname={pathname} close={() => drawer.current?.close()} />
      </dialog>
    </>
  );
}
