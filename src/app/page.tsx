import Image from "next/image";
import Link from "next/link";
import { Footer, LogoStrip, TopBar } from "@/components/Brand";
import { StadiumMap } from "@/components/StadiumMap";
import { VideoFacade } from "@/components/VideoFacade";
import { EVENT, ORGANISERS, SWAMIJI } from "@/lib/event";
import { listZones } from "@/lib/server/service";
import { DEFAULT_ZONES, publicZones, type ZoneView } from "@/lib/zones";

// Served from Vercel's cache and refreshed at most once a minute: visitors never wait for the server or the database.
// The home page only shows zone names and gates; live seat counts are on /register.
export const revalidate = 60;

async function zonesForHome(): Promise<ZoneView[]> {
  try {
    return publicZones(await listZones());
  } catch {
    // Database unreachable (e.g. at build time without MONGODB_URI): show the default layout; the next refresh fixes it.
    return publicZones(DEFAULT_ZONES.map((z) => ({ ...z, booked: 0 })));
  }
}

const PIN = "M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z";
const { sanskrutidham, yuva, vedant, avadh } = ORGANISERS;
const P = "/photos/swamiji";

export default async function Home() {
  const zones = await zonesForHome();
  return (
    <>
      <TopBar />
      <main>
        {/* "Organised by" band: on the poster, the logos come first */}
        <div className="border-b border-line bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
            <LogoStrip size={44} />
            <p className="mt-3 text-center text-sm text-muted">{EVENT.organisedByGu}</p>
          </div>
        </div>

        {/* Hero: a real photograph of Swamiji, the poster's title and date. Only the title and the photo move, once. */}
        <section className="relative overflow-hidden bg-teal-900 text-white">
          <div className="relative aspect-[4/3] w-full md:absolute md:inset-y-0 md:right-0 md:aspect-auto md:w-[58%]">
            <Image
              src={`${P}/hero-leicester.webp`}
              alt={`${EVENT.speakerEn}, Leicester`}
              fill
              priority
              sizes="(min-width: 768px) 58vw, 100vw"
              className="hero-photo object-cover object-[50%_35%]"
            />
            {/* The one gradient allowed: the photo fades into the poster's teal */}
            <div className="absolute inset-0 bg-gradient-to-t from-teal-900 via-teal-900/0 to-teal-900/0 md:bg-gradient-to-r md:from-teal-900 md:via-teal-900/10 md:to-transparent" />
          </div>

          <div className="relative mx-auto max-w-6xl px-5 pb-12 sm:px-6 md:flex md:min-h-[620px] md:items-center md:py-20">
            <div className="-mt-6 max-w-[470px] md:mt-0">
              <h1>
                <span className="sr-only">{EVENT.nameGu}</span>
                <Image src="/brand/title-lockup-white.png" alt="" width={660} height={335} priority className="hero-wipe h-auto w-full max-w-[420px]" />
              </h1>

              <p className="mt-7 font-display text-xl font-semibold leading-snug">{EVENT.speakerGu}</p>
              <p className="text-[15px] text-teal-100/80">લાઇફ કોચ અને પ્રેરણાદાયી વક્તા, BAPS સ્વામિનારાયણ સંસ્થા</p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <span className="rounded-md bg-gold-500 px-4 py-2 font-display text-2xl font-bold text-teal-950">૧૭ ડીસેમ્બર, ૨૦૨૬</span>
                <span className="rounded-md bg-white px-3 py-2 text-[15px] font-semibold text-teal-950">સમય : {EVENT.timeGu}</span>
              </div>
              <a
                href={EVENT.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 text-lg font-medium underline-offset-4 hover:underline"
              >
                <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-gold-400" strokeWidth={1.5}>
                  <path d={PIN} />
                </svg>
                {EVENT.venueGu}
              </a>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
                <Link href="/register" className="btn-press rounded-md bg-saffron-500 px-8 py-4 text-center text-lg font-semibold text-white hover:bg-saffron-600">
                  Pass મેળવો
                </Link>
                <p className="text-center text-[15px] text-teal-100/80 sm:text-left">પ્રવેશ નિઃશુલ્ક છે, પણ Pass જરૂરી છે.</p>
              </div>
            </div>
          </div>
        </section>

        {/* About Swamiji: BAPS's own photos and only what BAPS has published */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 md:py-24">
          <div className="grid items-start gap-10 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div className="order-2 lg:order-1 lg:pt-4">
              <h2 className="font-display text-[30px] font-bold leading-tight text-teal-900 sm:text-4xl">{EVENT.speakerGu}</h2>
              <p className="mt-3 text-[17px] text-muted">BAPS સ્વામિનારાયણ સંસ્થાના સંત, લાઇફ કોચ અને પ્રેરણાદાયી વક્તા.</p>
              <p className="mt-7 text-[18px] leading-8">
                ૨૦૨૫ માં તેમણે યુરોપના ૧૨ દેશોમાં ૨૦ સેમિનાર લીધા. વિષયો હતા Stress Management, The Attitude Factor અને My Family, Happy Family.
              </p>
              <p className="mt-5 text-[18px] leading-8">
                તેમનું પુસ્તક <span className="italic">{SWAMIJI.book}</span> {SWAMIJI.bookPublisher} એ પ્રકાશિત કર્યું છે.
              </p>
              <p className="mt-8 text-sm text-muted">{SWAMIJI.photoCredit}, Life-Enhancing Seminars, UK, ઓક્ટોબર ૨૦૨૩</p>
            </div>

            <div className="order-1 grid grid-cols-[3fr_2fr] gap-2 sm:gap-3 lg:order-2">
              <div className="relative row-span-2 aspect-[4/5] overflow-hidden rounded-[10px]">
                <Image src={`${P}/london-mandir.webp`} alt={`${EVENT.speakerEn}, London`} fill sizes="(min-width: 1024px) 400px, 60vw" className="object-cover object-[35%_50%]" />
              </div>
              <div className="relative overflow-hidden rounded-[10px]">
                <Image src={`${P}/chigwell-thakorji.webp`} alt={`${EVENT.speakerEn}, Chigwell`} fill sizes="(min-width: 1024px) 270px, 40vw" className="object-cover object-[20%_40%]" />
              </div>
              <div className="relative overflow-hidden rounded-[10px]">
                <Image src={`${P}/leicester-gesture.webp`} alt={`${EVENT.speakerEn}, Leicester`} fill sizes="(min-width: 1024px) 270px, 40vw" className="object-cover object-[50%_25%]" />
              </div>
            </div>
          </div>

          <figure className="mt-10 md:mt-14">
            <div className="relative aspect-[16/9] overflow-hidden rounded-[10px] md:aspect-[21/9]">
              <Image src={`${P}/london-audience.webp`} alt="Life-Enhancing Seminar, London" fill sizes="(min-width: 1152px) 1104px, 100vw" className="object-cover object-[50%_60%]" />
            </div>
            <figcaption className="mt-2 text-sm text-muted">Life-Enhancing Seminar, BAPS શ્રી સ્વામિનારાયણ મંદિર, લંડન</figcaption>
          </figure>
        </section>

        {/* Entry + seating */}
        <section className="border-t border-line">
          <div className="mx-auto grid max-w-6xl items-start gap-10 px-5 py-16 sm:px-6 md:py-24 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <div className="max-w-md">
              <h2 className="font-display text-3xl font-bold text-teal-900">Pass કેવી રીતે મેળવવો</h2>
              <p className="mt-5 text-[18px] leading-8">
                <Link href="/register" className="font-semibold text-teal-800 underline underline-offset-4">
                  Registration
                </Link>{" "}
                માં નામ અને mobile number આપો, Pass તરત મળી જશે.
              </p>
              <p className="mt-4 text-[18px] leading-8">ઘરેથી જેટલા લોકો આવવાના હોય, દરેકનો Pass અલગ mobile number થી કઢાવજો.</p>
              <p className="mt-4 text-[18px] leading-8">૧૭ ડીસેમ્બરે તમારા Zone ના Gate પર QR બતાવજો.</p>
              <p className="mt-8 text-[15px] text-muted">
                Pass ખોવાઈ ગયો?{" "}
                <Link href="/track" className="font-medium text-teal-800 underline underline-offset-4">
                  મારો Pass
                </Link>{" "}
                માં mobile number નાખીને પાછો મેળવો.
              </p>
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold text-teal-900 lg:sr-only">બેઠક વ્યવસ્થા</h2>
              <div className="mt-6 lg:mt-0">
                <StadiumMap zones={zones} readOnly />
              </div>
            </div>
          </div>
        </section>

        {/* Sanskrutidham: the cause the evening is for */}
        <section className="bg-cream">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 sm:px-6 md:grid-cols-[5fr_7fr] md:gap-16 md:py-24">
            <div>
              <Image src="/brand/sanskrutidham-logo.png" alt={sanskrutidham.nameGu} width={415} height={195} className="h-auto w-48 mix-blend-multiply" />
              <h2 className="mt-6 font-display text-[28px] font-bold leading-snug text-teal-900">{EVENT.causeGu}</h2>
              <p className="mt-3 text-[18px] text-ink">{EVENT.taglineGu}</p>
              <p className="mt-6 text-[15px] text-muted">{sanskrutidham.addressGu}</p>
              <p className="mt-1 text-[15px] text-muted">
                મુલાકાત માટે:{" "}
                <a href={`tel:${yuva.phone.replace(/\s/g, "")}`} className="font-medium text-teal-800 underline underline-offset-4">
                  {yuva.phone}
                </a>
              </p>
            </div>
            <figure>
              <Image
                src="/brand/mavtar-bhavan.jpg"
                alt="સંસ્કૃતિધામ માવતર ભવન"
                width={812}
                height={116}
                sizes="(min-width: 768px) 600px, 100vw"
                className="h-auto w-full max-w-[600px] rounded-[10px]"
              />
              <figcaption className="mt-2 text-sm text-muted">માવતર ભવન</figcaption>
            </figure>
          </div>
        </section>

        {/* Yuva Sanskruti Charitable Trust: their own words and their own video */}
        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6 md:py-24">
          <div className="grid items-start gap-10 lg:grid-cols-[7fr_5fr] lg:gap-16">
            <div>
              <div className="flex items-center gap-4">
                <Image src="/brand/yuva-sanskruti-trust.png" alt="" width={554} height={554} className="h-16 w-16 shrink-0" />
                <div>
                  <h2 className="font-display text-[26px] font-bold leading-tight text-teal-900">{yuva.nameGu}</h2>
                  <p className="text-sm text-muted">{yuva.regNo}</p>
                </div>
              </div>
              <p className="mt-7 max-w-xl font-display text-xl font-bold leading-relaxed text-ink">&ldquo;{yuva.aimGu}&rdquo;</p>
              <p className="mt-6 max-w-xl text-[18px] leading-8">૨૦૧૬ થી ટ્રસ્ટ વડીલ વંદના યાત્રા, ગૌ-સેવા અને મેડિકલ કેમ્પ જેવાં કામ કરે છે.</p>
              <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
                <a href={yuva.url} target="_blank" rel="noopener noreferrer" className="font-medium text-teal-800 underline underline-offset-4">
                  yuvasanskruti.org
                </a>
                <a href={`tel:${yuva.phone.replace(/\s/g, "")}`} className="text-muted hover:text-teal-900">
                  {yuva.phone}
                </a>
              </p>
            </div>
            <VideoFacade id={yuva.videoId} title={yuva.videoTitleGu} cover="/brand/vadil-vandana-32.jpg" coverW={464} coverH={288} />
          </div>
        </section>

        {/* The other two names on the poster */}
        <section className="border-t border-line">
          <div className="mx-auto max-w-6xl px-5 py-12 sm:px-6">
            <p className="text-sm text-muted">Organised by</p>
            <div className="mt-6 grid gap-10 sm:grid-cols-2 sm:gap-16">
              <div className="flex gap-5">
                <Image src="/brand/vedant-group.png" alt={vedant.name} width={621} height={402} className="h-12 w-auto shrink-0" />
                <div>
                  <p className="font-display text-xl font-bold text-ink">{vedant.name}</p>
                  <p className="text-sm text-muted">{vedant.tagline}</p>
                  <p className="mt-2 text-[16px] leading-7">૨૦૦૮ થી સુરતમાં ઘર, દુકાન અને ઉદ્યોગ માટેના projects.</p>
                  <a href={vedant.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[15px] font-medium text-teal-800 underline underline-offset-4">
                    vedant.group
                  </a>
                </div>
              </div>
              <div className="flex gap-5">
                <Image src="/brand/avadh-elevators.png" alt={avadh.name} width={205} height={115} className="h-10 w-auto shrink-0 mix-blend-multiply" />
                <div>
                  <p className="font-display text-xl font-bold text-ink">{avadh.name}</p>
                  <p className="text-sm text-muted">{avadh.tagline}</p>
                  <p className="mt-2 text-[16px] leading-7">સુરતની lift કંપની. ઘર, ઓફિસ, હોસ્પિટલ અને ફેક્ટરી માટે lift.</p>
                  <a href={avadh.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-[15px] font-medium text-teal-800 underline underline-offset-4">
                    avadhelevators.com
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
