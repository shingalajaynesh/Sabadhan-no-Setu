import { Footer, LogoStrip, TopBar } from "@/components/Brand";
import { RegistrationForm } from "@/components/RegistrationForm";
import { EVENT } from "@/lib/event";
import { listZones } from "@/lib/server/service";

export const dynamic = "force-dynamic";
export const metadata = { title: `Registration · ${EVENT.nameGu} | Free Pass` };

export default async function RegisterPage({ searchParams }: PageProps<"/register">) {
  const sp = await searchParams;
  const utm = typeof sp.utm_source === "string" ? sp.utm_source : typeof sp.src === "string" ? sp.src : "";
  const zones = await listZones();
  return (
    <>
      <TopBar />
      <main className="page-in mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <LogoStrip size={34} className="mb-8" />
        <h1 className="font-display text-3xl font-semibold text-teal-900 sm:text-4xl">Registration</h1>
        <p className="mt-2 text-muted">
          ગુરુવાર, ૧૭ ડિસેમ્બર ૨૦૨૬, {EVENT.timeGu}
          <br />
          {EVENT.venueGu}
        </p>
        <div className="mt-8">
          <RegistrationForm zones={zones} utm={utm} />
        </div>
      </main>
      <Footer />
    </>
  );
}
