import { json } from "@/lib/server/http";
import { listZones } from "@/lib/server/service";
import { publicZones } from "@/lib/zones";

export const dynamic = "force-dynamic";

export async function GET() {
  return json({ ok: true, zones: publicZones(await listZones()) });
}
