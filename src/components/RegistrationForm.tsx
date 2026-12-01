"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { StadiumMap, zoneLock } from "./StadiumMap";
import { EVENT } from "@/lib/event";
import { seatsLeft, type ZoneView } from "@/lib/zones";

interface LinkInfo {
  code: string;
  label: string;
  zoneId: string;
  status: "ACTIVE" | "CLOSED" | "HOUSEFULL";
  seatsLeft: number | null;
}

type Field = "name" | "mobile" | "city" | "members" | "zone";

function Label({ htmlFor, gu, en, optional }: { htmlFor?: string; gu: string; en: string; optional?: boolean }) {
  return (
    <label htmlFor={htmlFor} className="flex items-baseline justify-between gap-2">
      <span className="font-medium text-ink">{gu}</span>
      <span className="text-sm text-muted">
        {en}
        {optional && " (optional)"}
      </span>
    </label>
  );
}

export function RegistrationForm({ zones, link, utm }: { zones: ZoneView[]; link?: LinkInfo | null; utm?: string }) {
  const router = useRouter();
  const openZones = useMemo(() => zones.filter((z) => zoneLock(z, link?.zoneId) === "ok"), [zones, link]);
  const [zoneId, setZoneId] = useState<string | null>(link ? link.zoneId : openZones[0]?.id ?? null);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [city, setCity] = useState("");
  const [members, setMembers] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ msg: string; field?: Field } | null>(null);

  const zone = zones.find((z) => z.id === zoneId) || null;
  const linkCap = link?.seatsLeft ?? Infinity;
  const maxMembers = Math.max(1, Math.min(EVENT.maxMembers, zone ? seatsLeft(zone) : EVENT.maxMembers, linkCap));
  const linkBlocked = link && link.status !== "ACTIVE";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError({ msg: "કૃપા કરીને તમારું પૂરું નામ લખો.", field: "name" });
    if (!/^[6-9]\d{9}$/.test(mobile)) return setError({ msg: "10 અંકનો સાચો mobile number લખો.", field: "mobile" });
    if (!zoneId) return setError({ msg: "Map માંથી તમારો Zone પસંદ કરો.", field: "zone" });
    setBusy(true);
    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, mobile, city, members: Math.min(members, maxMembers), zoneId, linkCode: link?.code, utm }),
      });
      const data = await res.json();
      if (!data.ok) {
        setError({ msg: data.error || "Registration failed. Please try again.", field: data.field });
        setBusy(false);
        return;
      }
      router.push(`/pass/${data.token}?new=1`);
    } catch {
      setError({ msg: "Internet connection તપાસો અને ફરી try કરો." });
      setBusy(false);
    }
  }

  const input =
    "mt-2 block w-full rounded-md border bg-white px-3.5 py-3 text-ink outline-none transition placeholder:text-muted/60 focus:border-teal-800 focus:ring-1 focus:ring-teal-800";
  const border = (f: Field) => (error?.field === f ? "border-sindoor" : "border-line");

  if (linkBlocked) {
    return (
      <div className="rounded-lg border border-line bg-white p-8 text-center">
        <p className="font-display text-2xl font-semibold text-ink">{link!.status === "CLOSED" ? "આ Invitation link બંધ છે" : "આ Invitation ની બધી seats ભરાઈ ગઈ છે"}</p>
        <p className="mt-2 text-muted">{link!.status === "CLOSED" ? "This invitation link has been closed by the organisers." : "All seats on this invitation have been taken."}</p>
        <Link href="/register" className="mt-6 inline-block rounded-md bg-teal-800 px-5 py-3 font-semibold text-white hover:bg-teal-900">
          General Registration કરો
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:gap-x-8">
      <fieldset className="space-y-6 rounded-lg border border-line bg-white p-6 sm:p-8 lg:col-start-1 lg:row-start-1">
        <legend className="sr-only">Your details</legend>
        {link && (
          <div className="border-l-2 border-gold-500 bg-gold-100/60 px-4 py-3 text-[15px]">
            <p className="font-semibold text-ink">Invitation: {link.label}</p>
            <p className="text-muted">
              {zone?.nameGu || zone?.name}
              {zone?.gate ? ` · ${zone.gate}` : ""}
              {link.seatsLeft != null && ` · ${link.seatsLeft} seats બાકી`}
            </p>
          </div>
        )}

        <div>
          <Label htmlFor="name" gu="પૂરું નામ" en="Full name" />
          <input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={`${input} ${border("name")}`} placeholder="દા.ત. રમેશ પટેલ" maxLength={80} />
        </div>

        <div>
          <Label htmlFor="mobile" gu="Mobile number" en="WhatsApp number" />
          <div className="relative">
            <span className="pointer-events-none absolute left-3.5 top-1/2 mt-1 -translate-y-1/2 text-muted">+91</span>
            <input
              id="mobile"
              inputMode="numeric"
              autoComplete="tel-national"
              value={mobile}
              onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
              className={`${input} pl-12 ${border("mobile")}`}
              placeholder="98765 43210"
            />
          </div>
          <p className="mt-1.5 text-sm text-muted">એક mobile number પર એક જ Registration થશે.</p>
        </div>

        <div>
          <Label htmlFor="city" gu="વિસ્તાર / શહેર" en="Area / City" optional />
          <input id="city" autoComplete="address-level2" value={city} onChange={(e) => setCity(e.target.value)} className={`${input} border-line`} placeholder="દા.ત. અડાજણ, સુરત" maxLength={60} />
        </div>

        <div>
          <Label gu="કુલ વ્યક્તિ" en={`Max ${maxMembers}`} />
          <div className="mt-2 inline-flex items-stretch overflow-hidden rounded-md border border-line">
            <button type="button" aria-label="Fewer people" onClick={() => setMembers((m) => Math.max(1, m - 1))} disabled={members <= 1} className="w-12 text-xl text-ink hover:bg-cream disabled:text-line">
              −
            </button>
            <output aria-live="polite" className="flex w-14 items-center justify-center border-x border-line py-2.5 text-xl font-semibold">
              {Math.min(members, maxMembers)}
            </output>
            <button type="button" aria-label="More people" onClick={() => setMembers((m) => Math.min(maxMembers, m + 1))} disabled={members >= maxMembers} className="w-12 text-xl text-ink hover:bg-cream disabled:text-line">
              +
            </button>
          </div>
          <p className="mt-1.5 text-sm text-muted">એક જ QR Pass થી બધા સભ્યોને entry મળશે.</p>
        </div>
      </fieldset>

      <div className={`lg:col-start-2 lg:row-span-2 lg:row-start-1 ${error?.field === "zone" ? "rounded-lg ring-2 ring-sindoor" : ""}`}>
        <StadiumMap zones={zones} selectedId={zoneId} onSelect={(id) => setZoneId(id)} linkZoneId={link?.zoneId} readOnly={Boolean(link)} />
      </div>

      <div className="space-y-4 lg:col-start-1 lg:row-start-2 lg:self-start">
        {zone && (
          <p className="flex items-center gap-2.5 text-[15px] text-muted">
            <span className="h-3 w-3 rounded-sm" style={{ background: zone.color }} />
            <span>
              <span className="font-medium text-ink">{zone.nameGu || zone.name}</span>
              {zone.gate && ` · ${zone.gate}`} · {Math.min(members, maxMembers)} વ્યક્તિ
            </span>
          </p>
        )}
        {error && (
          <p role="alert" className="rounded-md border border-sindoor/30 bg-sindoor/5 px-4 py-3 text-[15px] text-sindoor">
            {error.msg}
            {error.field === "mobile" && error.msg.includes("already") && (
              <>
                {" "}
                <Link href="/track" className="font-medium underline">
                  તમારો Pass જુઓ
                </Link>
              </>
            )}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn-press w-full rounded-md bg-saffron-500 px-6 py-4 text-lg font-semibold text-white transition hover:bg-saffron-600 disabled:opacity-60">
          {busy ? "Registration થઈ રહ્યું છે…" : "Free Pass મેળવો"}
        </button>
        <p className="text-center text-sm text-muted">કોઈ payment નથી. Registration પછી તરત QR Pass મળશે.</p>
      </div>
    </form>
  );
}
