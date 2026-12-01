import Image from "next/image";
import Link from "next/link";
import { Footer, LogoStrip, TopBar } from "@/components/Brand";
import { Reveal } from "@/components/Reveal";
import { StadiumMap } from "@/components/StadiumMap";
import { EVENT } from "@/lib/event";
import { listZones } from "@/lib/server/service";

export const dynamic = "force-dynamic";

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="mt-1 h-5 w-5 shrink-0 fill-none stroke-gold-400" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}
const ICONS = {
  date: "M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z",
  time: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  venue: "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
};

const STEPS = [
  ["Registration કરો", `તમારું નામ, mobile number અને કેટલા લોકો આવશો તે લખો (${EVENT.maxMembers} સુધી).`],
  ["QR Pass મેળવો", "Registration પછી તરત જ તમારો Pass ખુલશે. તેને download કરો અથવા WhatsApp પર save કરો."],
  ["Gate પર બતાવો", "Gate પર QR એક વાર scan થશે અને Pass પરના બધા સભ્યો સાથે entry મળશે."],
];

export default async function Home() {
  const zones = await listZones();
  return (
    <>
      <TopBar />
      <main className="page-in">
        {/* Organisers band, as on the poster */}
        <section aria-label="આયોજક" className="border-b border-line bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-5">
            <LogoStrip size={40} />
          </div>
        </section>

        {/* Hero */}
        <section className="bg-teal-900 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-12 pt-10 sm:px-6 md:grid-cols-[1.15fr_1fr] md:items-center md:py-16">
            <div>
              <p className="text-[15px] leading-snug text-teal-100/85">{EVENT.causeGu}</p>
              <h1 className="sr-only">
                {EVENT.nameGu} ({EVENT.nameEn})
              </h1>
              <Image src="/brand/title-lockup-white.png" alt="" width={660} height={335} priority className="mt-5 h-auto w-full max-w-[420px]" />

              <ul className="mt-8 space-y-4">
                <li className="flex gap-3">
                  <Icon d={ICONS.date} />
                  <span>
                    <span className="block text-lg font-medium">ગુરુવાર, ૧૭ ડિસેમ્બર ૨૦૨૬</span>
                    <span className="block text-sm text-teal-100/70">Thursday, 17 December 2026</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <Icon d={ICONS.time} />
                  <span>
                    <span className="block text-lg font-medium">{EVENT.timeGu}</span>
                    <span className="block text-sm text-teal-100/70">{EVENT.timeEn}</span>
                  </span>
                </li>
                <li className="flex gap-3">
                  <Icon d={ICONS.venue} />
                  <a href={EVENT.mapsUrl} target="_blank" rel="noopener noreferrer" className="group">
                    <span className="block text-lg font-medium underline-offset-4 group-hover:underline">{EVENT.venueGu}</span>
                    <span className="block text-sm text-teal-100/70">Pandit Dindayal Upadhyay Indoor Stadium, Athwalines · Map ખોલો</span>
                  </a>
                </li>
              </ul>

              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                <Link href="/register" className="btn-press rounded-md bg-saffron-500 px-6 py-4 text-center text-[17px] font-semibold text-white hover:bg-saffron-600">
                  Free Registration કરો
                </Link>
                <Link href="/track" className="py-2 text-center text-[15px] text-teal-100 underline-offset-4 hover:underline sm:text-left">
                  Registration થઈ ગયું છે? તમારો Pass જુઓ
                </Link>
              </div>
              <p className="mt-4 text-center text-sm text-teal-100/70 sm:text-left">Entry free · એક Pass પર {EVENT.maxMembers} વ્યક્તિ સુધી</p>
            </div>

            <figure className="mx-auto w-full max-w-[420px] md:max-w-none">
              <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-teal-950">
                <Image
                  src="/brand/swamiji-hd.jpg"
                  alt={EVENT.speakerEn}
                  fill
                  sizes="(min-width: 768px) 42vw, 92vw"
                  quality={90}
                  className="object-cover object-[50%_12%]"
                  priority
                />
              </div>
              <figcaption className="mt-4 border-l-2 border-gold-400 pl-4">
                <p className="font-display text-2xl font-semibold">{EVENT.speakerGu}</p>
                <p className="text-sm text-teal-100/80">{EVENT.speakerRoleGu}</p>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* About */}
        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20">
          <Reveal className="grid gap-6 md:grid-cols-[1fr_1.4fr] md:gap-12">
            <h2 className="font-display text-3xl font-semibold leading-tight text-teal-900 sm:text-4xl">પેઢીઓ વચ્ચેનો પ્રેમભર્યો સેતુ</h2>
            <div className="space-y-4 text-[17px]">
              <p className="text-ink/85">
                માતા-પિતા અને વડીલો પ્રત્યે પ્રેમ, આદર અને સેવાની ભાવનાને ઉજાગર કરતી એક પ્રેરણાદાયી સાંજ. {EVENT.speakerGu} આ પ્રસંગે પ્રેરણાદાયી વક્તવ્ય આપશે.
              </p>
              <p className="text-muted">આ કાર્યક્રમ યુવા સંસ્કૃતિ ચેરીટેબલ ટ્રસ્ટ અને સંસ્કૃતિધામ (માવતર ભવન, ૫૦૦ વૃદ્ધ માવતરોનો આશરો) દ્વારા આયોજિત છે.</p>
            </div>
          </Reveal>
        </section>

        {/* Steps */}
        <section className="border-y border-line bg-white">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
            <Reveal>
              <h2 className="font-display text-2xl font-semibold text-teal-900 sm:text-3xl">Entry કેવી રીતે મળશે</h2>
            </Reveal>
            <ol className="mt-8 grid gap-8 sm:grid-cols-3">
              {STEPS.map(([t, d], i) => (
                <Reveal as="li" key={t} delay={i * 90} className="border-t-2 border-teal-800 pt-4">
                  <p className="font-display text-sm font-semibold text-gold-600">Step {i + 1}</p>
                  <p className="mt-1 text-lg font-semibold text-ink">{t}</p>
                  <p className="mt-1 text-[15px] text-muted">{d}</p>
                </Reveal>
              ))}
            </ol>
          </div>
        </section>

        {/* Seating */}
        <section className="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20">
          <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.3fr]">
            <Reveal>
              <h2 className="font-display text-3xl font-semibold text-teal-900">બેઠક વ્યવસ્થા</h2>
              <p className="mt-3 text-muted">Stadium ચાર Zone માં વહેંચાયેલું છે અને દરેક Zone નો અલગ entry Gate છે. તમારો Zone અને Gate તમારા Pass પર લખેલો હશે.</p>
              <table className="mt-6 w-full text-[15px]">
                <tbody>
                  {zones.map((z) => (
                    <tr key={z.id} className="border-b border-line">
                      <td className="py-3">
                        <span className="mr-3 inline-block h-3 w-3 rounded-sm align-middle" style={{ background: z.color }} />
                        <span className="font-medium">{z.nameGu || z.name}</span>
                      </td>
                      <td className="py-3 text-muted">{z.gate}</td>
                      <td className="py-3 text-right text-muted">{z.publicOpen ? "Public" : "Invite only"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Reveal>
            <Reveal delay={120}>
              <StadiumMap zones={zones} readOnly showSeats={false} />
            </Reveal>
          </div>
        </section>

        {/* Cause */}
        <section className="bg-white">
          <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 sm:py-20">
            <Reveal className="grid items-center gap-8 md:grid-cols-[1fr_1.2fr] md:gap-12">
              <div>
                <Image src="/brand/sanskrutidham-logo.png" alt="સંસ્કૃતિધામ" width={415} height={195} className="h-auto w-40 sm:w-44" />
                <h2 className="mt-5 font-display text-3xl font-semibold leading-tight text-teal-900">{EVENT.causeGu}</h2>
                <p className="mt-3 text-muted">{EVENT.taglineGu}</p>
              </div>
              <figure>
                <div className="overflow-hidden rounded-lg border border-line">
                  <Image src="/brand/mavtar-bhavan.jpg" alt="સંસ્કૃતિધામ માવતર ભવન" width={812} height={116} className="h-auto w-full" />
                </div>
                <figcaption className="mt-2 text-sm text-muted">માવતર ભવન, સંસ્કૃતિધામ</figcaption>
              </figure>
            </Reveal>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-14 text-center sm:px-6">
          <Reveal>
            <p className="font-display text-2xl font-semibold text-teal-900 sm:text-3xl">આપના પરિવાર સાથે જરૂર પધારો</p>
            <Link href="/register" className="btn-press mt-6 inline-block rounded-md bg-teal-800 px-7 py-4 text-[17px] font-semibold text-white hover:bg-teal-900">
              હમણાં જ Registration કરો
            </Link>
          </Reveal>
        </section>
      </main>
      <Footer />
    </>
  );
}
