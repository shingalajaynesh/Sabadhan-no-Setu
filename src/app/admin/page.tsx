"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { LogoStrip } from "@/components/Brand";
import { LoginCard } from "@/components/LoginCard";
import { StadiumMap } from "@/components/StadiumMap";
import type { ZoneView } from "@/lib/zones";

type Tab = "dashboard" | "registrations" | "links" | "zones" | "gates";
type Drill = { zone?: string; checkin?: string; status?: string };

async function api<T = Record<string, unknown>>(url: string, init?: RequestInit): Promise<T & { ok: boolean; error?: string }> {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } }).catch(() => null);
  if (!r) return { ok: false, error: "Network error" } as T & { ok: boolean; error?: string };
  return r.json().catch(() => ({ ok: false, error: `HTTP ${r.status}` }));
}

const n = (x: number) => x.toLocaleString("en-IN");
const card = "rounded-lg border border-line bg-white p-5";
const inputCls = "rounded-md border border-line bg-white px-3 py-2.5 outline-none focus:border-teal-800 focus:ring-1 focus:ring-teal-800";
const EVENT_START = new Date("2026-12-17T19:30:00+05:30").getTime();

export default function AdminPage() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [drill, setDrill] = useState<Drill>({});

  const check = useCallback(async () => {
    const r = await api<{ session: { role: string } | null }>("/api/auth/me");
    setAuthed(r.session?.role === "admin");
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    check();
  }, [check]);

  if (authed === null) return <div className="min-h-dvh bg-cream" />;
  if (!authed) return <LoginCard role="admin" onDone={check} />;

  const tabs: [Tab, string][] = [
    ["dashboard", "Dashboard"],
    ["registrations", "Registrations"],
    ["links", "Free Links"],
    ["zones", "Zones"],
    ["gates", "Gate Log"],
  ];
  const go = (t: Tab, d: Drill = {}) => {
    setDrill(d);
    setTab(t);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <div className="min-h-dvh bg-cream">
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Image src="/brand/yuva-sanskruti-trust.png" alt="" width={34} height={34} className="shrink-0" />
            <div className="min-w-0 leading-tight">
              <p className="truncate font-display text-lg font-semibold text-teal-900">સંબંધોનો સેતુ</p>
              <p className="truncate text-xs text-muted">Organiser Admin · 17 Dec 2026</p>
            </div>
          </div>
          <LogoStrip size={26} className="hidden gap-x-6! lg:flex" />
          <div className="flex shrink-0 items-center gap-1 text-sm font-medium">
            <a href="/scanner" className="hidden rounded-md px-3 py-2 text-muted hover:text-teal-900 sm:inline-block">
              Scanner
            </a>
            <a href="/api/admin/export" className="btn-press rounded-md border border-line px-3 py-2 text-ink hover:border-muted">
              Export CSV
            </a>
            <button
              onClick={async () => {
                await api("/api/auth/logout", { method: "POST" });
                setAuthed(false);
              }}
              className="rounded-md px-3 py-2 text-muted hover:text-sindoor"
            >
              Log out
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 [scrollbar-width:none] sm:px-4">
          {tabs.map(([k, label]) => (
            <button
              key={k}
              onClick={() => go(k)}
              className={`relative whitespace-nowrap px-3 py-3 text-[15px] font-medium transition-colors ${tab === k ? "text-teal-900" : "text-muted hover:text-ink"}`}
            >
              {label}
              <span className={`absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-teal-800 transition-opacity ${tab === k ? "opacity-100" : "opacity-0"}`} />
            </button>
          ))}
        </nav>
      </header>
      <main key={tab} className="page-in mx-auto max-w-7xl px-4 py-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-6">
        {tab === "dashboard" && <Dashboard go={go} />}
        {tab === "registrations" && <Registrations initial={drill} />}
        {tab === "links" && <Links />}
        {tab === "zones" && <Zones />}
        {tab === "gates" && <Gates />}
        <div className="mt-12 border-t border-line pt-6">
          <LogoStrip size={32} />
        </div>
      </main>
    </div>
  );
}

