"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";

export default function AccountForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setSuccess("");
    setError("");
    if (fields.get("password") !== fields.get("confirmation")) {
      setError("Konfirmasi kata sandi harus sama dengan kata sandi.");
      form.querySelector<HTMLInputElement>('[name="confirmation"]')?.focus();
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/accounts", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: fields.get("name"), email: fields.get("email"), role: fields.get("role"), password: fields.get("password") }),
      });
      const result = await response.json();
      if (!response.ok) { setError(result.error || "Akun belum dapat dibuat."); return; }
      form.reset();
      setSuccess(`Akun ${result.email} siap digunakan untuk masuk.`);
      router.refresh();
    } catch {
      setError("Koneksi terputus. Periksa daftar akun sebelum mencoba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Buat akun pengurus</h2>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <label className="account-label">Nama pengurus<input name="name" required maxLength={120} autoComplete="off" className="account-input" /></label>
        <label className="account-label">Email untuk masuk<input name="email" required type="email" maxLength={254} autoComplete="off" className="account-input" /></label>
        <label className="account-label">Peran<select name="role" defaultValue="OPERATOR" className="account-input" aria-describedby="role-help">
          <option value="OPERATOR">Operator</option><option value="PIMPINAN">Pimpinan</option><option value="SUPER_ADMIN">Super Admin</option>
        </select></label>
        <p id="role-help" className="text-xs leading-relaxed text-slate-600">Operator mengelola data peserta dan pendaftaran. Pimpinan melihat ringkasan dan laporan. Super Admin juga dapat membuat akun pengurus.</p>
        <label className="account-label">Kata sandi<input name="password" type="password" minLength={8} required autoComplete="new-password" aria-describedby="password-help" className="account-input" />
          <span id="password-help" className="text-xs font-normal text-slate-600">Minimal 8 karakter.</span>
        </label>
        <label className="account-label">Konfirmasi kata sandi<input name="confirmation" type="password" required autoComplete="new-password" className="account-input" /></label>
        {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {success && <p role="status" className="rounded-lg bg-green-50 p-3 text-sm text-green-900">{success}</p>}
        <button disabled={busy} className="action-primary disabled:opacity-60"><UserPlus size={16} />{busy ? "Menyimpan…" : "Buat akun"}</button>
      </form>
    </section>
  );
}
