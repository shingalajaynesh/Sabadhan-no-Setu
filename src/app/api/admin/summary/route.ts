import { requireRole } from "@/lib/server/auth";
import { fail, json } from "@/lib/server/http";
import { getAdminSummary } from "@/lib/server/summary";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  return json({ ok: true, ...(await getAdminSummary()) });
}
