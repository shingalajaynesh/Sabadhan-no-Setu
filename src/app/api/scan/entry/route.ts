import { after } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { entry, logScan } from "@/lib/server/gate";
import { cleanText, fail, json } from "@/lib/server/http";
import { verifyPass } from "@/lib/server/qr";

export const dynamic = "force-dynamic";

const REASONS: Record<string, string> = {
  format: "Not a Sambandho no Setu pass.",
  signature: "Fake or edited QR.",
  wrong_event: "Pass is for a different event.",
};

/**
 * One request per scan: verify the signed QR and let the person in, atomically.
 * Body: { qr } from the camera, or { passId } from manual search; plus requestId, deviceId, gate.
 */
export async function POST(req: Request) {
  const session = await requireRole("scanner");
  if (!session) return fail("Scanner login required.", 401);
  const body = await req.json().catch(() => ({}));
  const gate = cleanText(body.gate || session.label, 40);
  const deviceId = cleanText(body.deviceId, 60);
  const requestId = cleanText(body.requestId, 80);
  if (!requestId) return fail("requestId is required.");

  let passId = cleanText(body.passId, 20).toUpperCase();
  let token: string | undefined;
  if (body.qr) {
    const v = verifyPass(String(body.qr));
    if (!v.ok) {
      after(() => logScan({ passId: "", result: "invalid", gate, deviceId, note: v.reason }));
      return json({ ok: false, result: "invalid", error: REASONS[v.reason] });
    }
    passId = v.payload.p;
    token = v.payload.t;
  }
  if (!passId) return fail("Scan a QR or choose a pass.");

  const r = await entry({ passId, token, requestId, gate, deviceId });
  if (!r.replay) after(() => logScan({ passId, result: r.result, gate, deviceId, requestId: r.result === "admitted" ? requestId : undefined }));
  return json({ ok: r.result === "admitted", result: r.result, pass: r.pass });
}
