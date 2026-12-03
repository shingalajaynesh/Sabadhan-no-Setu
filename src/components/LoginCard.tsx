"use client";

import { useState } from "react";
import Image from "next/image";
import { EVENT } from "@/lib/event";
import { LogoStrip } from "./Brand";

/** Staff login (admin and gate scanner). Poster panel on the left, a plain form on white on the right. */
export function LoginCard({ role, onDone }: { role: "admin" | "scanner"; onDone: () => void }) {
  const [secret, setSecret] = useState("");
  const [label, setLabel] = useState(() => (typeof window !== "undefined" ? localStorage.getItem("sns_gate") || "" : ""));
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const admin = role === "admin";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr("");
    if (!admin) localStorage.setItem("sns_gate", label);
    const res = await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role, secret, label }) }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    setBusy(false);
    if (data?.ok) onDone();
    else setErr(data?.error || "Could not reach the server. Check the internet and try again.");
  }

  const input =
    "mt-2 block h-12 w-full rounded-md border border-[#CFD6D6] bg-white px-3.5 text-base text-ink outline-none transition-colors focus:border-teal-800 focus:ring-1 focus:ring-teal-800";

  return (
    <div className="grid min-h-dvh bg-white lg:grid-cols-[5fr_7fr]">
      {/* Poster panel */}
      <aside className="flex flex-col justify-between bg-teal-900 px-6 py-6 text-white sm:px-10 lg:py-12">
        <Image src="/brand/title-lockup-white.png" alt={EVENT.nameGu} width={660} height={335} sizes="(min-width: 1024px) 320px, 180px" priority className="h-auto w-[150px] sm:w-[180px] lg:w-[300px]" />
        <div className="mt-5 text-[15px] leading-6 lg:mt-0">
          <p className="font-semibold text-gold-400">ગુરુવાર, ૧૭ ડીસેમ્બર ૨૦૨૬</p>
          <p className="text-teal-100/85">
            {EVENT.timeGu}, {EVENT.venueGu}
          </p>
        </div>
      </aside>

      {/* Form */}
      <div className="flex flex-col px-6 py-10 sm:px-10 lg:justify-center lg:px-16">
        <form onSubmit={submit} className="w-full max-w-sm">
          <h1 className="font-display text-[28px] font-bold leading-tight text-teal-900">{admin ? "Admin login" : "Gate scanner"}</h1>
          <p className="mt-1 text-[15px] text-muted">{admin ? "For the organising team only." : "Enter your gate and the scanner PIN."}</p>

          <div className="mt-8 space-y-5">
            {!admin && (
              <label className="block font-medium text-ink">
                Gate and your name
                <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Gate C, Ravi" className={input} required />
              </label>
            )}
            <div>
              <label htmlFor="secret" className="flex items-baseline justify-between font-medium text-ink">
                {admin ? "Password" : "Scanner PIN"}
                <button type="button" onClick={() => setShow(!show)} className="text-sm font-normal text-teal-800 hover:underline">
                  {show ? "Hide" : "Show"}
                </button>
              </label>
              <input
                id="secret"
                type={show ? "text" : "password"}
                autoComplete="current-password"
                inputMode={admin ? undefined : "numeric"}
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                className={`${input} ${err ? "border-sindoor" : ""}`}
                aria-invalid={err ? true : undefined}
                required
                autoFocus
              />
              {err && (
                <p role="alert" className="mt-2 text-[15px] text-sindoor">
                  {err}
                </p>
              )}
            </div>
          </div>

          <button disabled={busy} className="btn-press mt-8 h-12 w-full rounded-md bg-teal-900 font-semibold text-white hover:bg-teal-950 disabled:opacity-60">
            {busy ? "Checking…" : "Log in"}
          </button>
        </form>

        <div className="mt-12 w-full max-w-sm border-t border-line pt-6 lg:mt-16">
          <LogoStrip size={30} className="justify-start! gap-x-5! sm:gap-x-7!" />
        </div>
      </div>
    </div>
  );
}
