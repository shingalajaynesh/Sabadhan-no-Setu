import { requireRole } from "@/lib/server/auth";
import { offlinePack } from "@/lib/server/gate";
import { fail, json } from "@/lib/server/http";
import { publicKeyRawBase64 } from "@/lib/server/qr";
import { EVENT } from "@/lib/event";

export const dynamic = "force-dynamic";

// What a scanner phone needs to keep working if the stadium network drops:
// the public key (to check QR signatures locally) and the list of cancelled passes.
export async function GET() {
  if (!(await requireRole("scanner"))) return fail("Scanner login required.", 401);
  const pack = await offlinePack();
  return json({ ok: true, eventId: EVENT.id, publicKey: publicKeyRawBase64(), ...pack });
}
