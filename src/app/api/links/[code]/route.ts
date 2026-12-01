import { fail, json } from "@/lib/server/http";
import { resolveLink } from "@/lib/server/service";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/links/[code]">) {
  const { code } = await ctx.params;
  const link = await resolveLink(code);
  if (!link) return fail("This invitation link is not valid.", 404);
  return json({ ok: true, link: { code: link.code, label: link.label, zoneId: link.zoneId, status: link.status, seatsLeft: link.maxSeats ? Math.max(0, link.maxSeats - link.usedSeats) : null } });
}
