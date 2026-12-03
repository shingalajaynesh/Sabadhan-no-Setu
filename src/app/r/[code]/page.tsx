import { notFound } from "next/navigation";
import { Footer, LogoStrip, TopBar } from "@/components/Brand";
import { EventStrip } from "@/components/EventStrip";
import { RegistrationForm } from "@/components/RegistrationForm";
import { EVENT } from "@/lib/event";
import { listZones, resolveLink } from "@/lib/server/service";
import { publicZones } from "@/lib/zones";

export const dynamic = "force-dynamic";
export const metadata = { title: `આમંત્રણ · ${EVENT.nameGu}`, robots: { index: false } };

// Free-seat invitation link: zone is fixed by the link, and seats are counted against the link's quota.
export default async function InvitePage({ params }: PageProps<"/r/[code]">) {
  const { code } = await params;
  const link = await resolveLink(code, true);
  if (!link) notFound();
  const zones = publicZones(await listZones());
  const info = {
    code: link.code,
    label: link.label,
    zoneId: link.zoneId,
    status: link.status,
  };
  return (
    <>
      <TopBar />
      <main>
        <div className="border-b border-line bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
            <LogoStrip size={36} />
          </div>
        </div>
        <EventStrip title="વિશેષ આમંત્રણ" note={`${info.label} માટે. પ્રવેશ નિઃશુલ્ક છે.`} />
        <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 md:pt-14 lg:pb-16">
          <RegistrationForm zones={zones} link={info} />
        </div>
      </main>
      <Footer />
    </>
  );
}
