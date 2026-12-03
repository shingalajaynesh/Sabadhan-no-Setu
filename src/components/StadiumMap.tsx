"use client";

import { useState } from "react";
import { seatsLeft, type MapArea, type ZoneView } from "@/lib/zones";

// Same Pandit Dindayal Upadhyay Indoor Stadium geometry as the Ek Duje Ke Liye 25 Oct map,
// regrouped into 4 areas: centre floor, side boxes, side flanks, upper bowl.
const CX = 355;
const CY = 360;

function sector(rIn: number, rOut: number, a0: number, a1: number) {
  const r = (d: number) => (Math.PI / 180) * d;
  const p = (rad: number, a: number) => `${(CX + rad * Math.cos(r(a))).toFixed(1)} ${(CY + rad * Math.sin(r(a))).toFixed(1)}`;
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0;
  return `M ${p(rOut, a0)} A ${rOut} ${rOut} 0 ${large} 1 ${p(rOut, a1)} L ${p(rIn, a1)} A ${rIn} ${rIn} 0 ${large} 0 ${p(rIn, a0)} Z`;
}

const SHAPES: Record<MapArea, { paths: string[]; rects?: { x: number; y: number; w: number; h: number }[]; polys?: string[]; label: { x: number; y: number }[] }> = {
  bowl: {
    paths: [
      sector(265, 332, -142, -108), sector(265, 332, -104, -76), sector(265, 332, -72, -38),
      sector(212, 260, -142, -108), sector(212, 260, -104, -76), sector(212, 260, -72, -38),
    ],
    label: [{ x: CX, y: CY - 299 }],
  },
  flanks: {
    paths: [sector(268, 332, -205, -147), sector(218, 264, -205, -147), sector(268, 332, -33, 25), sector(218, 264, -33, 25)],
    label: [{ x: 56, y: 330 }, { x: 654, y: 330 }],
  },
  boxes: {
    paths: [],
    polys: ["168,260 248,235 248,416 168,416", "542,260 462,235 462,416 542,416"],
    label: [{ x: 208, y: 330 }, { x: 502, y: 330 }],
  },
  floor: {
    paths: [],
    rects: [{ x: 258, y: 236, w: 194, h: 80 }, { x: 258, y: 324, w: 194, h: 148 }],
    label: [{ x: CX, y: 360 }],
  },
};

/** Short upright label drawn on the map (A–D); full names live in the legend. */
const mapCode = (z: ZoneView) => z.id.replace(/^zone-/, "").toUpperCase().slice(0, 2);

export type ZoneLock = "ok" | "full" | "invite" | "other-link";

export function zoneLock(z: ZoneView, linkZoneId?: string | null): ZoneLock {
  if (linkZoneId) return z.id === linkZoneId ? (seatsLeft(z) > 0 ? "ok" : "full") : "other-link";
  if (!z.publicOpen) return "invite";
  return seatsLeft(z) > 0 ? "ok" : "full";
}

const LOCK_TEXT: Record<ZoneLock, string> = {
  ok: "",
  full: "Housefull",
  invite: "ફક્ત આમંત્રિત",
  "other-link": "આ Pass માટે નહીં",
};

