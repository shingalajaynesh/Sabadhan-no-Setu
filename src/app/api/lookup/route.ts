import { connectDb } from "@/lib/server/db";
import { fail, json, normalizeMobile, rateLimit } from "@/lib/server/http";
import { Registration } from "@/lib/server/models";

export const dynamic = "force-dynamic";

// Find a pass: mobile number + name (first word must match), so a phone number alone can't open someone's pass.
export async function POST(req: Request) {
  if (!rateLimit(req, "lookup", 30, 10 * 60 * 1000)) return fail("ઘણી વાર try થયું. થોડી વાર પછી ફરી try કરો.", 429);
  const body = await req.json().catch(() => ({}));
  const mobile = normalizeMobile(body.mobile);
  const first = String(body.name || "").trim().split(/\s+/)[0]?.toLowerCase();
  if (!mobile || !first) return fail("Mobile number અને નામ લખો.");
  await connectDb();
  const reg = await Registration.findOne({ mobile }).lean();
  const regFirst = reg?.name.trim().split(/\s+/)[0]?.toLowerCase();
  if (!reg || regFirst !== first) return fail("આ mobile number અને નામ થી કોઈ Pass મળ્યો નથી.", 404);
  return json({ ok: true, token: reg.token });
}
