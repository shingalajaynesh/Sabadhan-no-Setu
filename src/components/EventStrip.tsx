import Image from "next/image";
import { EVENT } from "@/lib/event";

/** Teal band at the top of the form pages: the poster's title, date and place, then the page's own heading. */
export function EventStrip({ title, note }: { title: string; note?: string }) {
  return (
    <div className="bg-teal-900 text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-end md:justify-between md:py-10">
        <div>
          <h1 className="font-display text-[32px] font-bold leading-tight sm:text-4xl">{title}</h1>
          {note && <p className="mt-2 text-[16px] text-teal-100/85">{note}</p>}
        </div>
        <div className="flex items-center gap-4 border-t border-white/15 pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <Image src="/brand/title-lockup-white.png" alt={EVENT.nameGu} width={660} height={335} sizes="120px" className="h-auto w-[104px] shrink-0" />
          <div className="text-[15px] leading-6">
            <p className="font-semibold text-gold-400">ગુરુવાર, ૧૭ ડીસેમ્બર ૨૦૨૬</p>
            <p className="text-teal-100/85">{EVENT.timeGu}</p>
            <p className="text-teal-100/85">{EVENT.venueGu}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