export function StadiumMap({
  zones,
  selectedId,
  onSelect,
  linkZoneId,
  readOnly = false,
  showSeats = false,
  adminView = false,
  bare = false,
}: {
  zones: ZoneView[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  linkZoneId?: string | null;
  readOnly?: boolean;
  showSeats?: boolean;
  adminView?: boolean; // organisers see every zone in its colour, regardless of public/invite access
  bare?: boolean; // just the drawing: no card, no header, no legend (the page shows its own zone list)
}) {
  const lockOf = (z: ZoneView): ZoneLock => (adminView ? (seatsLeft(z) > 0 ? "ok" : "full") : zoneLock(z, linkZoneId));
  const [hover, setHover] = useState<string | null>(null);
  const focusId = hover || selectedId || null;
  const focus = zones.find((z) => z.id === focusId) || null;

  const pick = (z: ZoneView) => {
    if (readOnly || !onSelect) return;
    if (lockOf(z) !== "ok") return;
    onSelect(z.id);
  };

  return (
    <div className={readOnly || bare ? "" : "rounded-lg border border-line bg-white p-4 sm:p-6"}>
      {!readOnly && !bare && (
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-semibold text-teal-900">Stadium Map</h3>
          <p className="text-sm text-muted">Indoor Stadium, Athwalines, Surat</p>
        </div>
        {focus && (
          <div className="flex items-center gap-2.5 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: lockOf(focus) === "ok" ? focus.color : "#B9BFC0" }} />
            <div className="leading-snug">
              <div className="font-semibold text-ink">{focus.nameGu || focus.name}</div>
              <div className="text-muted">
                {focus.gate}
                {showSeats && lockOf(focus) === "ok" && <> · {seatsLeft(focus).toLocaleString("en-IN")} seats બાકી</>}
                {lockOf(focus) !== "ok" && <> · {LOCK_TEXT[lockOf(focus)]}</>}
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      <div className={`mx-auto w-full max-w-[520px] ${readOnly || bare ? "" : "mt-4"}`}>
        <svg viewBox="0 10 710 700" className="block h-auto w-full select-none" role="group" aria-label="Indoor Stadium seating map">
          <defs>
            <clipPath id="sm-clip">
              <rect x="0" y="0" width="710" height="720" />
            </clipPath>
          </defs>
          <g clipPath="url(#sm-clip)">
            <circle cx={CX} cy={CY} r="336" fill="#F7F5F0" stroke="#E3DED3" strokeWidth="2" />
            {zones.map((z) => {
              const shape = SHAPES[z.area];
              const lock = lockOf(z);
              const disabled = lock !== "ok";
              const selected = selectedId === z.id;
              const hovered = hover === z.id;
              const style: React.CSSProperties = {
                fill: disabled ? "#D5D8D6" : z.color,
                stroke: selected ? "#1C2B2E" : "#ffffff",
                strokeWidth: selected ? 3 : 2,
                // When a zone is chosen, the others step back so the choice reads at a glance.
                opacity: selected || hovered ? 1 : selectedId ? 0.4 : 0.92,
                cursor: readOnly ? "default" : disabled ? "not-allowed" : "pointer",
                transition: "opacity 180ms cubic-bezier(0.22, 0.8, 0.24, 1)",
              };
              return (
                <g
                  key={z.id}
                  role={readOnly ? undefined : "button"}
                  tabIndex={readOnly ? -1 : 0}
                  aria-label={`${z.name}${disabled ? `, ${LOCK_TEXT[lock]}` : ""}`}
                  aria-pressed={readOnly ? undefined : selected}
                  aria-disabled={disabled || undefined}
                  onClick={() => pick(z)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      pick(z);
                    }
                  }}
                  onMouseEnter={() => setHover(z.id)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(z.id)}
                  onBlur={() => setHover(null)}
                >
                  {shape.paths.map((d, i) => <path key={i} d={d} style={style} />)}
                  {shape.polys?.map((pts, i) => <polygon key={i} points={pts} style={style} />)}
                  {shape.rects?.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx="5" style={style} />)}
                  {shape.label.map((l, i) => (
                    <text
                      key={i}
                      x={l.x}
                      y={l.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={lock === "ok" ? "#fff" : "#7A8486"}
                      fontSize={z.area === "floor" ? 44 : 34}
                      fontWeight={600}
                      fontFamily="var(--font-heading)"
                      style={{ pointerEvents: "none" }}
                    >
                      {mapCode(z)}
                    </text>
                  ))}
                </g>
              );
            })}
            <rect x="258" y="485" width="194" height="62" rx="3" fill="#1C2B2E" />
            <text x={CX} y="516" textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize="18" fontWeight="600" letterSpacing="3" fontFamily="var(--font-body)">
              મંચ · STAGE
            </text>
          </g>
        </svg>
      </div>

      {bare ? null : readOnly ? (
        // Read-only: a plain one-line legend, no cards.
        <ul className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[15px]">
          {zones.map((z) => (
            <li key={z.id} className="flex items-center gap-2">
              <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: z.color }} />
              <span className="font-medium text-ink">{z.nameGu || z.name}</span>
              {z.gate && <span className="text-muted">{z.gate}</span>}
            </li>
          ))}
        </ul>
      ) : (
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {zones.map((z) => {
          const lock = lockOf(z);
          const selected = selectedId === z.id;
          return (
            <li key={z.id}>
              <button
                type="button"
                disabled={readOnly || lock !== "ok"}
                onClick={() => pick(z)}
                className={`flex min-h-12 w-full items-center gap-2.5 rounded-md border px-3 py-2 text-left transition ${
                  selected ? "border-ink bg-white ring-1 ring-ink" : "border-line bg-white enabled:hover:border-muted"
                } disabled:cursor-not-allowed ${lock !== "ok" ? "text-muted" : ""}`}
              >
                <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: lock === "ok" ? z.color : "#D5D8D6" }} />
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-[15px] font-semibold">{z.nameGu || z.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {lock === "ok" ? (showSeats ? `${seatsLeft(z).toLocaleString("en-IN")} seats બાકી` : z.gate || "") : LOCK_TEXT[lock]}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      )}
    </div>
  );
}
