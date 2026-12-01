import Image from "next/image";
import Link from "next/link";
import { EVENT } from "@/lib/event";

// The four organiser / co-organiser marks, in poster order. Every screen shows all four (see DESIGN_RULES.md §2).
export const LOGOS = [
  { src: "/brand/yuva-sanskruti-trust.png", alt: "યુવા સંસ્કૃતિ ચેરીટેબલ ટ્રસ્ટ, સુરત", w: 554, h: 554, ratio: 1 },
  { src: "/brand/sanskrutidham-logo.png", alt: "સંસ્કૃતિધામ", w: 415, h: 195, ratio: 415 / 195 },
  { src: "/brand/vedant-group.png", alt: "Vedant Group", w: 330, h: 230, ratio: 330 / 230 },
  { src: "/brand/avadh-elevators.png", alt: "Avadh Elevators", w: 205, h: 115, ratio: 205 / 115 },
] as const;

/** All four logos, optically balanced. `size` is the height of the round trust seal in px. Always on white. */
export function LogoStrip({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <ul className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-3 sm:gap-x-10 ${className}`} aria-label="આયોજક">
      {LOGOS.map((l) => {
        const h = l.ratio === 1 ? size : Math.round(size * (l.ratio > 2 ? 0.82 : 0.9));
        return (
          <li key={l.src} className="shrink-0">
            <Image src={l.src} alt={l.alt} width={l.w} height={l.h} style={{ height: h, width: "auto" }} className="mix-blend-multiply" />
          </li>
        );
      })}
    </ul>
  );
}

export function TopBar() {
  return (
    <header className="no-print sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5">
          <Image src="/brand/yuva-sanskruti-trust.png" alt="" width={32} height={32} className="shrink-0" />
          <span className="truncate font-display text-lg font-semibold text-teal-900 sm:text-xl">{EVENT.nameGu}</span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1 text-[15px] font-medium">
          <Link href="/track" className="rounded-md px-3 py-2 text-muted transition-colors hover:text-teal-900">
            મારો Pass
          </Link>
          <Link href="/register" className="btn-press rounded-md bg-teal-800 px-4 py-2 text-white hover:bg-teal-900">
            Registration
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="no-print border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-10 sm:px-6">
        <LogoStrip size={40} className="sm:gap-x-14" />
        <div className="mt-10 grid gap-8 border-t border-line pt-8 text-[15px] text-muted md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl font-semibold text-teal-900">{EVENT.nameGu}</p>
            <p className="mt-2 max-w-sm">યુવા સંસ્કૃતિ ચેરીટેબલ ટ્રસ્ટ અને સંસ્કૃતિધામ દ્વારા આયોજિત</p>
          </div>
          <div>
            <p className="font-medium text-ink">ગુરુવાર, ૧૭ ડિસેમ્બર ૨૦૨૬</p>
            <p>{EVENT.timeGu}</p>
            <a href={EVENT.mapsUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:text-teal-900 hover:underline">
              {EVENT.venueGu}
            </a>
          </div>
          <nav className="flex flex-col gap-1.5">
            <Link href="/register" className="hover:text-teal-900">
              Registration
            </Link>
            <Link href="/track" className="hover:text-teal-900">
              મારો Pass
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
