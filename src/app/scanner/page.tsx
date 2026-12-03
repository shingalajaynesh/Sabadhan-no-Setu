"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { LogoStrip } from "@/components/Brand";
import { LoginCard } from "@/components/LoginCard";
import { checkOffline, getQueue, rememberAdmitted, setPack, setQueue, type QueuedEntry } from "./offline";

/*
 * Gate scanner, built for 7–8k people across 10–20 phones.
 * - Decode: native BarcodeDetector where available (Android Chrome), else jsQR on a small centre crop.
 * - One request per scan (/api/scan/entry) that verifies AND admits. Valid passes need no tap: the green
 *   result closes itself and the camera is ready for the next person.
 * - If the network does not answer within 3.5 s, the phone verifies the signed QR itself, lets the person in,
 *   queues the entry and uploads it automatically when the network is back.
 */

interface PassView {
  passId: string;
  name: string;
  city: string;
  mobile: string;
  zone: { name: string; nameGu: string; gate: string; color: string } | null;
  admittedAt: string | null;
  admitGate: string;
}
type Outcome =
  | { kind: "admitted"; pass: PassView | null; offline?: boolean; name?: string }
  | { kind: "already"; pass: PassView | null; here?: boolean }
  | { kind: "cancelled"; pass: PassView | null }
  | { kind: "error"; message: string }
  | { kind: "confirm"; pass: SearchRow };
interface SearchRow {
  passId: string;
  name: string;
  city: string;
  mobile: string;
  admittedCount: number;
  status: string;
}

const NET_TIMEOUT_MS = 3500;
const AUTO_NEXT_MS = 1100;

function deviceId() {
  let id = localStorage.getItem("sns_device");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("sns_device", id);
  }
  return id;
}

let audioCtx: AudioContext | null = null;
function feedback(ok: boolean) {
  try {
    navigator.vibrate?.(ok ? 60 : [120, 80, 120]);
    audioCtx ??= new AudioContext();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.frequency.value = ok ? 980 : 220;
    g.gain.value = 0.12;
    o.connect(g).connect(audioCtx.destination);
    o.start();
    o.stop(audioCtx.currentTime + (ok ? 0.09 : 0.3));
  } catch {
    /* no audio */
  }
}

async function postJson(url: string, body: unknown, timeoutMs = NET_TIMEOUT_MS) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
    return { status: r.status, data: await r.json().catch(() => null) };
  } finally {
    clearTimeout(t);
  }
}

const time = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "");

type Detector = { detect: (src: CanvasImageSource) => Promise<Array<{ rawValue: string }>> };

