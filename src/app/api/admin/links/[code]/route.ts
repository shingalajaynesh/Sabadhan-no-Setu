import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { cleanText, fail, json } from "@/lib/server/http";
import { FreeLink } from "@/lib/server/models";

export const dynamic = "force-dynamic";

// Editable: label, quota, notes, status. Zone is fixed once people have registered through the link.
export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/links/[code]">) {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const { code } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  const link = await FreeLink.findOne({ code: code.toLowerCase() });
  if (!link) return fail("Link not found.", 404);
  if (body.label !== undefined) link.label = cleanText(body.label, 80) || link.label;
  if (body.notes !== undefined) link.notes = cleanText(body.notes, 300);
  if (body.status === "ACTIVE" || body.status === "CLOSED") link.status = body.status;
  if (body.maxSeats !== undefined) {
    const m = Math.max(0, Math.floor(Number(body.maxSeats) || 0));
    if (m !== 0 && m < link.usedSeats) return fail(`Quota can't be lower than seats already used (${link.usedSeats}).`);
    link.maxSeats = m;
  }
  await link.save();
  return json({ ok: true });
}
