"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { LogoStrip } from "@/components/Brand";
import { LoginCard } from "@/components/LoginCard";

interface PassInfo {
  passId: string;
  name: string;
  city: string;
  mobile: string;
  members: number;
  admittedCount: number;
  remaining: number;
  status: string;
  zone: { name: string; gate: string; color: string } | null;
}
type Outcome =
  | { kind: "valid"; pass: PassInfo }
  | { kind: "admitted"; pass: PassInfo; count: number }
  | { kind: "already_admitted"; pass: PassInfo }
  | { kind: "cancelled"; pass?: PassInfo }
  | { kind: "error"; message: string };

function deviceId() {
  let id = localStorage.getItem("sns_device");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("sns_device", id);
  }
  return id;
}

function feedback(ok: boolean) {
  try {
    navigator.vibrate?.(ok ? 80 : [120, 80, 120]);
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = ok ? 880 : 220;
    g.gain.value = 0.15;
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + (ok ? 0.12 : 0.35));
  } catch {
    /* audio not available */
  }
}

export default function ScannerPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [gate, setGate] = useState("");
  const [tab, setTab] = useState<"scan" | "search">("scan");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [admitN, setAdmitN] = useState(1);
  const [busy, setBusy] = useState(false);
  const [camErr, setCamErr] = useState("");
  const [stats, setStats] = useState<{ passes: number; people: number; inside: number } | null>(null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Array<{ passId: string; name: string; city: string; mobile: string; members: number; admittedCount: number; status: string }>>([]);
  const [recent, setRecent] = useState<Array<{ passId: string; name: string; count: number; at: string }>>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pausedRef = useRef(false);
  const lastRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });

  const checkSession = useCallback(async () => {
    const r = await fetch("/api/auth/me").then((x) => x.json()).catch(() => null);
    setAuthed(Boolean(r?.session));
    setGate(r?.session?.label || "");
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    checkSession();
  }, [checkSession]);

  const loadStats = useCallback(async () => {
    const r = await fetch("/api/scan/stats").then((x) => x.json()).catch(() => null);
    if (r?.ok) setStats(r.stats);
    if (r && r.ok === false && r.error?.includes("login")) setAuthed(false);
  }, []);
  useEffect(() => {
    if (!authed) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    loadStats();
    const t = setInterval(loadStats, 15000);
    return () => clearInterval(t);
  }, [authed, loadStats]);

  const verify = useCallback(
    async (body: { qr?: string; passId?: string }) => {
      pausedRef.current = true;
      setBusy(true);
      const r = await fetch("/api/scan/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, gate, deviceId: deviceId() }) })
        .then((x) => x.json())
        .catch(() => null);
      setBusy(false);
      if (!r) return setOutcome({ kind: "error", message: "No internet / server not reachable. Use manual list or retry." });
      if (r.ok === false && r.error?.includes("login")) return setAuthed(false);
      if (!r.ok) {
        feedback(false);
        return setOutcome({ kind: "error", message: r.error });
      }
      if (r.result === "valid") {
        feedback(true);
        setAdmitN(r.pass.remaining);
        setOutcome({ kind: "valid", pass: r.pass });
      } else if (r.result === "already_admitted") {
        feedback(false);
        setOutcome({ kind: "already_admitted", pass: r.pass });
      } else {
        feedback(false);
        setOutcome({ kind: "cancelled", pass: r.pass });
      }
    },
    [gate]
  );

  async function doAdmit(pass: PassInfo) {
    setBusy(true);
    const r = await fetch("/api/scan/admit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ passId: pass.passId, count: admitN, gate, deviceId: deviceId(), requestId: crypto.randomUUID() }),
    })
      .then((x) => x.json())
      .catch(() => null);
    setBusy(false);
    if (!r) return setOutcome({ kind: "error", message: "Network error. Admission NOT saved. Try again." });
    if (!r.ok) {
      feedback(false);
      return setOutcome(r.pass ? { kind: "already_admitted", pass: r.pass } : { kind: "error", message: r.error });
    }
    feedback(true);
    setOutcome({ kind: "admitted", pass: r.pass, count: admitN });
    setRecent((x) => [{ passId: pass.passId, name: pass.name, count: admitN, at: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) }, ...x].slice(0, 12));
    loadStats();
  }

  function next() {
    setOutcome(null);
    pausedRef.current = false;
  }

  // Camera loop
  useEffect(() => {
    if (!authed || tab !== "scan") return;
    let raf = 0;
    let stopped = false;
    let lastTick = 0;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1280 } }, audio: false });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        setCamErr("");
        const tick = (t: number) => {
          if (stopped) return;
          raf = requestAnimationFrame(tick);
          if (pausedRef.current || t - lastTick < 140 || v.readyState < 2) return;
          lastTick = t;
          const c = canvasRef.current!;
          const size = Math.min(v.videoWidth, v.videoHeight);
          const s = Math.min(size, 640);
          c.width = s;
          c.height = s;
          const ctx = c.getContext("2d", { willReadFrequently: true })!;
          ctx.drawImage(v, (v.videoWidth - size) / 2, (v.videoHeight - size) / 2, size, size, 0, 0, s, s);
          const code = jsQR(ctx.getImageData(0, 0, s, s).data, s, s, { inversionAttempts: "dontInvert" });
          if (code?.data) {
            const now = Date.now();
            if (code.data === lastRef.current.text && now - lastRef.current.at < 3000) return;
            lastRef.current = { text: code.data, at: now };
            verify({ qr: code.data });
          }
        };
        raf = requestAnimationFrame(tick);
      } catch (e) {
        setCamErr(e instanceof Error && e.name === "NotAllowedError" ? "Camera permission denied. Allow camera access in browser settings." : "Camera not available. Use the Search tab.");
      }
    })();
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [authed, tab, verify]);

  useEffect(() => {
    if (tab !== "search" || q.trim().length < 3) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/scan/search?q=${encodeURIComponent(q.trim())}`).then((x) => x.json()).catch(() => null);
      if (r?.ok) setResults(r.results);
    }, 300);
    return () => clearTimeout(t);
  }, [q, tab]);

  if (authed === null) return <div className="bg-panel min-h-dvh" />;
  if (!authed) return <LoginCard role="scanner" onDone={checkSession} />;

  const color =
    outcome?.kind === "valid" ? "bg-teal-700" : outcome?.kind === "admitted" ? "bg-[#2F6B3F]" : outcome?.kind === "already_admitted" ? "bg-[#9A6A12]" : outcome ? "bg-sindoor" : "";

  return (
    <div className="flex min-h-dvh flex-col bg-teal-950 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white">
      <header className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/yuva-sanskruti-trust.png" alt="" width={34} height={34} className="shrink-0 rounded-full bg-white" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold text-white">સંબંધોનો સેતુ · Gate</p>
            <p className="truncate text-xs text-teal-100/70">{gate || "Scanner"}</p>
          </div>
        </div>
        {stats && (
          <div className="text-right text-xs">
            <p className="text-lg font-semibold text-white">
              {stats.inside.toLocaleString("en-IN")} <span className="text-xs font-semibold text-teal-100/70">/ {stats.people.toLocaleString("en-IN")} inside</span>
            </p>
            <p className="text-teal-100/70">{stats.passes.toLocaleString("en-IN")} passes</p>
          </div>
        )}
      </header>

      <div className="mx-4 grid grid-cols-2 rounded-md bg-white/10 p-1 text-sm font-semibold">
        {(["scan", "search"] as const).map((t) => (
          <button key={t} onClick={() => { setTab(t); next(); }} className={`rounded-lg py-2.5 ${tab === t ? "bg-white text-teal-900" : "text-white/80"}`}>
            {t === "scan" ? "Scan QR" : "Search"}
          </button>
        ))}
      </div>

      <main className="flex-1 px-4 py-4">
        {tab === "scan" && (
          <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />
            <div className="pointer-events-none absolute inset-[12%] rounded-lg border-4 border-gold-400/80" />
            {camErr && <p className="absolute inset-x-4 bottom-4 rounded-md bg-sindoor p-3 text-center text-sm font-semibold">{camErr}</p>}
            {busy && !outcome && <p className="absolute inset-x-0 bottom-4 text-center text-sm font-semibold">Checking…</p>}
          </div>
        )}

        {tab === "search" && (
          <div className="mx-auto max-w-md">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pass ID, mobile or name" className="w-full rounded-md px-4 py-3 text-ink outline-none" autoFocus />
            <ul className="mt-3 space-y-2">
              {(q.trim().length >= 3 ? results : []).map((r) => (
                <li key={r.passId}>
                  <button onClick={() => verify({ passId: r.passId })} className="flex w-full items-center justify-between gap-2 rounded-md bg-white/10 px-4 py-3 text-left hover:bg-white/15">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.name}</span>
                      <span className="block text-xs text-teal-100/70">
                        {r.passId} · {r.mobile} {r.city && `· ${r.city}`}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${r.status !== "active" ? "bg-sindoor" : r.admittedCount >= r.members ? "bg-[#9A6A12] text-white" : "bg-teal-600"}`}>
                      {r.status !== "active" ? "Cancelled" : `${r.admittedCount}/${r.members}`}
                    </span>
                  </button>
                </li>
              ))}
              {q.trim().length >= 3 && results.length === 0 && <li className="text-center text-sm text-teal-100/60">No match</li>}
            </ul>
          </div>
        )}

        {recent.length > 0 && !outcome && (
          <div className="mx-auto mt-5 max-w-md">
            <p className="text-sm text-teal-100/70">Recent admissions on this phone</p>
            <ul className="mt-2 divide-y divide-white/10 rounded-md bg-white/5 text-sm">
              {recent.map((r, i) => (
                <li key={i} className="flex justify-between px-3 py-2">
                  <span className="truncate">{r.name} · {r.passId}</span>
                  <span className="shrink-0 text-teal-100/70">+{r.count} · {r.at}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </main>

      <footer className="bg-white px-4 py-3">
        <LogoStrip size={26} className="gap-x-5!" />
      </footer>

      {outcome && (
        <div className="fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:items-center" role="dialog" aria-modal="true" aria-label="Scan result">
          <div className="sheet-up w-full max-w-md overflow-hidden rounded-lg bg-white text-ink shadow-2xl">
            <div className={`${color} px-5 py-4 text-white`}>
              <p className="font-display text-2xl font-semibold">
                {outcome.kind === "valid" && "Valid pass"}
                {outcome.kind === "admitted" && `Admitted ${outcome.count}`}
                {outcome.kind === "already_admitted" && "Already entered"}
                {outcome.kind === "cancelled" && "Pass cancelled"}
                {outcome.kind === "error" && "Not valid"}
              </p>
              {outcome.kind === "error" && <p className="mt-1 font-semibold">{outcome.message}</p>}
            </div>
            {"pass" in outcome && outcome.pass && (
              <div className="space-y-3 px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xl font-semibold">{outcome.pass.name}</p>
                    <p className="text-sm text-teal-900/70">
                      {outcome.pass.passId} · {outcome.pass.mobile} {outcome.pass.city && `· ${outcome.pass.city}`}
                    </p>
                  </div>
                  {outcome.pass.zone && (
                    <span className="shrink-0 rounded-md px-3 py-2 text-center text-sm font-semibold text-white" style={{ background: outcome.pass.zone.color }}>
                      {outcome.pass.zone.name}
                      <span className="block text-[11px] font-semibold opacity-90">{outcome.pass.zone.gate}</span>
                    </span>
                  )}
                </div>
                <p className="rounded-md bg-cream px-3 py-2 text-sm font-semibold">
                  Members: {outcome.pass.members} · Entered: {outcome.pass.admittedCount} · Remaining: {outcome.pass.remaining}
                </p>
                {outcome.kind === "valid" && (
                  <div className="flex items-center gap-3">
                    <button aria-label="Admit fewer" onClick={() => setAdmitN((n) => Math.max(1, n - 1))} className="h-14 w-14 rounded-md border text-2xl font-semibold">−</button>
                    <button onClick={() => doAdmit(outcome.pass)} disabled={busy} className="h-14 flex-1 rounded-md btn-press bg-[#2F6B3F] text-lg font-semibold text-white disabled:opacity-60">
                      {busy ? "Saving…" : `Admit ${admitN} ${admitN === 1 ? "person" : "people"}`}
                    </button>
                    <button aria-label="Admit more" onClick={() => setAdmitN((n) => Math.min(outcome.pass.remaining, n + 1))} className="h-14 w-14 rounded-md border text-2xl font-semibold">+</button>
                  </div>
                )}
              </div>
            )}
            <div className="px-5 pb-5">
              <button onClick={next} className="h-14 w-full rounded-md bg-teal-800 text-lg font-semibold text-white" autoFocus>
                {outcome.kind === "valid" ? "Cancel" : "Scan next"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
