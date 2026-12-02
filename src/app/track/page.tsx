"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Footer, LogoStrip, TopBar } from "@/components/Brand";

export default function TrackPage() {
  const router = useRouter();
  const [mobile, setMobile] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const res = await fetch("/api/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mobile, name }) }).catch(() => null);
    const data = res ? await res.json().catch(() => null) : null;
    if (data?.ok) router.push(`/pass/${data.token}`);
    else {
      setErr(data?.error || "ઇન્ટરનેટ કનેક્શન તપાસો અને ફરી પ્રયાસ કરો.");
      setBusy(false);
    }
  }

  const input = "mt-2 block w-full rounded-md border border-line bg-white px-3.5 py-3 outline-none focus:border-teal-800 focus:ring-1 focus:ring-teal-800";
  return (
    <>
      <TopBar />
      <main className="page-in px-4 py-10 sm:py-12">
        <LogoStrip size={34} className="mx-auto mb-8 max-w-md" />
        <form onSubmit={go} className="mx-auto max-w-md space-y-5 rounded-lg border border-line bg-white p-6 sm:p-8">
          <div>
            <h1 className="font-display text-3xl font-semibold text-teal-900">તમારો Pass શોધો</h1>
            <p className="mt-1 text-[15px] text-muted">Registration વખતે આપેલો mobile number અને નામ લખો.</p>
          </div>
          <label className="block font-medium text-ink">
            Mobile number
            <input inputMode="numeric" autoComplete="tel-national" value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))} className={input} placeholder="98765 43210" required />
          </label>
          <label className="block font-medium text-ink">
            નામ
            <input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} placeholder="દા.ત. રમેશ પટેલ" required />
          </label>
          {err && (
            <p role="alert" className="text-[15px] text-sindoor">
              {err}
            </p>
          )}
          <button disabled={busy} className="w-full btn-press rounded-md bg-teal-800 px-5 py-3.5 font-semibold text-white hover:bg-teal-900 disabled:opacity-60">
            {busy ? "શોધી રહ્યા છીએ…" : "Pass ખોલો"}
          </button>
        </form>
      </main>
      <Footer />
    </>
  );
}
