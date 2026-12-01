import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { cleanText, fail, json } from "@/lib/server/http";
import { Registration, ScanLog } from "@/lib/server/models";
import { verifyPass } from "@/lib/server/qr";
import { passView } from "@/lib/server/scanView";

export const dynamic = "force-dynamic";

const REASONS: Record<string, string> = {
  format: "Not a Sambandho no Setu pass QR.",
  signature: "FAKE / tampered QR. Signature check failed.",
  wrong_event: "This pass belongs to a different event.",
};

export async function POST(req: Request) {
  const session = await requireRole("scanner");
  if (!session) return fail("Scanner login required.", 401);
  await connectDb();
  const body = await req.json().catch(() => ({}));
  const gate = cleanText(body.gate || session.label, 40);
  const deviceId = cleanText(body.deviceId, 60);

  let passId = cleanText(body.passId, 20).toUpperCase();
  if (body.qr) {
    const v = verifyPass(String(body.qr));
    if (!v.ok) {
      await ScanLog.create({ result: "invalid", gate, deviceId, note: v.reason });
      return json({ ok: false, result: "invalid", error: REASONS[v.reason] });
    }
    passId = v.payload.p;
    // The token inside the signed payload must still match the stored pass (protects against reissued passes).
    const reg = await Registration.findOne({ passId }, { token: 1 }).lean();
    if (reg && reg.token !== v.payload.t) {
      await ScanLog.create({ passId, result: "invalid", gate, deviceId, note: "stale token" });
      return json({ ok: false, result: "invalid", error: "This QR was replaced by a newer pass. Ask for the latest pass." });
    }
  }
  if (!passId) return fail("Scan a QR or enter a pass ID.");
  const pass = await passView(passId);
  if (!pass) {
    await ScanLog.create({ passId, result: "not_found", gate, deviceId });
    return json({ ok: false, result: "not_found", error: `No pass found for ${passId}.` });
  }
  const result = pass.status !== "active" ? "cancelled" : pass.remaining === 0 ? "already_admitted" : "valid";
  return json({ ok: true, result, pass });
}
