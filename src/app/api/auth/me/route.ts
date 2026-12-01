import { getSession } from "@/lib/server/auth";
import { json } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const s = await getSession();
  return json({ ok: true, session: s });
}
