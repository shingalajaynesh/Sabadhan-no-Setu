import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { LogoStrip, TopBar } from "@/components/Brand";
import { PassActions } from "@/components/PassActions";
import { EVENT } from "@/lib/event";
import { connectDb } from "@/lib/server/db";
import { maskMobile } from "@/lib/server/http";
import { Registration, Zone } from "@/lib/server/models";
import { signPass } from "@/lib/server/qr";

export const dynamic = "force-dynamic";
export const metadata = { title: `My Pass · ${EVENT.nameGu}`, robots: { index: false } };

export default async function PassPage({ params, searchParams }: PageProps<"/pass/[token]">) {
  const { token } = await params;
  const isNew = (await searchParams).new === "1";
  if (!/^[A-Za-z0-9_-]{10,40}$/.test(token)) notFound();
  await connectDb();
  const reg = await Registration.findOne({ token }).lean();
  if (!reg) notFound();
  const zone = await Zone.findOne({ id: reg.zoneId }).lean();
  const qrText = signPass(reg.passId, reg.token);
  const qr = await QRCode.toDataURL(qrText, { errorCorrectionLevel: "M", margin: 1, width: 640, color: { dark: "#0D3B42", light: "#FFFFFF" } });
  const cancelled = reg.status !== "active";
  const used = reg.admittedCount >= reg.members;
  const zoneName = zone?.nameGu || zone?.name || reg.zoneId;

  return (
    <>
      <TopBar />
      <main className="page-in px-4 py-6 sm:py-8">
        <div className="mx-auto max-w-md">
          {isNew && !cancelled && (
            <div role="status" className="no-print mb-5 border-l-2 border-teal-800 bg-white px-4 py-3">
              <p className="font-semibold text-ink">Registration સફળ થયું</p>
              <p className="text-[15px] text-muted">આ Pass હમણાં જ save કરો: download કરો અથવા WhatsApp પર મોકલો.</p>
            </div>
          )}

          <article id="pass" className="overflow-hidden rounded-lg border border-line bg-white shadow-sm">
            <header className="bg-teal-900 px-6 pb-6 pt-6 text-center text-white">
              <Image src="/brand/title-lockup-white.png" alt={EVENT.nameGu} width={660} height={335} className="mx-auto h-auto w-56" priority />
              <p className="mt-4 font-medium">ગુરુવાર, ૧૭ ડિસેમ્બર ૨૦૨૬</p>
              <p className="text-sm text-teal-100/80">
                {EVENT.timeGu} · {EVENT.venueGu}
              </p>
            </header>

            <div className="px-6 pb-6 pt-6">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm text-muted">Entry Pass</p>
                  <p className="truncate font-display text-2xl font-semibold text-ink">{reg.name}</p>
                  <p className="text-sm text-muted">
                    {maskMobile(reg.mobile)}
                    {reg.city ? ` · ${reg.city}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-display text-3xl font-semibold leading-none text-ink">{reg.members}</p>
                  <p className="text-sm text-muted">વ્યક્તિ</p>
                </div>
              </div>

              <div className="relative mx-auto mt-5 w-full max-w-[260px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt={`QR code for pass ${reg.passId}`} className={`aspect-square w-full ${cancelled ? "opacity-15" : ""}`} />
                {cancelled && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="rounded border-2 border-sindoor bg-white px-4 py-1.5 text-xl font-semibold text-sindoor">રદ થયેલ / CANCELLED</span>
                  </span>
                )}
              </div>
              <p className="mt-2 text-center font-mono text-base tracking-[0.2em] text-ink">{reg.passId}</p>

              <dl className="mt-5 grid grid-cols-2 divide-x divide-line border-y border-line text-center">
                <div className="py-3">
                  <dt className="text-sm text-muted">Zone</dt>
                  <dd className="mt-0.5 flex items-center justify-center gap-2 text-lg font-semibold text-ink">
                    <span className="h-3 w-3 rounded-sm" style={{ background: zone?.color || "#0F4C55" }} />
                    {zoneName}
                  </dd>
                </div>
                <div className="py-3">
                  <dt className="text-sm text-muted">Entry Gate</dt>
                  <dd className="mt-0.5 text-lg font-semibold text-ink">{zone?.gate || "—"}</dd>
                </div>
              </dl>

              {used && !cancelled && (
                <p className="mt-4 text-center text-[15px] font-medium text-teal-800">
                  Entry થઈ ગઈ ({reg.admittedCount}/{reg.members})
                </p>
              )}

              <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-muted">
                <li>તમારા Zone ના Gate પર આ QR બતાવો. બધા {reg.members} સભ્યો માટે એક જ વાર scan થશે.</li>
                <li>કૃપા કરીને સમયસર પહોંચો. Zone ની અંદર બેઠક પહેલા આવો, પહેલા મેળવોના ધોરણે છે.</li>
                <li>આ Pass free છે અને વેચાણ માટે નથી.</li>
              </ul>
            </div>
            <footer className="border-t border-line px-4 py-4">
              <LogoStrip size={30} className="gap-x-5!" />
            </footer>
          </article>

          {!cancelled && (
            <PassActions qr={qr} data={{ name: reg.name, passId: reg.passId, members: reg.members, zone: zoneName, gate: zone?.gate || "", color: zone?.color || "#0F4C55" }} />
          )}
          <p className="no-print mt-5 text-center text-sm text-muted">
            આ page ખોવાઈ જાય તો{" "}
            <Link href="/track" className="font-medium text-teal-800 underline">
              તમારો Pass
            </Link>{" "}
            માં mobile number થી ફરી ખોલી શકો છો.
          </p>
        </div>
      </main>
    </>
  );
}
