"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StadiumMap, zoneLock, type ZoneLock } from "./StadiumMap";
import type { ZoneView } from "@/lib/zones";

interface LinkInfo {
  code: string;
  label: string;
  zoneId: string;
  status: "ACTIVE" | "CLOSED" | "HOUSEFULL";
}

type Field = "name" | "mobile" | "city" | "zone";

const LOCK_TEXT: Record<ZoneLock, string> = { ok: "", full: "Housefull", invite: "ફક્ત આમંત્રિત", "other-link": "આ link માટે નહીં" };

export function RegistrationForm({ zones, link, utm }: { zones: ZoneView[]; link?: LinkInfo | null; utm?: string }) {
  const router = useRouter();
  const openZones = useMemo(() => zones.filter((z) => zoneLock(z, link?.zoneId) === "ok"), [zones, link]);
  const [zoneId, setZoneId] = useState<string | null>(link ? link.zoneId : openZones[0]?.id ?? null);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: Field } | null>(null);

  const zone = zones.find((z) => z.id === zoneId) || null;
  const linkBlocked = link && link.status !== "ACTIVE";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError({ msg: "તમારું પૂરું નામ લખો.", field: "name" });
    if (!/^[6-9]\d{9}$/.test(mobile)) return setError({ msg: "10 આંકડાનો mobile number લખો.", field: "mobile" });
    if (!zoneId) return setError({ msg: "બેસવા માટે એક Zone પસંદ કરો.", field: "zone" });
    setBusy(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, mobile, city, zoneId, linkCode: link?.code, utm }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError({ msg: data.error || "Registration થયું નહીં. ફરી પ્રયત્ન કરો.", field: data.field });
        setBusy(false);
        return;
      }
      router.push(`/pass/${data.token}?new=1`);
    } catch {
      setError({ msg: "Internet ચાલુ છે કે નહીં તે જુઓ, પછી ફરી પ્રયત્ન કરો." });
      setBusy(false);
    }
  }

  if (linkBlocked) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <p className="font-display text-2xl font-bold text-ink">{link!.status === "CLOSED" ? "આ આમંત્રણ link હવે બંધ છે." : "આ આમંત્રણની બધી જગ્યા ભરાઈ ગઈ છે."}</p>
        <Link href="/register" className="btn-press mt-6 inline-block rounded-md bg-teal-800 px-6 py-3.5 font-semibold text-white hover:bg-teal-900">
          સામાન્ય Registration કરો
        </Link>
      </div>
    );
  }

  const input =
    "block h-14 w-full rounded-md border bg-white px-4 text-[17px] text-ink outline-none transition-colors placeholder:text-muted/55 focus:border-teal-800 focus:ring-1 focus:ring-teal-800";
  const border = (f: Field) => (error?.field === f ? "border-sindoor" : "border-[#CFD6D6]");
  const fieldError = (f: Field) =>
    error?.field === f ? (
      <p role="alert" className="mt-2 text-[15px] text-sindoor">
        {error.msg}
        {f === "mobile" && error.msg.includes("થઈ ગયું") && (
          <>
            {" "}
            <Link href="/track" className="font-medium underline">
              તમારો Pass જુઓ
            </Link>
          </>
        )}
      </p>
    ) : null;

  return (
    <form onSubmit={submit} noValidate className="grid gap-x-16 gap-y-12 lg:grid-cols-[5fr_7fr]">
      {/* Your details */}
      <section className="lg:sticky lg:top-24 lg:self-start">
        <h2 className="font-display text-2xl font-bold text-teal-900">તમારી વિગત</h2>

        {link && (
          <p className="mt-4 text-[15px] text-muted">
            આમંત્રણ: <span className="font-medium text-ink">{link.label}</span>
                      </p>
        )}

        <div className="mt-6 space-y-6">
          <div>
            <label htmlFor="name" className="mb-2 block font-medium text-ink">
              તમારું નામ
            </label>
            <input
              id="name"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={`${input} ${border("name")}`}
              placeholder="પૂરું નામ"
              maxLength={80}
              aria-invalid={error?.field === "name" || undefined}
            />
            {fieldError("name")}
          </div>

          <div>
            <label htmlFor="mobile" className="mb-2 block font-medium text-ink">
              Mobile number
            </label>
            <div className={`flex h-14 overflow-hidden rounded-md border bg-white focus-within:border-teal-800 focus-within:ring-1 focus-within:ring-teal-800 ${border("mobile")}`}>
              <span className="flex items-center border-r border-[#CFD6D6] bg-teal-50 px-4 text-[17px] text-muted">+91</span>
              <input
                id="mobile"
                inputMode="numeric"
                autoComplete="tel-national"
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                className="min-w-0 flex-1 px-4 text-[17px] tracking-wide text-ink outline-none placeholder:text-muted/55"
                placeholder="10 આંકડા"
                aria-invalid={error?.field === "mobile" || undefined}
              />
            </div>
            {fieldError("mobile") ?? <p className="mt-2 text-[15px] text-muted">આ number અને નામથી Pass ફરી મેળવી શકાશે.</p>}
          </div>

          <div>
            <label htmlFor="city" className="mb-2 flex items-baseline justify-between font-medium text-ink">
              વિસ્તાર
              <span className="text-sm font-normal text-muted">ન લખો તો ચાલે</span>
            </label>
            <input
              id="city"
              autoComplete="address-level2"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={`${input} ${border("city")}`}
              placeholder="દા.ત. અડાજણ"
              maxLength={60}
            />
          </div>
        </div>

        {/* Desktop: the button lives here, beside the map */}
        <div className="mt-10 hidden lg:block">
          <SubmitArea zone={zone} busy={busy} error={error && !error.field ? error.msg : null} />
        </div>
      </section>

      {/* Where to sit */}
      <section>
        <h2 className="font-display text-2xl font-bold text-teal-900">{link ? "તમારી બેઠક" : "ક્યાં બેસવું છે?"}</h2>
        <p className="mt-2 text-[15px] text-muted">{link ? "આ આમંત્રણનો Zone નક્કી છે." : "Map પર અથવા નીચેની યાદીમાંથી Zone પસંદ કરો."}</p>

        <div className="mt-6">
          <StadiumMap zones={zones} selectedId={zoneId} onSelect={(id) => setZoneId(id)} linkZoneId={link?.zoneId} readOnly={Boolean(link)} bare />
        </div>

        <fieldset className="mt-6" aria-invalid={error?.field === "zone" || undefined}>
          <legend className="sr-only">Zone</legend>
          <ul className={`divide-y divide-line border-y ${error?.field === "zone" ? "border-sindoor" : "border-line"}`}>
            {zones.map((z) => {
              const lock = zoneLock(z, link?.zoneId);
              const off = lock !== "ok";
              const on = zoneId === z.id;
              return (
                <li key={z.id}>
                  <label className={`flex min-h-16 items-center gap-4 px-1 py-3 ${off ? "cursor-not-allowed text-muted" : "cursor-pointer"} ${on ? "bg-teal-50" : ""}`}>
                    <input
                      type="radio"
                      name="zone"
                      value={z.id}
                      checked={on}
                      disabled={off || Boolean(link)}
                      onChange={() => setZoneId(z.id)}
                      className="h-5 w-5 shrink-0 accent-teal-800"
                    />
                    <span className="h-4 w-4 shrink-0 rounded-sm" style={{ background: off ? "#D5D8D6" : z.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-ink">{z.nameGu || z.name}</span>
                      <span className="block text-sm text-muted">{z.gate}</span>
                    </span>
                    <span className="shrink-0 text-right text-sm tabular-nums text-muted">{off ? LOCK_TEXT[lock] : ""}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {fieldError("zone")}
        </fieldset>
      </section>

      {/* Mobile: the button stays at the bottom of the screen with the chosen zone */}
      <div className="sticky bottom-0 z-20 -mx-4 border-t border-line bg-white px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:px-6 lg:hidden">
        <SubmitArea zone={zone} busy={busy} error={error && !error.field ? error.msg : null} compact />
      </div>
    </form>
  );
}

function SubmitArea({ zone, busy, error, compact = false }: { zone: ZoneView | null; busy: boolean; error: string | null; compact?: boolean }) {
  return (
    <div>
      {error && (
        <p role="alert" className="mb-3 text-[15px] text-sindoor">
          {error}
        </p>
      )}
      <div className={compact ? "flex items-center gap-4" : ""}>
        {zone && (
          <p className={`flex items-center gap-2 text-[15px] ${compact ? "min-w-0 flex-1" : "mb-4"}`}>
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: zone.color }} />
            <span className="truncate">
              <span className="font-semibold text-ink">{zone.nameGu || zone.name}</span>
              <span className="text-muted"> · {zone.gate}</span>
            </span>
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className={`btn-press rounded-md bg-saffron-500 font-semibold text-white hover:bg-saffron-600 disabled:opacity-60 ${compact ? "shrink-0 px-6 py-3.5 text-[17px]" : "w-full px-6 py-4 text-lg"}`}
        >
          {busy ? "Pass બની રહ્યો છે…" : "Pass મેળવો"}
        </button>
      </div>
    </div>
  );
}
