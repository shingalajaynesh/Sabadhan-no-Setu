"use client";

import { useState } from "react";
import { LogoStrip } from "./Brand";

export function LoginCard({ role, onDone }: { role: "admin" | "scanner"; onDone: () => void }) {
  const [secret, setSecret] = useState("");
  const [label, setLabel] = useState(() => (typeof window !== "undefined" ? localStorage.getItem("sns_gate") || "" : ""));
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    if (role === "scanner") localStorage.setItem("sns_gate", label);
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, secret, label }) }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (data?.ok) onDone();
    else setErr(data?.error || "Network error");
  }

  const input = "mt-2 block w-full rounded-md border border-line px-3.5 py-3 outline-none focus:border-teal-800 focus:ring-1 focus:ring-teal-800";
  return (
    <div className="page-in flex min-h-dvh items-center justify-center bg-cream px-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-lg border border-line bg-white p-6 sm:p-8">
        <LogoStrip size={30} className="gap-x-4! border-b border-line pb-5" />
        <div>
          <p className="font-display text-2xl font-semibold text-teal-900">સંબંધોનો સેતુ</p>
          <p className="text-sm text-muted">{role === "admin" ? "Organiser Admin" : "Gate Scanner"}</p>
        </div>
        {role === "scanner" && (
          <label className="block font-medium text-ink">
            Gate / volunteer name
            <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Gate C – Ravi" className={input} required />
          </label>
        )}
        <label className="block font-medium text-ink">
          {role === "admin" ? "Password" : "Scanner PIN"}
          <input type="password" autoComplete="current-password" inputMode={role === "scanner" ? "numeric" : undefined} value={secret} onChange={(e) => setSecret(e.target.value)} className={input} required autoFocus />
        </label>
        {err && (
          <p role="alert" className="text-[15px] text-sindoor">
            {err}
          </p>
        )}
        <button disabled={busy} className="btn-press w-full rounded-md bg-teal-800 py-3.5 font-semibold text-white hover:bg-teal-900 disabled:opacity-60">
          {busy ? "Checking…" : "Log in"}
        </button>
      </form>
    </div>
  );
}
