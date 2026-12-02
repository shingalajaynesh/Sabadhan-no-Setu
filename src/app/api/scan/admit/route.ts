import { requireRole } from "@/lib/server/auth";
import { cleanText, fail, json } from "@/lib/server/http";
import { passView } from "@/lib/server/scanView";
import { admit } from "@/lib/server/service";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await requireRole("scanner");
  if (!session) return fail("Scanner login required.", 401);
  const body = await req.json().catch(() => ({}));
  const passId = cleanText(body.passId, 20).toUpperCase();
  const count = 1; // one pass = one person
  if (!passId) return fail("Invalid admit request.");
  const r = await admit(passId, count, {
    gate: cleanText(body.gate || session.label, 40),
    deviceId: cleanText(body.deviceId, 60),
    requestId: cleanText(body.requestId, 80),
  });
  const pass = await passView(passId);
  if (!r.ok) {
    const msg = r.result === "cancelled" ? "Pass is cancelled." : r.result === "not_found" ? "Pass not found." : "Already entered.";
    return json({ ok: false, result: r.result, error: msg, pass });
  }
  return json({ ok: true, result: "admitted", pass });
}
