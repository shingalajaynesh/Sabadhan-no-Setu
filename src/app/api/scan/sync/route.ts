import { after } from "next/server";
import { requireRole } from "@/lib/server/auth";
import { entry, logScan } from "@/lib/server/gate";
import { cleanText, fail, json } from "@/lib/server/http";
import { verifyPass } from "@/lib/server/qr";

export const dynamic = "force-dynamic";

/**
 * Uploads entries a phone allowed while it was offline. Each item is applied with the same atomic rule as a
 * live scan, so a pass can still only be admitted once. If another gate admitted it first, the item comes back
 * as "offline_duplicate" and is recorded in the gate log for the organisers.
 * Body: { deviceId, gate, items: [{ qr, requestId, at }] } (max 200 per call)
 */
export async function POST(req: Request) {
  const session = await requireRole("scanner");
  if (!session) return fail("Scanner login required.", 401);
  const body = await req.json().catch(() => ({}));
  const gate = cleanText(body.gate || session.label, 40);
  const deviceId = cleanText(body.deviceId, 60);
  const items: { qr?: string; requestId?: string; at?: string }[] = Array.isArray(body.items) ? body.items.slice(0, 200) : [];

  const results: { requestId: string; result: string }[] = [];
  const logs: Parameters<typeof logScan>[0][] = [];
  for (const it of items) {
    const requestId = cleanText(it.requestId, 80);
    const v = verifyPass(String(it.qr || ""));
    if (!requestId || !v.ok) {
      results.push({ requestId, result: "invalid" });
      continue;
    }
    const r = await entry({ passId: v.payload.p, token: v.payload.t, requestId, gate, deviceId, offline: true, at: it.at ? new Date(it.at) : undefined });
    const result = r.result === "admitted" ? "admitted" : r.result === "already_admitted" ? "offline_duplicate" : r.result;
    results.push({ requestId, result });
    if (!r.replay) logs.push({ passId: v.payload.p, result, gate, deviceId, requestId: result === "admitted" ? requestId : undefined, note: "offline sync" });
  }
  after(async () => {
    for (const row of logs) await logScan(row);
  });
  return json({ ok: true, results });
}
