import Image from "next/image";
import Link from "next/link";
import { EVENT } from "@/lib/event";

// The four organiser / co-organiser marks. Every public surface shows all four (event marketing requirement).
export const LOGOS = [
  { src: "/brand/yuva-sanskruti-trust.png", alt: "યુવા સંસ્કૃતિ ચેરીટેબલ ટ્રસ્ટ, સુરત", w: 554, h: 554, ratio: 1 },
  { src: "/brand/sanskrutidham-logo.png", alt: "સંસ્કૃતિધામ", w: 415, h: 195, ratio: 415 / 195 },
  { src: "/brand/vedant-group.png", alt: "Vedant Group", w: 330, h: 230, ratio: 330 / 230 },
  { src: "/brand/avadh-elevators.png", alt: "Avadh Elevators", w: 205, h: 115, ratio: 205 / 115 },
] as const;

/** Row of all four logos, optically balanced by aspect ratio. size = rendered height in px of the round trust seal. */
export function LogoStrip({ size = 44, className = "" }: { size?: number; className?: string }) {
  return (
    <ul className={`flex flex-wrap items-center justify-center gap-x-6 gap-y-3 sm:gap-x-10 ${className}`} aria-label="આયોજક અને સહયોગી">
      {LOGOS.map((l) => {
        // wide marks get a bit less height so all four read with similar visual weight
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
    <header className="no-print sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur-md supports-[backdrop-filter]:bg-white/75">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-2.5" aria-label="હોમ પેજ">
          <Image src="/brand/yuva-sanskruti-trust.png" alt="" width={34} height={34} className="shrink-0" />
          <span className="truncate font-display text-lg font-semibold text-teal-900 sm:text-xl">{EVENT.nameGu}</span>
        </Link>
        <nav className="flex shrink-0 items-center gap-1 text-[15px] font-medium">
          <Link href="/track" className="rounded-md px-3 py-2 text-muted transition-colors hover:text-teal-900">
            મારો પાસ
          </Link>
          <Link href="/register" className="btn-press rounded-md bg-saffron-500 px-4 py-2 text-white transition-colors hover:bg-saffron-600">
            Register
          </Link>
        </nav>
      </div>
    </header>
  );
}

/** Kept for existing imports. */
export function Organisers() {
  return <LogoStrip size={64} />;
}

export function Footer() {
  return (
    <footer className="no-print mt-16 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <p className="mb-5 text-center text-sm text-muted">આયોજક અને સહયોગી</p>
        <LogoStrip size={52} />
        <div className="mt-10 grid gap-6 border-t border-line pt-8 text-[15px] text-muted sm:grid-cols-3">
          <div>
            <p className="font-display text-xl font-semibold text-teal-900">{EVENT.nameGu}</p>
            <p className="mt-1">{EVENT.taglineGu}</p>
          </div>
          <div>
            <p className="font-medium text-ink">ગુરુવાર, ૧૭ ડિસેમ્બર ૨૦૨૬</p>
            <p>{EVENT.timeGu}</p>
            <p>Indoor Stadium, Athwalines, Surat</p>
          </div>
          <div>
            <p>Entry free છે. દરેક વ્યક્તિ માટે registration જરૂરી છે.</p>
            <p className="mt-2 text-sm">યુવા સંસ્કૃતિ ચેરીટેબલ ટ્રસ્ટ (E/9077/સુરત) · સંસ્કૃતિધામ</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
