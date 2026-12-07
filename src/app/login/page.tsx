"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";

const programs = [
  { name: "Paket A", level: "Setara SD/MI" },
  { name: "Paket B", level: "Setara SMP/MTs" },
  { name: "Paket C", level: "Setara SMA/SMK" },
];

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: form.get("email"),
          password: form.get("password"),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Email atau kata sandi tidak sesuai.");
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Tidak dapat terhubung. Periksa koneksi lalu coba kembali.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="login-page">
      <div className="login-card">
        <section className="login-identity">
          <div className="relative flex items-center gap-3">
            <Image src="/logo-pkbm-bintang.png" alt="" width={50} height={50} priority className="size-12 rounded-xl bg-white object-contain p-1" />
            <div><p className="font-bold tracking-wide">PKBM BINTANG</p><p className="mt-0.5 text-xs text-emerald-100">Benteng Ilmu Nusantara Tangerang</p></div>
          </div>
          <div className="relative hidden lg:block">
            <h2 className="max-w-sm text-[44px] leading-[1.08] font-semibold tracking-tight">Administrasi<br /><span className="text-[#ffe367]">peserta didik.</span></h2>
            <p className="mt-5 max-w-72 text-sm leading-6 text-[#d6e7dd]">Kelola data peserta dan pendaftaran program pendidikan kesetaraan PKBM Bintang.</p>
          </div>
          <ul className="relative hidden grid-cols-3 gap-2 border-t border-white/20 pt-5 lg:grid">
            {programs.map(program => <li key={program.name}><p className="text-sm font-semibold">{program.name}</p><p className="mt-1 text-xs text-[#d6e7dd]">{program.level}</p></li>)}
          </ul>
        </section>
        <section className="flex flex-col justify-center px-6 py-8 sm:px-12 lg:px-14 lg:py-16">
          <h1 className="page-title">Masuk ke portal</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">Gunakan akun staf PKBM Bintang.</p>
          <form onSubmit={submit} className="mt-7 space-y-5">
            <div>
              <label htmlFor="email" className="text-sm font-semibold">Alamat email</label>
              <div className="relative mt-2">
                <Mail size={17} aria-hidden="true" className="login-field-icon" />
                <input id="email" name="email" type="email" required autoComplete="username" placeholder="nama@sekolah.id" className="login-field" />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="text-sm font-semibold">Kata sandi</label>
              <div className="relative mt-2">
                <LockKeyhole size={17} aria-hidden="true" className="login-field-icon" />
                <input id="password" name="password" type={showPassword ? "text" : "password"} required autoComplete="current-password" placeholder="Masukkan kata sandi" className="login-field pr-12" />
                <button type="button" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} className="absolute inset-y-0 right-1 grid w-11 place-items-center rounded-md text-slate-500 hover:text-emerald-800">
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button disabled={loading} className="action-primary w-full disabled:opacity-60">
              {loading ? <><LoaderCircle size={17} className="animate-spin" />Memproses…</> : <>Masuk <ArrowRight size={16} /></>}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
