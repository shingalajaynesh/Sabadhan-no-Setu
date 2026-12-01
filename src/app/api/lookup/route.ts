import { connectDb } from "@/lib/server/db";
import { fail, json, normalizeMobile, rateLimit } from "@/lib/server/http";
import { Registration } from "@/lib/server/models";

export const dynamic = "force-dynamic";

// Find a pass: mobile number + first name must both match, so a phone number alone can't open someone's pass.
export async function POST(req: Request) {
  if (!rateLimit(req, "lookup", 30, 10 * 60 * 1000)) return fail("Too many attempts. Please try again later.", 429);
  const body = await req.json().catch(() => ({}));
  const mobile = normalizeMobile(body.mobile);
  const first = String(body.name || "").trim().split(/\s+/)[0]?.toLowerCase();
  if (!mobile || !first) return fail("Enter your mobile number and first name.");
  await connectDb();
  const reg = await Registration.findOne({ mobile }).lean();
  const regFirst = reg?.name.trim().split(/\s+/)[0]?.toLowerCase();
  if (!reg || regFirst !== first) return fail("No registration found for these details.", 404);
  return json({ ok: true, token: reg.token });
}
