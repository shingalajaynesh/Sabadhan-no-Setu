import { fail, json, rateLimit } from "@/lib/server/http";
import { register } from "@/lib/server/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!rateLimit(req, "register", 60, 10 * 60 * 1000)) return fail("Too many attempts. Please try again in a few minutes.", 429);
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid request.");
  }
  const result = await register({
    name: body.name,
    mobile: body.mobile,
    city: body.city,
    members: body.members,
    zoneId: body.zoneId,
    linkCode: body.linkCode,
    utm: body.utm,
  });
  if (!result.ok) return fail(result.error, result.status, { field: result.field });
  return json({ ok: true, token: result.token, passId: result.passId });
}
