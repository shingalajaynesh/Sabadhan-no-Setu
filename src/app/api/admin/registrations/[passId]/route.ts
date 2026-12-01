import { requireRole } from "@/lib/server/auth";
import { fail, json } from "@/lib/server/http";
import { setRegistrationStatus } from "@/lib/server/service";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/registrations/[passId]">) {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  const { passId } = await ctx.params;
  const body = await req.json().catch(() => ({}));
  if (body.status !== "active" && body.status !== "cancelled") return fail("Invalid status.");
  const r = await setRegistrationStatus(passId.toUpperCase(), body.status);
  if (!r.ok) return fail(r.error, 409);
  return json({ ok: true });
}