/* ---------------- Dashboard ---------------- */
interface Summary {
  totals: { passes: number; people: number; inside: number; capacity: number; activeLinks: number; cancelled: number; last24People: number; last24Passes: number };
  zones: (ZoneView & { passes: number; people: number; inside: number })[];
  bySource: { _id: string; passes: number; people: number }[];
  byDay: { _id: string; passes: number; people: number }[];
  recent: { passId: string; token: string; name: string; city: string; members: number; zoneId: string; source: string; status: string; admittedCount: number; createdAt: string }[];
}

function timeAgo(iso: string) {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function Bar({ parts, label }: { parts: { pct: number; color: string; opacity?: number }[]; label: string }) {
  return (
    <div className="flex h-2 w-full overflow-hidden rounded-full bg-teal-50" role="img" aria-label={label}>
      {parts.map((p, i) => (
        <div key={i} className="bar-grow h-full" style={{ width: `${Math.max(0, Math.min(100, p.pct))}%`, background: p.color, opacity: p.opacity ?? 1 }} />
      ))}
    </div>
  );
}

function Dashboard({ go }: { go: (t: Tab, d?: Drill) => void }) {
  const [s, setS] = useState<Summary | null>(null);
  const [err, setErr] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);
  const load = useCallback(async () => {
    const r = await api<Summary>("/api/admin/summary");
    if (r.ok) {
      setS(r);
      setUpdated(new Date());
      setErr("");
    } else setErr(r.error || "Failed to load");
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]);

  if (err && !s) return <p className="rounded-md border border-sindoor/30 bg-white p-4 text-sindoor">{err}</p>;
  if (!s)
    return (
      <div className="grid animate-pulse gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-28 rounded-lg border border-line bg-white" />
        ))}
      </div>
    );

  const t = s.totals;
  const fill = t.capacity ? Math.round((t.people / t.capacity) * 100) : 0;
  // "now" = time of the last successful refresh, so render stays pure
  const daysLeft = Math.max(0, Math.ceil((EVENT_START - (updated?.getTime() ?? EVENT_START)) / 86400000));
  const status =
    fill >= 100
      ? { text: "Housefull", cls: "bg-sindoor/10 text-sindoor" }
      : fill >= 85
        ? { text: "Few seats left", cls: "bg-gold-100 text-gold-600" }
        : { text: "Registration open", cls: "bg-teal-50 text-teal-800" };
  const maxDay = Math.max(1, ...s.byDay.map((d) => d.people));
  const zoneName = (id: string) => s.zones.find((z) => z.id === id)?.name || id;

  const kpis: { label: string; value: string; sub: string; pct?: number; onClick: () => void }[] = [
    { label: "People registered", value: n(t.people), sub: `${fill}% of ${n(t.capacity)} seats`, pct: fill, onClick: () => go("registrations", { status: "active" }) },
    { label: "Passes", value: n(t.passes), sub: `${n(t.last24Passes)} in last 24 hr · ${n(t.cancelled)} cancelled`, onClick: () => go("registrations") },
    {
      label: "Checked in",
      value: n(t.inside),
      sub: t.people ? `${Math.round((t.inside / t.people) * 100)}% of registered` : "Gates not open yet",
      pct: t.people ? (t.inside / t.people) * 100 : 0,
      onClick: () => go("registrations", { checkin: "in" }),
    },
    { label: "Seats left", value: n(Math.max(0, t.capacity - t.people)), sub: "across all 4 zones", onClick: () => go("zones") },
    { label: "Active free links", value: n(t.activeLinks), sub: "invitation links", onClick: () => go("links") },
  ];

  return (
    <div className="space-y-6">
      {/* Status header */}
      <section className={`${card} flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between`}>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-2 py-0.5 text-xs font-medium ${status.cls}`}>{status.text}</span>
            {updated && <span className="text-xs text-muted">Live · updated {updated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>}
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold text-teal-900">સંબંધોનો સેતુ · Indoor Stadium</h1>
          <p className="text-[15px] text-muted">Thursday, 17 December 2026 · 7:30 PM</p>
        </div>
        <div className="flex items-end gap-8">
          <div>
            <p className="font-display text-4xl font-semibold leading-none text-ink tabular-nums">{daysLeft}</p>
            <p className="mt-1 text-sm text-muted">{daysLeft === 0 ? "Event day" : daysLeft === 1 ? "day to go" : "days to go"}</p>
          </div>
          <div className="w-40">
            <p className="text-sm text-muted">Overall fill</p>
            <p className="font-display text-2xl font-semibold text-ink tabular-nums">{fill}%</p>
            <div className="mt-1">
              <Bar parts={[{ pct: fill, color: "#0F4C55" }]} label={`Overall fill ${fill}%`} />
            </div>
          </div>
        </div>
      </section>

      {/* KPI ribbon: each card opens the filtered list */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {kpis.map((k, i) => (
          <button
            key={k.label}
            onClick={k.onClick}
            className={`btn-press group rounded-lg border border-line bg-white p-4 text-left transition-colors hover:border-muted ${i === 0 ? "col-span-2 lg:col-span-1" : ""}`}
          >
            <p className="text-sm text-muted">{k.label}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-ink tabular-nums">{k.value}</p>
            <p className="mt-1 text-xs text-muted">{k.sub}</p>
            {k.pct !== undefined && (
              <div className="mt-3">
                <Bar parts={[{ pct: k.pct, color: "#0F4C55" }]} label={`${k.label} ${Math.round(k.pct)}%`} />
              </div>
            )}
          </button>
        ))}
      </section>

      {/* Zones */}
      <section className={card}>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-teal-900">Zone capacity</h2>
            <p className="text-sm text-muted">Registered and checked-in people per zone</p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ink" /> Checked in
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-ink/30" /> Registered
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-50 ring-1 ring-line" /> Free
            </span>
          </div>
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
          <div className="grid content-start gap-3 sm:grid-cols-2">
            {s.zones.map((z) => {
              const regPct = z.capacity ? (z.people / z.capacity) * 100 : 0;
              const inPct = z.capacity ? (z.inside / z.capacity) * 100 : 0;
              return (
                <button key={z.id} onClick={() => go("registrations", { zone: z.id })} className="btn-press rounded-md border border-line p-4 text-left transition-colors hover:border-muted">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 font-semibold text-ink">
                        <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: z.color }} />
                        <span className="truncate">{z.name}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {z.gate} · {z.publicOpen ? "Public" : "Invite only"}
                      </p>
                    </div>
                    <p className="text-right font-display text-2xl font-semibold leading-none text-ink tabular-nums">{Math.round(regPct)}%</p>
                  </div>
                  <div className="mt-3">
                    <Bar
                      parts={[
                        { pct: inPct, color: z.color },
                        { pct: regPct - inPct, color: z.color, opacity: 0.35 },
                      ]}
                      label={`${z.name}: ${n(z.people)} registered, ${n(z.inside)} checked in, capacity ${n(z.capacity)}`}
                    />
                  </div>
                  <dl className="mt-3 grid grid-cols-4 gap-1 text-center text-xs">
                    {(
                      [
                        ["Capacity", z.capacity],
                        ["Registered", z.people],
                        ["Inside", z.inside],
                        ["Left", Math.max(0, z.capacity - z.people)],
                      ] as [string, number][]
                    ).map(([k, v]) => (
                      <div key={k} className="rounded bg-cream py-1.5">
                        <dt className="text-muted">{k}</dt>
                        <dd className="font-semibold text-ink tabular-nums">{n(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </button>
              );
            })}
          </div>
          <StadiumMap zones={s.zones} readOnly adminView />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        {/* Recent registrations */}
        <section className={card}>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-teal-900">Latest registrations</h2>
            <button onClick={() => go("registrations")} className="text-sm font-medium text-teal-800 hover:underline">
              View all
            </button>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {s.recent.map((r) => (
              <li key={r.passId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className={`truncate font-medium ${r.status !== "active" ? "text-muted line-through" : "text-ink"}`}>{r.name}</p>
                  <p className="truncate text-xs text-muted">
                    {r.passId} · {zoneName(r.zoneId)} · {r.members} {r.members === 1 ? "person" : "people"}
                    {r.source !== "public" ? ` · ${r.source}` : ""}
                  </p>
                </div>
                <span className="shrink-0 text-xs text-muted">{timeAgo(r.createdAt)}</span>
              </li>
            ))}
            {s.recent.length === 0 && <li className="py-6 text-center text-sm text-muted">No registrations yet</li>}
          </ul>
        </section>

        <div className="space-y-6">
          {/* Sources */}
          <section className={card}>
            <h2 className="font-display text-xl font-semibold text-teal-900">Registration sources</h2>
            <ul className="mt-3 space-y-3">
              {s.bySource.map((b) => {
                const pct = t.people ? (b.people / t.people) * 100 : 0;
                return (
                  <li key={b._id}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-ink">{b._id === "public" ? "Public registration" : b._id}</span>
                      <span className="shrink-0 text-muted tabular-nums">
                        {n(b.people)} people · {n(b.passes)} passes
                      </span>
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

          {/* Daily trend */}
          <section className={card}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-xl font-semibold text-teal-900">Daily registrations</h2>
              <span className="text-right text-sm text-muted">{n(t.last24People)} people in 24 hr</span>
            </div>
            <div className="mt-4 flex h-32 items-end gap-1 border-b border-line">
              {s.byDay.map((d) => (
                <div key={d._id} className="flex h-full flex-1 items-end" title={`${d._id}: ${d.people} people, ${d.passes} passes`}>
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
  members: number;
  zoneId: string;
  source: string;
  status: string;
  admittedCount: number;
  createdAt: string;
}

function Registrations({ initial }: { initial: Drill }) {
  const [zones, setZones] = useState<ZoneView[]>([]);
  const [q, setQ] = useState("");
  const [zone, setZone] = useState(initial.zone || "");
  const [status, setStatus] = useState(initial.status || "");
  const [checkin, setCheckin] = useState(initial.checkin || "");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ rows: Row[]; total: number; pages: number } | null>(null);

  useEffect(() => {
    api<{ zones: ZoneView[] }>("/api/zones").then((r) => r.ok && setZones(r.zones));
  }, []);
  const load = useCallback(async () => {
    const p = new URLSearchParams({ q, zone, status, checkin, page: String(page) });
    const r = await api<{ rows: Row[]; total: number; pages: number }>(`/api/admin/registrations?${p}`);
    if (r.ok) setData(r);
  }, [q, zone, status, checkin, page]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  async function toggle(r: Row) {
    const next = r.status === "active" ? "cancelled" : "active";
    if (next === "cancelled" && !confirm(`Cancel pass ${r.passId} for ${r.name}? Their ${r.members} seat(s) will be released and the QR will stop working.`)) return;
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
        <div className="grid grid-cols-3 gap-2 sm:contents">
          <select value={zone} onChange={(e) => filterChanged(() => setZone(e.target.value))} className={inputCls} aria-label="Zone">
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
            <li key={r.passId} className="rounded-lg border border-line bg-white p-4">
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
                <span>{r.members} people</span>
                <span>{r.admittedCount > 0 ? `In ${r.admittedCount}/${r.members}` : "Not checked in"}</span>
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
        {data && data.rows.length === 0 && <li className="rounded-lg border border-line bg-white p-8 text-center text-muted">No registrations match.</li>}
      </ul>

      {/* Tablet / desktop: table */}
      <div className="hidden overflow-x-auto rounded-lg border border-line bg-white md:block">
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              {["Pass", "Name", "Mobile", "City", "People", "Zone", "Source", "Checked in", "Registered", ""].map((h) => (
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
                  <td className="px-4 py-3 text-center tabular-nums">{r.members}</td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: z?.color }} />
                      {z?.name || r.zoneId}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs">{r.source}</td>
                  <td className="px-4 py-3 tabular-nums">{r.admittedCount > 0 ? <span className="font-medium text-teal-800">{r.admittedCount}/{r.members}</span> : "—"}</td>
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
                <td colSpan={10} className="px-4 py-10 text-center text-muted">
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
  const [zones, setZones] = useState<ZoneView[]>([]);
  const [links, setLinks] = useState<LinkRow[] | null>(null);
  const [form, setForm] = useState({ label: "", zoneId: "", maxSeats: "", notes: "" });
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState("");
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  const load = useCallback(async () => {
    const r = await api<{ links: LinkRow[] }>("/api/admin/links");
    if (r.ok) setLinks(r.links);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    load();
    api<{ zones: ZoneView[] }>("/api/zones").then((r) => {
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
          Seat quota
          <input inputMode="numeric" value={form.maxSeats} onChange={(e) => setForm({ ...form, maxSeats: e.target.value.replace(/\D/g, "") })} placeholder="0 = no limit" className={`${inputCls} mt-1 w-full`} />
        </label>
        <label className="text-sm font-semibold text-teal-950">
          Notes (internal)
          <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Contact person, purpose…" className={`${inputCls} mt-1 w-full`} />
        </label>
        <button className="btn-press h-11 rounded-md bg-teal-800 px-5 font-semibold text-white hover:bg-teal-900">+ Create link</button>
        {msg && <p className="text-sm font-semibold text-teal-800 md:col-span-5">{msg}</p>}
      </form>
      <p className="text-sm text-muted">
        Each free link fixes the zone and counts <b>people</b> against its quota. When the quota is reached the link shows <b>Housefull</b>. Close a link anytime to stop new registrations; existing passes stay valid.
      </p>

      <div className="overflow-x-auto rounded-lg border border-line bg-white">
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
                    <p className="font-semibold">{n(l.usedSeats)} / {l.maxSeats ? n(l.maxSeats) : "∞"}</p>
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
                    <button onClick={() => copy(l.code)} className="rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">{copied === l.code ? "Copied ✓" : "Copy link"}</button>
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
  const [zones, setZones] = useState<ZoneView[] | null>(null);
  const [saving, setSaving] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    api<{ zones: ZoneView[] }>("/api/zones").then((r) => r.ok && setZones(r.zones));
  }, []);
  if (!zones) return <p>Loading…</p>;
  const set = (id: string, patch: Partial<ZoneView>) => setZones(zones.map((z) => (z.id === id ? { ...z, ...patch } : z)));
  async function save(z: ZoneView) {
    setSaving(z.id);
    setMsg("");
    const r = await api<{ zones: ZoneView[] }>("/api/admin/zones", { method: "PUT", body: JSON.stringify(z) });
    setSaving("");
    if (r.ok) {
      setZones(r.zones);
      setMsg(`${z.name} saved.`);
    } else setMsg(r.error || "Failed");
  }
  return (
    <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-3">
        <p className="rounded-md border border-gold-500/40 bg-gold-100 p-3 text-sm text-teal-950">
          Zone names and capacities are <b>placeholders</b> (based on the 25 Oct Ek Duje Ke Liye stadium counts). Update them with the final plan. Capacity counts <b>people</b>. <b>Public</b> zones show on the open registration form; the rest can only be booked through free links.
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
      <StadiumMap zones={zones} readOnly adminView />
    </div>
  );
}

/* ---------------- Gate log ---------------- */
function Gates() {
  const [d, setD] = useState<{ byGate: { _id: string; people: number; scans: number }[]; logs: { passId: string; result: string; count: number; gate: string; note: string; at: string }[] } | null>(null);
  const load = useCallback(async () => {
    const r = await api<NonNullable<typeof d>>("/api/admin/scans");
    if (r.ok) setD(r);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- async fetch: state is only set after the awaited response
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);
  if (!d) return <p>Loading…</p>;
  const badge: Record<string, string> = {
    admitted: "bg-teal-50 text-teal-800",
    already_admitted: "bg-gold-100 text-gold-600",
    invalid: "bg-sindoor/10 text-sindoor",
    cancelled: "bg-sindoor/10 text-sindoor",
    not_found: "bg-sindoor/10 text-sindoor",
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
      <div className={card}>
        <h2 className="font-semibold text-teal-950">Admitted by gate</h2>
        <ul className="mt-2 divide-y divide-teal-800/10 text-sm">
          {d.byGate.map((g) => (
            <li key={g._id || "-"} className="flex justify-between py-2">
              <span className="font-semibold">{g._id || "(no gate name)"}</span>
              <span>{n(g.people)} people · {n(g.scans)} scans</span>
            </li>
          ))}
          {d.byGate.length === 0 && <li className="py-3 text-muted">No admissions yet</li>}
        </ul>
      </div>
      <div className="overflow-x-auto rounded-lg border border-line bg-white">
        <table className="w-full min-w-[600px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>{["Time", "Pass", "Result", "Count", "Gate", "Note"].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {d.logs.map((l, i) => (
              <tr key={i} className="border-t border-line">
                <td className="px-3 py-2 text-xs">{new Date(l.at).toLocaleTimeString("en-IN")}</td>
                <td className="px-3 py-2 font-mono">{l.passId || "—"}</td>
                <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge[l.result] || ""}`}>{l.result.replace("_", " ")}</span></td>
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
