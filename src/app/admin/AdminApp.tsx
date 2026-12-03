"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LogoStrip } from "@/components/Brand";
import { LoginCard } from "@/components/LoginCard";
import { StadiumMap } from "@/components/StadiumMap";
import type { ZoneView } from "@/lib/zones";
import type { AdminSummary } from "@/lib/server/summary";

type Tab = "dashboard" | "registrations" | "links" | "zones" | "gates";
type Drill = { zone?: string; checkin?: string; status?: string };

async function api<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T & { ok: boolean; error?: string }> {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } }).catch(() => null);
  if (!r) return { ok: false, error: "Network error" } as T & { ok: boolean; error?: string };
  return r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
}

/**
 * Last answer for every admin URL, kept for the whole visit. A tab that was seen before opens
 * instantly with these numbers and refreshes quietly behind them.
 */
const cache = new Map<string, unknown>();
async function cachedApi<T>(url: string): Promise<T & { ok: boolean; error?: string }> {
  const r = await api<T>(url);
  if (r.ok) cache.set(url, r);
  return r;
}
const fromCache = <T,>(url: string) => cache.get(url) as (T & { ok: boolean }) | undefined;
/** Runs fn every `ms` while the page is on screen, and once more when the person comes back to it. */
function useWhileVisible(fn: () => void, ms: number) {
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && fn(), ms);
    const back = () => document.visibilityState === "visible" && fn();
    document.addEventListener("visibilitychange", back);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", back);
    };
  }, [fn, ms]);
}
const REG_DEFAULT = `/api/admin/registrations?${new URLSearchParams({ q: "", zone: "", status: "", checkin: "", page: "1" })}`;

const n = (x: number) => x.toLocaleString("en-IN");
const card = "rounded-[10px] border border-line bg-white p-5";
const panel = "rounded-[10px] border border-line bg-white";
const panelHead = "flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6";
const h2 = "font-display text-xl font-bold text-teal-900";
const inputCls = "h-11 rounded-md border border-[#CFD6D6] bg-white px-3 text-base outline-none focus:border-teal-800 focus:ring-1 focus:ring-teal-800";
const EVENT_START = new Date("2026-12-17T19:30:00+05:30").getTime();

const TABS: { id: Tab; label: string; short: string; sub: string }[] = [
  { id: "dashboard", label: "Overview", short: "Overview", sub: "Live numbers. Refreshes every 20 seconds." },
  { id: "registrations", label: "Registrations", short: "Passes", sub: "Search, open or cancel a pass." },
  { id: "links", label: "Free links", short: "Links", sub: "Invitation links with a fixed zone and quota." },
  { id: "zones", label: "Zones", short: "Zones", sub: "Name, gate and capacity of the four zones." },
  { id: "gates", label: "Gate log", short: "Gates", sub: "Every scan at every gate, newest first." },
];

export function AdminApp({ initialAuthed, initialSummary }: { initialAuthed: boolean; initialSummary: AdminSummary | null }) {
  const [authed, setAuthed] = useState<boolean | null>(initialAuthed);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [drill, setDrill] = useState<Drill>({});

  const check = useCallback(async () => {
    const r = await api<{ session: { role: string } | null }>("/api/auth/me");
    setAuthed(r.session?.role === "admin");
  }, []);

  if (authed === null) return <div className="min-h-dvh bg-white" />;
  if (!authed) return <LoginCard role="admin" onDone={check} />;

  const go = (t: Tab, d: Drill = {}) => {
    setDrill(d);
    setTab(t);
    window.scrollTo({ top: 0 });
  };
  const logout = async () => {
    await api("/api/auth/logout", { method: "POST" });
    cache.clear();
    setAuthed(false);
  };
  const cur = TABS.find((t) => t.id === tab)!;

  return (
    <div className="min-h-dvh bg-cream">
      {/* Top bar with the tabs right under it, on every screen size */}
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-4 px-4 sm:h-16 sm:px-6 lg:px-10">
          <div className="min-w-0 leading-tight">
            <p className="truncate font-display text-lg font-bold text-teal-900 sm:text-xl">સંબંધોનો સેતુ</p>
            <p className="hidden text-sm text-muted sm:block">Admin · 17 Dec 2026</p>
          </div>
          <LogoStrip size={28} className="hidden gap-x-7! lg:flex" />
          <div className="flex shrink-0 items-center text-sm font-medium text-muted sm:text-[15px]">
            <a href="/scanner" target="_blank" className="px-2.5 py-2.5 transition-colors hover:text-ink sm:px-3">
              Scanner
            </a>
            <a href="/api/admin/export" className="px-2.5 py-2.5 transition-colors hover:text-ink sm:px-3">
              <span className="sm:hidden">CSV</span>
              <span className="hidden sm:inline">Export CSV</span>
            </a>
            <button onClick={logout} className="py-2.5 pl-2.5 transition-colors hover:text-sindoor sm:pl-3">
              Log out
            </button>
          </div>
        </div>
        <nav aria-label="Admin" className="mx-auto max-w-[1200px] sm:px-2 lg:px-6">
          <ul className="grid grid-cols-5 sm:flex sm:gap-1">
            {TABS.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => go(t.id)}
                  aria-current={tab === t.id ? "page" : undefined}
                  className={`relative h-11 w-full text-[13px] font-medium transition-colors sm:h-12 sm:px-4 sm:text-[15px] ${tab === t.id ? "text-teal-900" : "text-muted hover:text-ink"}`}
                >
                  <span className="sm:hidden">{t.short}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                  <span className={`absolute inset-x-2 bottom-0 h-[3px] rounded-t-sm bg-teal-900 transition-opacity sm:inset-x-4 ${tab === t.id ? "opacity-100" : "opacity-0"}`} />
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-10 lg:py-9 lg:pb-12">
        <div className="mb-6">
          <h1 className="font-display text-[26px] font-bold leading-tight text-teal-900 sm:text-[30px]">{cur.label}</h1>
          <p className="mt-1 text-[15px] text-muted">{cur.sub}</p>
        </div>
        {tab === "dashboard" && <Dashboard go={go} initial={initialSummary} />}
        {tab === "registrations" && <Registrations key={JSON.stringify(drill)} initial={drill} />}
        {tab === "links" && <Links />}
        {tab === "zones" && <Zones />}
        {tab === "gates" && <Gates />}
        <div className="mt-12 border-t border-line pt-6">
          <LogoStrip size={30} />
        </div>
      </main>

    </div>
  );
}