export default function ScannerPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [gate, setGate] = useState("");
  const [tab, setTab] = useState<"scan" | "search">("scan");
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [camErr, setCamErr] = useState("");
  const [online, setOnline] = useState(true);
  const [queued, setQueued] = useState(0);
  const [conflicts, setConflicts] = useState(0);
  const [stats, setStats] = useState<{ passes: number; inside: number } | null>(null);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchRow[]>([]);
  const [recent, setRecent] = useState<Array<{ name: string; passId: string; at: string; offline?: boolean }>>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pausedRef = useRef(false);
  const lastRef = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const autoNextRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const gateRef = useRef("");
  useEffect(() => {
    gateRef.current = gate;
  }, [gate]);

  /* ---------- session, offline pack, stats ---------- */
  const checkSession = useCallback(async () => {
    const r = await fetch("/api/auth/me").then((x) => x.json()).catch(() => null);
    setAuthed(Boolean(r?.session));
    setGate(r?.session?.label || localStorage.getItem("sns_gate") || "");
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    checkSession();
  }, [checkSession]);

  const refreshPack = useCallback(async () => {
    const r = await fetch("/api/scan/offline-pack").then((x) => x.json()).catch(() => null);
    if (r?.ok) setPack({ eventId: r.eventId, publicKey: r.publicKey, cancelled: r.cancelled, at: r.at });
  }, []);
  const loadStats = useCallback(async () => {
    const r = await fetch("/api/scan/stats").then((x) => x.json()).catch(() => null);
    if (r?.ok) setStats(r.stats);
  }, []);

  /* ---------- offline queue sync ---------- */
  const syncQueue = useCallback(async () => {
    const queue = getQueue();
    setQueued(queue.length);
    if (!queue.length) return;
    try {
      const r = await postJson("/api/scan/sync", { deviceId: deviceId(), gate: gateRef.current, items: queue.slice(0, 200) }, 10000);
      if (r.status !== 200 || !r.data?.ok) return;
      const done = new Set<string>(r.data.results.map((x: { requestId: string }) => x.requestId));
      const dupes = r.data.results.filter((x: { result: string }) => x.result === "offline_duplicate").length;
      if (dupes) setConflicts((c) => c + dupes);
      const rest = getQueue().filter((e) => !done.has(e.requestId));
      setQueue(rest);
      setQueued(rest.length);
      setOnline(true);
    } catch {
      setOnline(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    // first load runs in a microtask so no state is set synchronously inside the effect
    void Promise.resolve().then(() => {
      refreshPack();
      loadStats();
      syncQueue();
    });
    const a = setInterval(loadStats, 15000);
    const b = setInterval(syncQueue, 5000);
    const c = setInterval(refreshPack, 120000);
    const goOnline = () => {
      setOnline(true);
      syncQueue();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      clearInterval(a);
      clearInterval(b);
      clearInterval(c);
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [authed, refreshPack, loadStats, syncQueue]);

  /* ---------- result handling ---------- */
  const resume = useCallback(() => {
    if (autoNextRef.current) clearTimeout(autoNextRef.current);
    autoNextRef.current = null;
    setOutcome(null);
    pausedRef.current = false;
  }, []);

  const show = useCallback(
    (o: Outcome) => {
      setOutcome(o);
      if (o.kind === "admitted") {
        feedback(true);
        const name = o.pass?.name || o.name || "";
        const passId = o.pass?.passId || "";
        if (passId) rememberAdmitted(passId);
        setRecent((x) => [{ name, passId, at: new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), offline: o.offline }, ...x].slice(0, 15));
        autoNextRef.current = setTimeout(resume, AUTO_NEXT_MS);
      } else if (o.kind !== "confirm") {
        feedback(false);
      }
    },
    [resume]
  );

  const admitOffline = useCallback(
    async (qr: string): Promise<Outcome> => {
      const c = await checkOffline(qr);
      if (!c.ok) {
        if (c.reason === "already_here") return { kind: "already", pass: null, here: true };
        if (c.reason === "cancelled") return { kind: "cancelled", pass: null };
        if (c.reason === "not_ready") return { kind: "error", message: "No internet, and offline mode isn't ready on this phone. Use another phone or wait for the network." };
        return { kind: "error", message: c.reason === "signature" ? "Fake or edited QR." : c.reason === "wrong_event" ? "Pass is for a different event." : "Not a Sambandho no Setu pass." };
      }
      const item: QueuedEntry = { qr, passId: c.passId, requestId: crypto.randomUUID(), at: new Date().toISOString() };
      const queue = [...getQueue(), item];
      setQueue(queue);
      setQueued(queue.length);
      return { kind: "admitted", pass: null, offline: true, name: c.passId };
    },
    []
  );

  const handleQr = useCallback(
    async (qr: string) => {
      pausedRef.current = true;
      setBusy(true);
      let o: Outcome;
      try {
        const r = await postJson("/api/scan/entry", { qr, requestId: crypto.randomUUID(), deviceId: deviceId(), gate: gateRef.current });
        if (r.status === 401) {
          setAuthed(false);
          setBusy(false);
          return;
        }
        setOnline(true);
        const d = r.data || {};
        if (d.result === "admitted") o = { kind: "admitted", pass: d.pass };
        else if (d.result === "already_admitted") o = { kind: "already", pass: d.pass };
        else if (d.result === "cancelled") o = { kind: "cancelled", pass: d.pass };
        else if (d.result === "not_found") o = { kind: "error", message: "Pass not found." };
        else o = { kind: "error", message: d.error || "Not a valid pass." };
      } catch {
        // timeout or no network: decide on the phone
        setOnline(false);
        o = await admitOffline(qr);
      }
      setBusy(false);
      show(o);
    },
    [admitOffline, show]
  );

  const admitManual = useCallback(
    async (row: SearchRow) => {
      setBusy(true);
      try {
        const r = await postJson("/api/scan/entry", { passId: row.passId, requestId: crypto.randomUUID(), deviceId: deviceId(), gate: gateRef.current });
        const d = r.data || {};
        setBusy(false);
        if (d.result === "admitted") show({ kind: "admitted", pass: d.pass });
        else if (d.result === "already_admitted") show({ kind: "already", pass: d.pass });
        else if (d.result === "cancelled") show({ kind: "cancelled", pass: d.pass });
        else show({ kind: "error", message: d.error || "Pass not found." });
      } catch {
        setBusy(false);
        show({ kind: "error", message: "No internet. Manual entry needs the network; scan the QR instead." });
      }
    },
    [show]
  );

  /* ---------- camera + decode loop ---------- */
  useEffect(() => {
    if (!authed || tab !== "scan") return;
    let raf = 0;
    let stopped = false;
    let last = 0;
    let decoding = false;
    let stream: MediaStream | null = null;
    let detector: Detector | null = null;
    const BD = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (BD) {
      try {
        detector = new BD({ formats: ["qr_code"] });
      } catch {
        detector = null;
      }
    }

    const onCode = (text: string) => {
      const now = Date.now();
      if (text === lastRef.current.text && now - lastRef.current.at < 2500) return; // same QR still in view
      lastRef.current = { text, at: now };
      handleQr(text);
    };

    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
          audio: false,
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const v = videoRef.current!;
        v.srcObject = stream;
        await v.play();
        setCamErr("");
        const c = canvasRef.current!;
        const ctx = c.getContext("2d", { willReadFrequently: true })!;
        const tick = async (t: number) => {
          if (stopped) return;
          raf = requestAnimationFrame(tick);
          if (pausedRef.current || decoding || v.readyState < 2 || t - last < (detector ? 60 : 110)) return;
          last = t;
          decoding = true;
          try {
            if (detector) {
              const codes = await detector.detect(v);
              if (codes[0]?.rawValue) onCode(codes[0].rawValue);
            } else {
              // centre crop, downscaled to 400px: fast enough for jsQR on older iPhones
              const side = Math.min(v.videoWidth, v.videoHeight) * 0.8;
              const s = 400;
              c.width = s;
              c.height = s;
              ctx.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, s, s);
              const code = jsQR(ctx.getImageData(0, 0, s, s).data, s, s, { inversionAttempts: "dontInvert" });
              if (code?.data) onCode(code.data);
            }
          } catch {
            detector = null; // fall back to jsQR if the native detector misbehaves
          } finally {
            decoding = false;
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
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [authed, tab, handleQr]);

  /* ---------- manual search ---------- */
  useEffect(() => {
    if (tab !== "search" || q.trim().length < 3) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/scan/search?q=${encodeURIComponent(q.trim())}`).then((x) => x.json()).catch(() => null);
      if (r?.ok) setResults(r.results);
    }, 300);
    return () => clearTimeout(t);
  }, [q, tab]);

  if (authed === null) return <div className="min-h-dvh bg-teal-950" />;
  if (!authed) return <LoginCard role="scanner" onDone={checkSession} />;

  const tone =
    outcome?.kind === "admitted" ? "bg-[#2F6B3F]" : outcome?.kind === "already" ? "bg-[#9A6A12]" : outcome?.kind === "confirm" ? "bg-teal-800" : outcome ? "bg-sindoor" : "";
  const p = outcome && "pass" in outcome && outcome.kind !== "confirm" ? outcome.pass : null;

  return (
    <div className="flex min-h-dvh flex-col bg-teal-950 pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white">
      <header className="flex items-center justify-between gap-2 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/yuva-sanskruti-trust.png" alt="" width={34} height={34} className="shrink-0 rounded-full bg-white" />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold">સંબંધોનો સેતુ · Gate</p>
            <p className="flex items-center gap-1.5 truncate text-xs text-teal-100/70">
              <span className={`inline-block h-2 w-2 rounded-full ${online ? "bg-[#6FCF97]" : "bg-[#E0B04A]"}`} />
              {online ? "Online" : "Offline mode"}
              {queued > 0 && ` · ${queued} to upload`}
              {gate && ` · ${gate}`}
            </p>
          </div>
        </div>
        {stats && (
          <div className="text-right">
            <p className="text-lg font-semibold tabular-nums">{stats.inside.toLocaleString("en-IN")}</p>
            <p className="text-xs text-teal-100/70">of {stats.passes.toLocaleString("en-IN")} inside</p>
          </div>
        )}
      </header>

      {conflicts > 0 && (
        <p className="mx-4 mb-2 rounded-md bg-[#9A6A12] px-3 py-2 text-sm">
          {conflicts} offline entr{conflicts === 1 ? "y was" : "ies were"} already used at another gate. Organisers can see them in the Gate Log.
        </p>
      )}

      <div className="mx-4 grid grid-cols-2 rounded-md bg-white/10 p-1 text-sm font-semibold">
        {(["scan", "search"] as const).map((t) => (
          <button
            key={t}
            onClick={() => {
              setTab(t);
              resume();
            }}
            className={`rounded-md py-2.5 ${tab === t ? "bg-white text-teal-900" : "text-white/80"}`}
          >
            {t === "scan" ? "Scan QR" : "Search"}
          </button>
        ))}
      </div>

      <main className="flex-1 px-4 py-4">
        {tab === "scan" && (
          <div className="relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
            <canvas ref={canvasRef} className="hidden" />
            <div className="pointer-events-none absolute inset-[10%] rounded-md border-4 border-gold-400/80" />
            {camErr && <p className="absolute inset-x-4 bottom-4 rounded-md bg-sindoor p-3 text-center text-sm font-semibold">{camErr}</p>}
            {busy && <p className="absolute inset-x-0 bottom-4 text-center text-sm font-semibold">Checking…</p>}
          </div>
        )}

        {tab === "search" && (
          <div className="mx-auto max-w-md">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pass ID, mobile or name" className="w-full rounded-md px-4 py-3 text-ink outline-none" autoFocus />
            <ul className="mt-3 space-y-2">
              {(q.trim().length >= 3 ? results : []).map((r) => (
                <li key={r.passId}>
                  <button onClick={() => show({ kind: "confirm", pass: r })} className="flex w-full items-center justify-between gap-2 rounded-md bg-white/10 px-4 py-3 text-left hover:bg-white/15">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{r.name}</span>
                      <span className="block text-xs text-teal-100/70">
                        {r.passId} · {r.mobile} {r.city && `· ${r.city}`}
                      </span>
                    </span>
                    <span className={`shrink-0 rounded px-2 py-1 text-xs font-semibold ${r.status !== "active" ? "bg-sindoor" : r.admittedCount > 0 ? "bg-[#9A6A12]" : "bg-teal-600"}`}>
                      {r.status !== "active" ? "Cancelled" : r.admittedCount > 0 ? "Entered" : "Not entered"}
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
            <p className="text-sm text-teal-100/70">Let in on this phone</p>
            <ul className="mt-2 divide-y divide-white/10 rounded-md bg-white/5 text-sm">
              {recent.map((r, i) => (
                <li key={i} className="flex justify-between gap-3 px-3 py-2">
                  <span className="truncate">{r.name}</span>
                  <span className="shrink-0 text-teal-100/70">
                    {r.offline ? "offline · " : ""}
                    {r.at}
                  </span>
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
        <div className="fade-in fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:items-center" role="dialog" aria-modal="true" aria-label="Scan result" onClick={outcome.kind === "admitted" ? resume : undefined}>
          <div className="sheet-up w-full max-w-md overflow-hidden rounded-lg bg-white text-ink shadow-2xl">
            <div className={`${tone} px-5 py-5 text-white`}>
              <p className="font-display text-3xl font-semibold">
                {outcome.kind === "admitted" && (outcome.offline ? "Entry allowed (offline)" : "Entry allowed")}
                {outcome.kind === "already" && "Already entered"}
                {outcome.kind === "cancelled" && "Pass cancelled"}
                {outcome.kind === "error" && "Not valid"}
                {outcome.kind === "confirm" && "Check and allow"}
              </p>
              {outcome.kind === "error" && <p className="mt-1 font-semibold">{outcome.message}</p>}
              {outcome.kind === "already" && (
                <p className="mt-1 font-semibold">
                  {outcome.here ? "This phone already let this pass in." : `At ${time(p?.admittedAt ?? null)}${p?.admitGate ? ` · ${p.admitGate}` : ""}`}
                </p>
              )}
            </div>

            {(p || outcome.kind === "confirm" || (outcome.kind === "admitted" && outcome.offline)) && (
              <div className="px-5 py-4">
                {outcome.kind === "confirm" ? (
                  <>
                    <p className="truncate text-xl font-semibold">{outcome.pass.name}</p>
                    <p className="text-sm text-muted">
                      {outcome.pass.passId} · {outcome.pass.mobile} {outcome.pass.city && `· ${outcome.pass.city}`}
                    </p>
                  </>
                ) : p ? (
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xl font-semibold">{p.name}</p>
                      <p className="text-sm text-muted">
                        {p.passId} · {p.mobile} {p.city && `· ${p.city}`}
                      </p>
                    </div>
                    {p.zone && (
                      <span className="shrink-0 rounded-md px-3 py-2 text-center text-sm font-semibold text-white" style={{ background: p.zone.color }}>
                        {p.zone.name}
                        <span className="block text-[11px] opacity-90">{p.zone.gate}</span>
                      </span>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-muted">Pass {outcome.kind === "admitted" ? outcome.name : ""}. Will upload when the network is back.</p>
                )}
              </div>
            )}

            <div className="space-y-2 px-5 pb-5">
              {outcome.kind === "confirm" && outcome.pass.status === "active" && outcome.pass.admittedCount === 0 && (
                <button onClick={() => admitManual(outcome.pass)} disabled={busy} className="btn-press h-16 w-full rounded-md bg-[#2F6B3F] text-xl font-semibold text-white disabled:opacity-60">
                  {busy ? "Saving…" : "Allow entry"}
                </button>
              )}
              {outcome.kind !== "admitted" && (
                <button onClick={resume} className="h-14 w-full rounded-md bg-teal-800 text-lg font-semibold text-white" autoFocus>
                  {outcome.kind === "confirm" ? "Back" : "Scan next"}
                </button>
              )}
              {outcome.kind === "admitted" && <p className="text-center text-sm text-muted">Next scan in a moment… (tap to continue)</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
