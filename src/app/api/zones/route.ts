import { json } from "@/lib/server/http";
import { listZones } from "@/lib/server/service";

export const dynamic = "force-dynamic";

export async function GET() {
  return json({ ok: true, zones: await listZones() });
}