/* ---------------- Overview ---------------- */
type Summary = AdminSummary;

function timeAgo(iso: string, now: number) {
  const m = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
}

function Bar({ parts, label, tall = false }: { parts: { pct: number; color: string; opacity?: number }[]; label: string; tall?: boolean }) {
  return (
    <div className={`flex w-full overflow-hidden rounded-full bg-teal-50 ${tall ? "h-3" : "h-2"}`} role="img" aria-label={label}>
      {parts.map((p, i) => (
        <div key={i} className="bar-grow h-full" style={{ width: `${Math.max(0, Math.min(100, p.pct))}%`, background: p.color, opacity: p.opacity ?? 1 }} />
      ))}
    </div>
  );
}

const SUMMARY = "/api/admin/summary";

function Dashboard({ go, initial }: { go: (t: Tab, d?: Drill) => void; initial: Summary | null }) {
  // Numbers the server put in the page, or the last ones seen this visit: no empty screen.
  const [s, setS] = useState<Summary | null>(() => fromCache<Summary>(SUMMARY) ?? initial);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const r = await cachedApi<Summary>(SUMMARY);
    if (r.ok) {
      setS(r);
      setErr("");
    } else setErr(r.error || "Failed to load");
  }, []);
  const hadData = useRef(s !== null);
  useEffect(() => {
    if (initial && !cache.has(SUMMARY)) cache.set(SUMMARY, { ok: true, ...initial });
    if (!hadData.current) load();
    // Warm the other tabs in the background so they open straight away.
    const warm = setTimeout(() => {
      for (const u of ["/api/admin/zones", "/api/admin/links", REG_DEFAULT, "/api/admin/scans"]) if (!cache.has(u)) cachedApi(u);
    }, 600);
    return () => clearTimeout(warm);
  }, [load, initial]);
  useWhileVisible(load, 20000);

  if (err && !s) return <p className="rounded-md border border-sindoor/30 bg-white p-4 text-sindoor">{err}</p>;
  if (!s)
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="h-64 rounded-[10px] border border-line bg-white" />
        <div className="h-80 rounded-[10px] border border-line bg-white" />
      </div>
    );

  const t = s.totals;
  const fill = t.capacity ? Math.round((t.people / t.capacity) * 100) : 0;
  // "now" = time of the last successful refresh, so render stays pure
  const daysLeft = Math.max(0, Math.ceil((EVENT_START - s.at) / 86400000));
  const status =
    fill >= 100
      ? { text: "Housefull", cls: "bg-sindoor/10 text-sindoor" }
      : fill >= 85
        ? { text: "Few seats left", cls: "bg-gold-100 text-gold-600" }
        : { text: "Registration open", cls: "bg-teal-50 text-teal-800" };
  const maxDay = Math.max(1, ...s.byDay.map((d) => d.people));
  const zoneName = (id: string) => s.zones.find((z) => z.id === id)?.name || id;

  const stats: { label: string; value: string; note: string; onClick: () => void }[] = [
    { label: "Last 24 hours", value: n(t.last24Passes), note: `${n(t.cancelled)} cancelled in all`, onClick: () => go("registrations") },
    {
      label: "Checked in",
      value: n(t.inside),
      note: t.people ? `${Math.round((t.inside / t.people) * 100)}% of registered` : "Gates not open yet",
      onClick: () => go("registrations", { checkin: "in" }),
    },
    { label: "Seats left", value: n(Math.max(0, t.capacity - t.people)), note: "in all four zones", onClick: () => go("zones") },
  ];

  return (
    <div className="space-y-6">
      {/* Headline: registered against capacity, with the event panel beside it */}
      <section className="grid overflow-hidden rounded-[10px] border border-line bg-white lg:grid-cols-[8fr_4fr]">
        <div className="p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className={`rounded px-2 py-0.5 text-sm font-medium ${status.cls}`}>{status.text}</span>
            <span className="text-sm text-muted tabular-nums">
              Updated {new Date(s.at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Asia/Kolkata" })}
            </span>
          </div>
          <button onClick={() => go("registrations", { status: "active" })} className="mt-5 block text-left">
            <span className="block font-display text-[52px] font-bold leading-none text-ink tabular-nums sm:text-[64px]">{n(t.people)}</span>
            <span className="mt-2 block text-[15px] text-muted">
              registered of {n(t.capacity)} seats, {fill}% full
            </span>
          </button>
          <div className="mt-5">
            <Bar
              tall
              parts={s.zones.map((z) => ({ pct: t.capacity ? (z.people / t.capacity) * 100 : 0, color: z.color }))}
              label={`Overall fill ${fill}%`}
            />
            <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              {s.zones.map((z) => (
                <li key={z.id} className="flex items-center gap-1.5 tabular-nums">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: z.color }} />
                  {z.name} {n(z.people)}
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-7 grid grid-cols-3 border-t border-line pt-5">
            {stats.map((k, i) => (
              <button key={k.label} onClick={k.onClick} className={`btn-press min-w-0 text-left ${i > 0 ? "border-l border-line pl-3 sm:pl-6" : "pr-3"}`}>
                <span className="block text-sm text-muted">{k.label}</span>
                <span className="mt-1 block font-display text-2xl font-bold leading-tight text-ink tabular-nums sm:text-[28px]">{k.value}</span>
                <span className="mt-0.5 hidden text-xs text-muted sm:block">{k.note}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col justify-between gap-6 bg-teal-900 p-5 text-white sm:p-7">
          <div>
            <p className="font-display text-[52px] font-bold leading-none tabular-nums">{daysLeft}</p>
            <p className="mt-2 text-teal-100/85">{daysLeft === 0 ? "Event day" : daysLeft === 1 ? "day to go" : "days to go"}</p>
          </div>
          <div className="text-[15px] leading-6">
            <p className="font-semibold text-gold-400">Thursday, 17 December 2026</p>
            <p className="text-teal-100/85">7:30 to 10:00 PM, Indoor Stadium, Surat</p>
          </div>
          <button onClick={() => go("links")} className="self-start border-b border-white/30 pb-0.5 text-sm text-teal-100 transition-colors hover:border-white hover:text-white">
            {n(t.activeLinks)} active free {t.activeLinks === 1 ? "link" : "links"}
          </button>
        </div>
      </section>

      {/* Zones */}
      <section className={panel}>
        <div className={panelHead}>
          <h2 className={h2}>Zones</h2>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ink" /> Inside
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ink/30" /> Registered
            </span>
          </div>
        </div>
        <div className="grid lg:grid-cols-[7fr_5fr]">
          <ul className="divide-y divide-line">
            {s.zones.map((z) => {
              const regPct = z.capacity ? (z.people / z.capacity) * 100 : 0;
              const inPct = z.capacity ? (z.inside / z.capacity) * 100 : 0;
              return (
                <li key={z.id}>
                  <button onClick={() => go("registrations", { zone: z.id })} className="block w-full px-5 py-4 text-left transition-colors hover:bg-cream/70 sm:px-6">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="flex min-w-0 items-center gap-2">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: z.color }} />
                        <span className="truncate font-semibold text-ink">{z.name}</span>
                        <span className="shrink-0 text-sm text-muted">{z.gate}</span>
                      </p>
                      <p className="shrink-0 font-display text-xl font-bold text-ink tabular-nums">{Math.round(regPct)}%</p>
                    </div>
                    <div className="mt-2.5">
                      <Bar
                        parts={[
                          { pct: inPct, color: z.color },
                          { pct: regPct - inPct, color: z.color, opacity: 0.35 },
                        ]}
                        label={`${z.name}: ${n(z.people)} registered, ${n(z.inside)} inside, capacity ${n(z.capacity)}`}
                      />
                    </div>
                    <p className="mt-2 flex flex-wrap gap-x-5 gap-y-0.5 text-sm text-muted tabular-nums">
                      <span>
                        <b className="font-semibold text-ink">{n(z.people)}</b> of {n(z.capacity)}
                      </span>
                      <span>
                        <b className="font-semibold text-ink">{n(z.inside)}</b> inside
                      </span>
                      <span>
                        <b className="font-semibold text-ink">{n(Math.max(0, z.capacity - z.people))}</b> left
                      </span>
                      {!z.publicOpen && <span className="text-gold-600">Invite only</span>}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="border-t border-line p-5 sm:p-6 lg:border-l lg:border-t-0">
            <StadiumMap zones={s.zones} readOnly adminView showSeats />
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[7fr_5fr]">
        {/* Recent registrations */}
        <section className={panel}>
          <div className={panelHead}>
            <h2 className={h2}>Latest registrations</h2>
            <button onClick={() => go("registrations")} className="text-sm font-medium text-teal-800 hover:underline">
              View all
            </button>
          </div>
          <ul className="divide-y divide-line px-5 sm:px-6">
            {s.recent.map((r) => (
              <li key={r.passId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`truncate font-medium ${r.status !== "active" ? "text-muted line-through" : "text-ink"}`}>{r.name}</p>
                  <p className="truncate text-sm text-muted">
                    <span className="font-mono">{r.passId}</span>, {zoneName(r.zoneId)}
                    {r.source !== "public" ? `, ${r.source}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-sm text-muted">{timeAgo(r.createdAt, s.at)}</span>
              </li>
            ))}
            {s.recent.length === 0 && <li className="py-8 text-center text-muted">No registrations yet</li>}
          </ul>
        </section>

        <div className="space-y-6">
          {/* Daily trend */}
          <section className={panel}>
            <div className={panelHead}>
              <h2 className={h2}>Per day</h2>
              <span className="text-sm text-muted tabular-nums">{n(t.last24Passes)} in last 24 hr</span>
            </div>
            <div className="px-5 pb-5 pt-5 sm:px-6">
              <div className="flex h-32 items-end gap-1 border-b border-line">
                {s.byDay.map((d) => (
                  <div key={d._id} className="flex h-full flex-1 items-end" title={`${d._id}: ${d.people} registered`}>
                    <div className="w-full rounded-t-sm bg-teal-700 transition-[height] duration-700" style={{ height: `${Math.max(3, (d.people / maxDay) * 100)}%` }} />
                  </div>
                ))}
                {s.byDay.length === 0 && <p className="m-auto text-sm text-muted">No data yet</p>}
              </div>
              {s.byDay.length > 0 && (
                <div className="mt-1.5 flex justify-between text-xs text-muted">
                  <span>{s.byDay[0]._id}</span>
                  <span>{s.byDay[s.byDay.length - 1]._id}</span>
                </div>
              )}
            </div>
          </section>

          {/* Sources */}
          <section className={panel}>
            <div className={panelHead}>
              <h2 className={h2}>Where they came from</h2>
            </div>
            <ul className="space-y-4 px-5 py-5 sm:px-6">
              {s.bySource.map((b) => {
                const pct = t.people ? (b.people / t.people) * 100 : 0;
                return (
                  <li key={b._id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-ink">{b._id === "public" ? "Public registration" : b._id}</span>
                      <span className="shrink-0 text-muted tabular-nums">{n(b.passes)}</span>
                    </div>
                    <div className="mt-1.5">
                      <Bar parts={[{ pct, color: "#2B6670" }]} label={`${b._id}: ${Math.round(pct)}%`} />
                    </div>
                  </li>
                );
              })}
              {s.bySource.length === 0 && <li className="py-3 text-center text-sm text-muted">No registrations yet</li>}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Registrations ---------------- */
interface Row {
  passId: string;
  token: string;
  name: string;
  mobile: string;
  city: string;
  zoneId: string;
  source: string;
  status: string;
  admittedCount: number;
  createdAt: string;
}

function Registrations({ initial }: { initial: Drill }) {
  const [zones, setZones] = useState<ZoneView[]>(() => fromCache<{ zones: ZoneView[] }>("/api/admin/zones")?.zones ?? []);
  const [q, setQ] = useState("");
  const [zone, setZone] = useState(initial.zone || "");
  const [status, setStatus] = useState(initial.status || "");
  const [checkin, setCheckin] = useState(initial.checkin || "");
  const [page, setPage] = useState(1);
  const url = `/api/admin/registrations?${new URLSearchParams({ q, zone, status, checkin, page: String(page) })}`;
  type Page = { rows: Row[]; total: number; pages: number };
  const [data, setData] = useState<Page | null>(() => fromCache<Page>(url) ?? null);

  useEffect(() => {
    cachedApi<{ zones: ZoneView[] }>("/api/admin/zones").then((r) => r.ok && setZones(r.zones));
  }, []);
  const load = useCallback(async () => {
    const hit = fromCache<Page>(url);
    if (hit) setData(hit);
    const r = await cachedApi<Page>(url);
    if (r.ok) setData(r);
  }, [url]);
  useEffect(() => {
    // Wait for typing to pause before searching; filters and paging load straight away.
    const t = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  async function toggle(r: Row) {
    const next = r.status === "active" ? "cancelled" : "active";
    if (next === "cancelled" && !confirm(`Cancel pass ${r.passId} for ${r.name}? The seat will be released and the QR will stop working.`)) return;
    const res = await api(`/api/admin/registrations/${r.passId}`, { method: "PATCH", body: JSON.stringify({ status: next }) });
    if (!res.ok) alert(res.error);
    load();
  }
  const zoneOf = (id: string) => zones.find((z) => z.id === id);
  const when = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const filterChanged = (fn: () => void) => {
    fn();
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto_auto]">
        <input type="search" value={q} onChange={(e) => filterChanged(() => setQ(e.target.value))} placeholder="Search name, mobile, pass ID, city" className={inputCls} />
        <div className="grid grid-cols-2 gap-2 sm:contents">
          <select value={zone} onChange={(e) => filterChanged(() => setZone(e.target.value))} className={`${inputCls} col-span-2 sm:col-span-1`} aria-label="Zone">
            <option value="">All zones</option>
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
          <select value={status} onChange={(e) => filterChanged(() => setStatus(e.target.value))} className={inputCls} aria-label="Status">
            <option value="">Any status</option>
            <option value="active">Active</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <select value={checkin} onChange={(e) => filterChanged(() => setCheckin(e.target.value))} className={inputCls} aria-label="Check-in">
            <option value="">Any check-in</option>
            <option value="in">Checked in</option>
            <option value="out">Not yet</option>
          </select>
        </div>
      </div>
      <p className="text-sm text-muted">{data ? `${n(data.total)} registrations` : "Loading…"}</p>

      {/* Phone: cards */}
      <ul className="space-y-2 md:hidden">
        {data?.rows.map((r) => {
          const z = zoneOf(r.zoneId);
          const off = r.status !== "active";
          return (
            <li key={r.passId} className="rounded-[10px] border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className={`truncate font-semibold ${off ? "text-muted line-through" : "text-ink"}`}>{r.name}</p>
                  <p className="text-sm text-muted">
                    <a href={`tel:+91${r.mobile}`} className="underline-offset-2 hover:underline">
                      {r.mobile}
                    </a>
                    {r.city && ` · ${r.city}`}
                  </p>
                </div>
                <a href={`/pass/${r.token}`} target="_blank" className="shrink-0 font-mono text-sm text-teal-800 underline">
                  {r.passId}
                </a>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: z?.color }} />
                  {z?.name || r.zoneId}
                </span>
                <span>{r.admittedCount > 0 ? "Checked in" : "Not checked in"}</span>
                {r.source !== "public" && <span>{r.source}</span>}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-xs text-muted">
                <span>{when(r.createdAt)}</span>
                <button onClick={() => toggle(r)} className={`rounded-md px-3 py-1.5 font-medium ${off ? "text-teal-800 hover:bg-teal-50" : "text-sindoor hover:bg-sindoor/10"}`}>
                  {off ? "Restore" : "Cancel pass"}
                </button>
              </div>
            </li>
          );
        })}
        {data && data.rows.length === 0 && <li className="rounded-[10px] border border-line bg-white p-8 text-center text-muted">No registrations match.</li>}
      </ul>

      {/* Tablet / desktop: table */}
      <div className="hidden overflow-x-auto rounded-[10px] border border-line bg-white md:block">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              {["Pass", "Name", "Mobile", "City", "Zone", "Source", "Checked in", "Registered", ""].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data?.rows.map((r) => {
              const z = zoneOf(r.zoneId);
              const off = r.status !== "active";
              return (
                <tr key={r.passId} className={`border-t border-line transition-colors hover:bg-cream/60 ${off ? "text-muted" : ""}`}>
                  <td className="px-4 py-3 font-mono">
                    <a href={`/pass/${r.token}`} target="_blank" className="text-teal-800 underline">
                      {r.passId}
                    </a>
                  </td>
                  <td className={`px-4 py-3 font-medium ${off ? "line-through" : "text-ink"}`}>{r.name}</td>
                  <td className="px-4 py-3 tabular-nums">{r.mobile}</td>
                  <td className="px-4 py-3">{r.city}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: z?.color }} />
                      {z?.name || r.zoneId}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">{r.source}</td>
                  <td className="px-4 py-3 tabular-nums">{r.admittedCount > 0 ? <span className="font-medium text-teal-800">Yes</span> : "—"}</td>
                  <td className="px-4 py-3 text-xs">{when(r.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => toggle(r)} className={`rounded-md px-2.5 py-1 text-xs font-medium ${off ? "text-teal-800 hover:bg-teal-50" : "text-sindoor hover:bg-sindoor/10"}`}>
                      {off ? "Restore" : "Cancel"}
                    </button>
                  </td>
                </tr>
              );
            })}
            {data && data.rows.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-10 text-center text-muted">
                  No registrations match.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {data && data.pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-press rounded-md border border-line bg-white px-4 py-2 disabled:opacity-40">
            Previous
          </button>
          <span className="text-sm text-muted">
            Page {page} of {data.pages}
          </span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="btn-press rounded-md border border-line bg-white px-4 py-2 disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------------- Free links ---------------- */
interface LinkRow {
  code: string;
  label: string;
  zoneId: string;
  maxSeats: number;
  usedSeats: number;
  registrations: number;
  visits: number;
  status: "ACTIVE" | "CLOSED";
  notes: string;
}

function Links() {
  const [zones, setZones] = useState<ZoneView[]>(() => fromCache<{ zones: ZoneView[] }>("/api/admin/zones")?.zones ?? []);
  const [links, setLinks] = useState<LinkRow[] | null>(() => fromCache<{ links: LinkRow[] }>("/api/admin/links")?.links ?? null);
  const [form, setForm] = useState(() => ({ label: "", zoneId: fromCache<{ zones: ZoneView[] }>("/api/admin/zones")?.zones[0]?.id ?? "", maxSeats: "", notes: "" }));
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const load = useCallback(async () => {
    const r = await cachedApi<{ links: LinkRow[] }>("/api/admin/links");
    if (r.ok) setLinks(r.links);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    load();
    cachedApi<{ zones: ZoneView[] }>("/api/admin/zones").then((r) => {
      if (r.ok) {
        setZones(r.zones);
        setForm((f) => ({ ...f, zoneId: f.zoneId || r.zones[0]?.id || "" }));
      }
    });
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const r = await api<{ code: string }>("/api/admin/links", { method: "POST", body: JSON.stringify({ ...form, maxSeats: Number(form.maxSeats) || 0 }) });
    if (!r.ok) return setMsg(r.error || "Failed");
    setForm({ label: "", zoneId: form.zoneId, maxSeats: "", notes: "" });
    setMsg(`Created: ${origin}/r/${r.code}`);
    load();
  }
  async function update(code: string, patch: Partial<LinkRow>) {
    const r = await api(`/api/admin/links/${code}`, { method: "PATCH", body: JSON.stringify(patch) });
    if (!r.ok) alert(r.error);
    load();
  }
  function copy(code: string) {
    navigator.clipboard.writeText(`${origin}/r/${code}`);
    setCopied(code);
    setTimeout(() => setCopied(""), 1500);
  }
  const zoneOf = (id: string) => zones.find((z) => z.id === id);

  return (
    <div className="space-y-6">
      <form onSubmit={create} className={`${card} grid gap-3 md:grid-cols-[1.4fr_1fr_0.7fr_1.4fr_auto] md:items-end`}>
        <label className="text-sm font-semibold text-teal-950">
          Link for (name / group)
          <input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="e.g. Vedant Group staff" className={`${inputCls} mt-1 w-full`} required />
        </label>
        <label className="text-sm font-semibold text-teal-950">
          Zone
          <select value={form.zoneId} onChange={(e) => setForm({ ...form, zoneId: e.target.value })} className={`${inputCls} mt-1 w-full`}>
            {zones.map((z) => <option key={z.id} value={z.id}>{z.name} ({n(Math.max(0, z.capacity - z.booked))} left)</option>)}
          </select>
        </label>
        <label className="text-sm font-semibold text-teal-950">
          Pass quota
          <input inputMode="numeric" value={form.maxSeats} onChange={(e) => setForm({ ...form, maxSeats: e.target.value.replace(/\D/g, "") })} placeholder="0 = no limit" className={`${inputCls} mt-1 w-full`} />
        </label>
        <label className="text-sm font-semibold text-teal-950">
          Notes (internal)
          <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Contact person, purpose…" className={`${inputCls} mt-1 w-full`} />
        </label>
        <button className="btn-press h-11 rounded-md bg-teal-800 px-5 font-semibold text-white hover:bg-teal-900">Create link</button>
        {msg && <p className="text-sm font-semibold text-teal-800 md:col-span-5">{msg}</p>}
      </form>
      <p className="text-sm text-muted">
        Each free link fixes the zone and counts <b>people</b> against its quota. When the quota is reached the link shows <b>Housefull</b>. Close a link anytime to stop new registrations; existing passes stay valid.
      </p>

      {/* Phone: cards */}
      <ul className="space-y-3 md:hidden">
        {links?.map((l) => {
          const z = zoneOf(l.zoneId);
          const full = l.maxSeats > 0 && l.usedSeats >= l.maxSeats;
          return (
            <li key={l.code} className="rounded-[10px] border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{l.label}</p>
                  <p className="font-mono text-sm text-teal-800">/r/{l.code}</p>
                </div>
                <span className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${l.status === "CLOSED" ? "bg-sindoor/10 text-sindoor" : full ? "bg-gold-100 text-gold-600" : "bg-teal-50 text-teal-800"}`}>
                  {l.status === "CLOSED" ? "Closed" : full ? "Housefull" : "Active"}
                </span>
              </div>
              <p className="mt-2 flex flex-wrap gap-x-4 text-sm text-muted tabular-nums">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm" style={{ background: z?.color }} />
                  {z?.name || l.zoneId}
                </span>
                <span>
                  {n(l.usedSeats)} / {l.maxSeats ? n(l.maxSeats) : "no limit"}
                </span>
                <span>{n(l.visits)} visits</span>
              </p>
              {l.notes && <p className="mt-1 text-sm text-muted">{l.notes}</p>}
              <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3 text-sm font-medium">
                <button onClick={() => copy(l.code)} className="h-10 rounded-md bg-teal-50 px-3 text-teal-800">
                  {copied === l.code ? "Copied" : "Copy link"}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`સંબંધોનો સેતુ – 17 Dec 2026, Indoor Stadium Surat. Register free here: ${origin}/r/${l.code}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 items-center rounded-md bg-[#25D366]/15 px-3 text-[#128C7E]"
                >
                  WhatsApp
                </a>
                <button
                  onClick={() => {
                    const v = prompt("New seat quota (people, 0 = no limit)", String(l.maxSeats));
                    if (v !== null) update(l.code, { maxSeats: Number(v) || 0 });
                  }}
                  className="h-10 rounded-md px-3 text-teal-800"
                >
                  Quota
                </button>
                <button onClick={() => update(l.code, { status: l.status === "ACTIVE" ? "CLOSED" : "ACTIVE" })} className={`ml-auto h-10 rounded-md px-3 ${l.status === "ACTIVE" ? "text-sindoor" : "text-teal-800"}`}>
                  {l.status === "ACTIVE" ? "Close" : "Reopen"}
                </button>
              </div>
            </li>
          );
        })}
        {links && links.length === 0 && <li className="rounded-[10px] border border-line bg-white p-8 text-center text-muted">No free links yet.</li>}
      </ul>

      <div className="hidden overflow-x-auto rounded-[10px] border border-line bg-white md:block">
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              {["Link", "Zone", "Used / quota", "Passes", "Visits", "Status", "Actions"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {links?.map((l) => {
              const z = zoneOf(l.zoneId);
              const pct = l.maxSeats ? Math.min(100, (l.usedSeats / l.maxSeats) * 100) : 0;
              const full = l.maxSeats > 0 && l.usedSeats >= l.maxSeats;
              return (
                <tr key={l.code} className="border-t border-line align-top">
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-teal-950">{l.label}</p>
                    <p className="font-mono text-xs text-teal-800">/r/{l.code}</p>
                    {l.notes && <p className="text-xs text-muted">{l.notes}</p>}
                  </td>
                  <td className="px-3 py-2.5"><span className="font-semibold" style={{ color: z?.color }}>{z?.name || l.zoneId}</span></td>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold">{n(l.usedSeats)} / {l.maxSeats ? n(l.maxSeats) : "no limit"}</p>
                    {l.maxSeats > 0 && <div className="mt-1 h-1.5 w-28 rounded-full bg-teal-50"><div className="h-full rounded-full bg-teal-700" style={{ width: `${pct}%` }} /></div>}
                  </td>
                  <td className="px-3 py-2.5">{n(l.registrations)}</td>
                  <td className="px-3 py-2.5">{n(l.visits)}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${l.status === "CLOSED" ? "bg-sindoor/10 text-sindoor" : full ? "bg-gold-100 text-gold-600" : "bg-teal-50 text-teal-800"}`}>
                      {l.status === "CLOSED" ? "Closed" : full ? "Housefull" : "Active"}
                    </span>
                  </td>
                  <td className="space-x-1 whitespace-nowrap px-3 py-2.5">
                    <button onClick={() => copy(l.code)} className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">{copied === l.code ? "Copied" : "Copy link"}</button>
                    <a href={`https://wa.me/?text=${encodeURIComponent(`સંબંધોનો સેતુ – 17 Dec 2026, Indoor Stadium Surat. Register free here: ${origin}/r/${l.code}`)}`} target="_blank" rel="noopener noreferrer" className="inline-block rounded-lg bg-[#25D366]/15 px-2.5 py-1 text-xs font-semibold text-[#128C7E]">WhatsApp</a>
                    <button onClick={() => { const v = prompt("New seat quota (people, 0 = no limit)", String(l.maxSeats)); if (v !== null) update(l.code, { maxSeats: Number(v) || 0 }); }} className="rounded-lg px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-50">Quota</button>
                    <button onClick={() => update(l.code, { status: l.status === "ACTIVE" ? "CLOSED" : "ACTIVE" })} className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${l.status === "ACTIVE" ? "text-sindoor hover:bg-sindoor/10" : "text-teal-800 hover:bg-teal-50"}`}>
                      {l.status === "ACTIVE" ? "Close" : "Reopen"}
                    </button>
                  </td>
                </tr>
              );
            })}
            {links && links.length === 0 && (
              <tr><td colSpan={7} className="px-3 py-8 text-center text-muted">No free links yet. Create one above for sponsors, VIP guests, volunteers or communities.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- Zones ---------------- */
function Zones() {
  const [zones, setZones] = useState<ZoneView[] | null>(() => fromCache<{ zones: ZoneView[] }>("/api/admin/zones")?.zones ?? null);
  const [saving, setSaving] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    cachedApi<{ zones: ZoneView[] }>("/api/admin/zones").then((r) => r.ok && setZones(r.zones));
  }, []);
  if (!zones) return <p className="text-muted">Loading…</p>;
  const set = (id: string, patch: Partial<ZoneView>) => setZones(zones.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  async function save(z: ZoneView) {
    setSaving(z.id);
    setMsg("");
    const r = await api<{ zones: ZoneView[] }>("/api/admin/zones", { method: "PUT", body: JSON.stringify(z) });
    setSaving("");
    if (r.ok) {
      setZones(r.zones);
      cache.set("/api/admin/zones", r);
      setMsg(`${z.name} saved.`);
    } else setMsg(r.error || "Failed");
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-3">
        <p className="rounded-md border border-gold-500/40 bg-gold-100 px-4 py-3 text-sm text-ink">
          Names and capacities are placeholders until the final seating plan comes in. Capacity counts people. Zones that are not public can only be booked through a free link.
        </p>
        {zones.map((z) => (
          <div key={z.id} className={`${card} grid gap-3 sm:grid-cols-6 sm:items-end`}>
            <label className="text-xs font-semibold text-teal-900 sm:col-span-2">
              Name (English)
              <input value={z.name} onChange={(e) => set(z.id, { name: e.target.value })} className={`${inputCls} mt-1 w-full`} />
            </label>
            <label className="text-xs font-semibold text-teal-900 sm:col-span-2">
              નામ (ગુજરાતી)
              <input value={z.nameGu} onChange={(e) => set(z.id, { nameGu: e.target.value })} className={`${inputCls} mt-1 w-full`} />
            </label>
            <label className="text-xs font-semibold text-teal-900">
              Colour
              <input type="color" value={z.color} onChange={(e) => set(z.id, { color: e.target.value })} className="mt-1 h-11 w-full rounded-md border border-line" />
            </label>
            <span className="text-xs text-muted sm:text-right">Map area: <b>{z.area}</b></span>
            <label className="text-xs font-semibold text-teal-900 sm:col-span-2">
              Entry gate
              <input value={z.gate} onChange={(e) => set(z.id, { gate: e.target.value })} className={`${inputCls} mt-1 w-full`} />
            </label>
            <label className="text-xs font-semibold text-teal-900">
              Capacity
              <input inputMode="numeric" value={z.capacity} onChange={(e) => set(z.id, { capacity: Number(e.target.value.replace(/\D/g, "")) || 0 })} className={`${inputCls} mt-1 w-full`} />
            </label>
            <div className="text-xs text-muted">
              Booked
              <p className="mt-1 py-2.5 text-base font-semibold text-teal-950">{n(z.booked)}</p>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-teal-950">
              <input type="checkbox" checked={z.publicOpen} onChange={(e) => set(z.id, { publicOpen: e.target.checked })} className="h-5 w-5 accent-teal-700" />
              Public
            </label>
            <button onClick={() => save(z)} disabled={saving === z.id} className="btn-press h-11 rounded-md bg-teal-800 font-semibold text-white disabled:opacity-60">
              {saving === z.id ? "Saving…" : "Save"}
            </button>
          </div>
        ))}
        {msg && <p className="text-sm font-semibold text-teal-800">{msg}</p>}
      </div>
      <div className={card}>
        <StadiumMap zones={zones} readOnly adminView showSeats />
      </div>
    </div>
  );
}

/* ---------------- Gate log ---------------- */
function Gates() {
  type Scans = { byGate: { _id: string; people: number; scans: number }[]; logs: { passId: string; result: string; count: number; gate: string; note: string; at: string }[] };
  const [d, setD] = useState<Scans | null>(() => fromCache<Scans>("/api/admin/scans") ?? null);
  const load = useCallback(async () => {
    const r = await cachedApi<Scans>("/api/admin/scans");
    if (r.ok) setD(r);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    load();
  }, [load]);
  useWhileVisible(load, 10000);
  if (!d) return <p className="text-muted">Loading…</p>;
  const badge: Record<string, string> = {
    admitted: "bg-teal-50 text-teal-800",
    already_admitted: "bg-gold-100 text-gold-600",
    invalid: "bg-sindoor/10 text-sindoor",
    cancelled: "bg-sindoor/10 text-sindoor",
    not_found: "bg-sindoor/10 text-sindoor",
    offline_duplicate: "bg-sindoor/10 text-sindoor",
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
      <div className={card}>
        <h2 className={h2}>Admitted by gate</h2>
        <ul className="mt-2 divide-y divide-teal-800/10 text-sm">
          {d.byGate.map((g) => (
            <li key={g._id || "-"} className="flex justify-between py-2">
              <span className="font-semibold">{g._id || "(no gate name)"}</span>
              <span>{n(g.people)} entries</span>
            </li>
          ))}
          {d.byGate.length === 0 && <li className="py-3 text-muted">No admissions yet</li>}
        </ul>
      </div>
      <ul className="divide-y divide-line rounded-[10px] border border-line bg-white md:hidden">
        {d.logs.map((l, i) => (
          <li key={i} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-mono text-sm text-ink">{l.passId || "—"}</p>
              <p className="truncate text-sm text-muted">
                {l.gate}
                {l.note ? `, ${l.note}` : ""}
              </p>
            </div>
            <div className="shrink-0 text-right">
              <span className={`rounded px-2 py-0.5 text-xs font-medium ${badge[l.result] || ""}`}>{l.result.replace(/_/g, " ")}</span>
              <p className="mt-1 text-xs text-muted tabular-nums">{new Date(l.at).toLocaleTimeString("en-IN")}</p>
            </div>
          </li>
        ))}
        {d.logs.length === 0 && <li className="px-4 py-8 text-center text-muted">No scans yet</li>}
      </ul>
      <div className="hidden overflow-x-auto rounded-[10px] border border-line bg-white md:block">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>{["Time", "Pass", "Result", "Count", "Gate", "Note"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {d.logs.map((l, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-3 py-2 text-xs">{new Date(l.at).toLocaleTimeString("en-IN")}</td>
                <td className="px-3 py-2 font-mono">{l.passId || "—"}</td>
                <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge[l.result] || ""}`}>{l.result.replace(/_/g, " ")}</span></td>
                <td className="px-3 py-2">{l.count || ""}</td>
                <td className="px-3 py-2">{l.gate}</td>
                <td className="px-3 py-2 text-xs text-muted">{l.note}</td>
              </tr>
            ))}
            {d.logs.length === 0 && <tr><td colSpan={6} className="px-3 py-8 text-center text-muted">No scans yet</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
