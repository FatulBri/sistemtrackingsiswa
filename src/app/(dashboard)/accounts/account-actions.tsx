"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast-provider";

type Account = { id: string; name: string; email: string; role: string };

export default function AccountActions({ user, current }: { user: Account; current: boolean }) {
  const router = useRouter();
  const { showToast } = useToast();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(form?: FormData) {
    if (!form && !window.confirm(`Hapus akun ${user.name}? Pengurus ini akan kehilangan akses masuk.`)) return;
    setBusy(true);
    try {
      const response = await fetch(form ? "/api/accounts" : `/api/accounts?id=${encodeURIComponent(user.id)}`, {
        method: form ? "PATCH" : "DELETE",
        headers: { "Content-Type": "application/json" },
        body: form ? JSON.stringify({ ...Object.fromEntries(form), role: form.get("role") ?? user.role, id: user.id }) : undefined,
      });
      if (!response.ok) throw new Error((await response.json()).error);
      setEditing(false);
      router.refresh();
      showToast(form ? "Perubahan akun disimpan." : "Akun dihapus.", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Permintaan gagal.", "error");
    } finally {
      setBusy(false);
    }
  }

  if (editing) return <form className="grid w-full gap-3 rounded-xl bg-slate-50 p-4" onSubmit={event => { event.preventDefault(); void save(new FormData(event.currentTarget)); }}>
    <label className="account-label">Nama pengurus<input className="account-input" name="name" defaultValue={user.name} required maxLength={120} /></label>
    <label className="account-label">Email untuk masuk<input className="account-input" name="email" type="email" defaultValue={user.email} required maxLength={254} /></label>
    <label className="account-label">Peran<select className="account-input" name="role" defaultValue={user.role} disabled={current}>
      <option value="SUPER_ADMIN">Super Admin</option><option value="OPERATOR">Operator</option><option value="PIMPINAN">Pimpinan</option>
    </select></label>
    <div className="flex justify-end gap-3"><button type="button" disabled={busy} onClick={() => setEditing(false)}>Batal</button><button className="action-primary" disabled={busy}>Simpan</button></div>
  </form>;
  return <div className="flex gap-3 text-sm font-semibold">
    <button className="text-emerald-700" disabled={busy} onClick={() => setEditing(true)}>Ubah</button>
    {!current && <button className="text-red-700" disabled={busy} onClick={() => save()}>Hapus</button>}
  </div>;
}
