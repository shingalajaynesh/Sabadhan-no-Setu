import { Footer, LogoStrip, TopBar } from "@/components/Brand";
import { EventStrip } from "@/components/EventStrip";
import { RegistrationForm } from "@/components/RegistrationForm";
import { EVENT } from "@/lib/event";
import { listZones } from "@/lib/server/service";
import { publicZones } from "@/lib/zones";

export const dynamic = "force-dynamic";
export const metadata = { title: `Registration · ${EVENT.nameGu}` };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const sp = await searchParams;
  const utm = typeof sp.utm_source === "string" ? sp.utm_source : typeof sp.src === "string" ? sp.src : "";
  const zones = publicZones(await listZones());
  return (
    <>
      <TopBar />
      <main>
        <div className="border-b border-line bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
            <LogoStrip size={36} />
          </div>
        </div>
        <EventStrip title="Registration" note="પ્રવેશ નિઃશુલ્ક છે. એક વ્યક્તિ, એક mobile number, એક Pass." />
        <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 md:pt-14 lg:pb-16">
          <RegistrationForm zones={zones} utm={utm} />
        </div>
      </main>
      <Footer />
    </>
  );
}
