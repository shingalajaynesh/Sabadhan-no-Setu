import Image from "next/image";
import Link from "next/link";
import { Footer, LogoStrip, TopBar } from "@/components/Brand";
import { StadiumMap } from "@/components/StadiumMap";
import { EVENT } from "@/lib/event";
import { listZones } from "@/lib/server/service";

export const dynamic = "force-dynamic";

const PIN = "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z";

export default async function Home() {
  const zones = await listZones();
  return (
    <>
      <TopBar />
      <main className="page-in">
        {/* "Organised by" band: on the poster, the logos come first */}
        <div className="border-b border-line bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
            <LogoStrip size={40} />
            <p className="mt-3 text-center text-sm text-muted">{EVENT.organisedByGu}</p>
          </div>
        </div>

        {/* Hero: the poster panel */}
        <section className="relative overflow-hidden bg-teal-900 text-white">
          <div className="mx-auto grid max-w-6xl md:grid-cols-[7fr_5fr]">
            <div className="px-5 pb-10 pt-9 sm:px-6 md:pb-16 md:pt-14">
              <p className="hero-rise text-[15px] text-gold-400" style={{ ["--d" as string]: "0ms" }}>
                {EVENT.causeGu}
              </p>
              <h1 className="mt-5">
                <span className="sr-only">{EVENT.nameGu}</span>
                <Image src="/brand/title-lockup-white.png" alt="" width={660} height={335} priority className="hero-wipe h-auto w-full max-w-[440px]" />
              </h1>

              <div className="hero-rise mt-7 flex flex-wrap items-center gap-3" style={{ ["--d" as string]: "650ms" }}>
                <span className="rounded-md bg-gold-500 px-4 py-2 font-display text-2xl font-bold text-teal-950 sm:text-3xl">૧૭ ડિસેમ્બર, ૨૦૨૬</span>
                <span className="rounded-md bg-white px-3 py-2 text-[15px] font-semibold text-teal-950">{EVENT.timeGu}</span>
              </div>
              <a
                href={EVENT.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="hero-rise mt-5 inline-flex items-center gap-2 text-lg font-semibold underline-offset-4 hover:underline"
                style={{ ["--d" as string]: "750ms" }}
              >
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-gold-400" strokeWidth={1.6}>
                  <path d={PIN} />
                </svg>
                {EVENT.venueGu}
              </a>

              <div className="hero-rise mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6" style={{ ["--d" as string]: "850ms" }}>
                <Link href="/register" className="btn-press rounded-md bg-saffron-500 px-7 py-4 text-center text-lg font-semibold text-white hover:bg-saffron-600">
                  Pass મેળવો
                </Link>
                <p className="text-center text-[15px] text-teal-100/80 sm:text-left">
                  પ્રવેશ નિઃશુલ્ક છે.
                  <br className="hidden sm:block" /> Registration જરૂરી છે.
                </p>
              </div>
            </div>

            {/* Portrait, cut out from the poster, standing on the bottom edge like on the poster */}
            <div className="relative flex items-end justify-center px-5 md:px-0">
              <div className="hero-portrait relative w-full max-w-[340px] md:max-w-[420px]">
                <Image src="/brand/swamiji-cutout.png" alt={EVENT.speakerEn} width={1160} height={1634} priority sizes="(min-width: 768px) 420px, 340px" className="h-auto w-full" />
                <div className="absolute inset-x-0 bottom-0">
                  <p className="mx-auto w-fit bg-white px-4 py-1.5 font-display text-lg font-semibold text-teal-950 sm:text-xl">{EVENT.speakerGu}</p>
                  <p className="bg-teal-950/90 px-4 py-2 text-center text-sm text-white">
                    લાઇફ કોચ અને પ્રેરણાદાયી વક્તા
                    <br />
                    BAPS સ્વામિનારાયણ સંસ્થા
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Entry + seating: one section, asymmetric */}
        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6 md:py-20">
          <div className="grid items-start gap-10 lg:grid-cols-[5fr_7fr] lg:gap-14">
            <div>
              <h2 className="font-display text-3xl font-semibold text-teal-900">પ્રવેશ માટે</h2>
              <ol className="mt-6 space-y-5 text-[17px]">
                <li className="flex gap-4">
                  <span className="font-display text-2xl font-semibold leading-7 text-gold-500">૧</span>
                  <span>
                    <Link href="/register" className="font-semibold text-teal-800 underline-offset-4 hover:underline">
                      Registration
                    </Link>{" "}
                    કરો. દરેક વ્યક્તિ પોતાના mobile number થી અલગ Pass બનાવે.
                  </span>
                </li>
                <li className="flex gap-4">
                  <span className="font-display text-2xl font-semibold leading-7 text-gold-500">૨</span>
                  <span>તમારો QR Pass તરત ખુલશે. તેને download કરી લો.</span>
                </li>
                <li className="flex gap-4">
                  <span className="font-display text-2xl font-semibold leading-7 text-gold-500">૩</span>
                  <span>તમારા Zone ના Gate પર QR બતાવો.</span>
                </li>
              </ol>

              <h3 className="mt-12 font-display text-2xl font-semibold text-teal-900">બેઠક વ્યવસ્થા</h3>
              <ul className="mt-4 divide-y divide-line border-y border-line text-[15px]">
                {zones.map((z) => (
                  <li key={z.id} className="flex items-center gap-3 py-3">
                    <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: z.color }} />
                    <span className="font-medium text-ink">{z.nameGu || z.name}</span>
                    <span className="text-muted">{z.gate}</span>
                    {!z.publicOpen && <span className="ml-auto text-sm text-muted">ફક્ત આમંત્રિત</span>}
                  </li>
                ))}
              </ul>
            </div>
            <StadiumMap zones={zones} readOnly showSeats={false} />
          </div>
        </section>

        {/* Sanskrutidham */}
        <section className="bg-cream">
          <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-14 sm:px-6 md:grid-cols-[4fr_8fr] md:py-16">
            <div>
              <Image src="/brand/sanskrutidham-logo.png" alt="સંસ્કૃતિધામ" width={415} height={195} className="h-auto w-44 mix-blend-multiply" />
              <p className="mt-5 font-display text-2xl font-semibold leading-snug text-teal-900">{EVENT.causeGu}</p>
              <p className="mt-2 text-muted">{EVENT.taglineGu}</p>
            </div>
            <Image src="/brand/mavtar-bhavan.jpg" alt="સંસ્કૃતિધામ માવતર ભવન" width={812} height={116} className="h-auto w-full rounded-md" />
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
