"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Bot, LoaderCircle, MessageCircle, Send, Sparkles, X } from "lucide-react";

type ChatItem = { title: string; detail: string };
type ChatMessage = {
  id: string;
  role: "assistant" | "user";
  text: string;
  items?: ChatItem[];
  suggestions?: string[];
};

const welcome: ChatMessage = {
  id: "welcome",
  role: "assistant",
  text: "Halo! Saya asisten PKBM BINTANG. Saya bisa membantu pertanyaan umum, panduan aplikasi, dan ringkasan data sekolah.",
  suggestions: [
    "Jelaskan fotosintesis dengan sederhana",
    "Apa perbedaan Paket A, B, dan C?",
    "Bagaimana cara mencatat pendaftaran?",
    "Berapa pendaftar tahun ini?",
  ],
};

export default function DataAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([welcome]);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading, open]);

  async function ask(question: string) {
    const text = question.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text }]);
    setLoading(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ message: text }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Pencarian belum berhasil.");
      setMessages((current) => [
        ...current,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: result.message,
          items: result.items,
          suggestions: result.suggestions,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "assistant", text: error instanceof Error ? error.message : "Terjadi kesalahan saat mencari data." },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(input);
  }

  return (
    <>
      {open && (
        <section className="fixed inset-x-3 bottom-[82px] z-40 flex h-[min(650px,calc(100dvh-120px))] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20 sm:inset-x-auto sm:bottom-24 sm:right-6 sm:w-[400px]">
          <header className="flex items-center justify-between bg-gradient-to-r from-[#087c68] to-[#10935d] px-4 py-4 text-white">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15"><Bot size={21} /></span>
              <div>
                <p className="text-sm font-bold">Asisten PKBM BINTANG</p>
                <p className="mt-0.5 flex items-center text-[11px] text-green-100"><span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-300" />Data sekolah lokal · Tanya umum AI</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Tutup chat" className="rounded-lg p-2 text-green-100 transition hover:bg-white/10 hover:text-white"><X size={18} /></button>
          </header>

          <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto bg-[#f5f9f7] p-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-5 text-amber-900">
              Pencarian data sekolah diproses lokal. Saat Gemini diaktifkan, hanya pertanyaan umum yang dikirim; database dan riwayat tidak ikut terkirim. Hindari informasi pribadi.
            </div>
            {messages.map((message) => (
              <div key={message.id} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[88%] rounded-2xl px-3.5 py-3 text-[13px] leading-5 ${
                  message.role === "user"
                    ? "rounded-br-md bg-[#087c68] text-white"
                    : "rounded-bl-md border border-slate-200 bg-white text-slate-700 shadow-sm"
                }`}>
                  {message.role === "assistant" && <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#346640]"><Sparkles size={12} /> Asisten</div>}
                  <p className="whitespace-pre-line">{message.text}</p>
                  {message.items && message.items.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {message.items.map((item, index) => (
                        <div key={`${item.title}-${index}`} className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                          <p className="text-xs font-bold text-slate-800">{item.title}</p>
                          <p className="mt-0.5 text-[11px] leading-4 text-slate-500">{item.detail}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {message.suggestions && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {message.suggestions.map((suggestion) => (
                        <button key={suggestion} disabled={loading} onClick={() => void ask(suggestion)} className="rounded-full border border-green-100 bg-green-50 px-2.5 py-1.5 text-left text-[10px] font-semibold leading-4 text-[#346640] transition hover:bg-green-100 disabled:opacity-50">
                          {suggestion}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && <div className="flex items-center gap-2 text-xs text-slate-500"><LoaderCircle size={15} className="animate-spin" />Sedang menyiapkan jawaban...</div>}
          </div>

          <form onSubmit={submit} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3">
            <input aria-label="Pertanyaan untuk asisten" value={input} onChange={(event) => setInput(event.target.value)} maxLength={240} placeholder="Tanyakan sesuatu..." className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10" />
            <button disabled={loading || input.trim().length < 2} aria-label="Kirim pertanyaan" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#087c68] text-white transition hover:bg-[#10935d] disabled:cursor-not-allowed disabled:opacity-40"><Send size={17} /></button>
          </form>
        </section>
      )}
      <button
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Tutup asisten data" : "Buka asisten data"}
        className="fixed bottom-4 right-4 z-40 flex h-12 items-center gap-2.5 rounded-full bg-[#235c47] px-3.5 text-sm font-bold text-white shadow-xl shadow-emerald-950/25 transition hover:-translate-y-0.5 hover:from-[#076b5a] hover:to-[#087c68] sm:bottom-6 sm:right-6"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
        <span className="hidden sm:inline">{open ? "Tutup" : "Tanya Data"}</span>
      </button>
    </>
  );
}
