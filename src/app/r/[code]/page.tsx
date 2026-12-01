import { notFound } from "next/navigation";
import { Footer, LogoStrip, TopBar } from "@/components/Brand";
import { RegistrationForm } from "@/components/RegistrationForm";
import { EVENT } from "@/lib/event";
import { listZones, resolveLink } from "@/lib/server/service";

export const dynamic = "force-dynamic";
export const metadata = { title: `આમંત્રણ · ${EVENT.nameGu}`, robots: { index: false } };

// Free-seat invitation link: zone is fixed by the link, and seats are counted against the link's quota.
export default async function InvitePage({ params }: PageProps<"/r/[code]">) {
  const { code } = await params;
  const link = await resolveLink(code, true);
  if (!link) notFound();
  const zones = await listZones();
  const info = {
    code: link.code,
    label: link.label,
    zoneId: link.zoneId,
    status: link.status,
    seatsLeft: link.maxSeats ? Math.max(0, link.maxSeats - link.usedSeats) : null,
  };
  return (
    <>
      <TopBar />
      <main className="page-in mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <LogoStrip size={34} className="mb-8" />
        <p className="text-[15px] font-medium text-gold-600">વિશેષ આમંત્રણ</p>
        <h1 className="mt-1 font-display text-3xl font-semibold text-teal-900 sm:text-4xl">{EVENT.nameGu}</h1>
        <p className="mt-2 text-muted">
          ગુરુવાર, ૧૭ ડિસેમ્બર ૨૦૨૬, {EVENT.timeGu}
          <br />
          {EVENT.venueGu}
        </p>
        <div className="mt-8">
          <RegistrationForm zones={zones} link={info} />
        </div>
      </main>
      <Footer />
    </>
  );
}
