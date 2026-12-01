import { checkSecret, createSession, type Role } from "@/lib/server/auth";
import { cleanText, fail, json, rateLimit } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!rateLimit(req, "login", 8, 5 * 60 * 1000)) return fail("Too many attempts. Wait 5 minutes.", 429);
  const body = await req.json().catch(() => ({}));
  const role: Role = body.role === "admin" ? "admin" : "scanner";
  if (!checkSecret(role, String(body.secret || ""))) return fail(role === "admin" ? "Wrong password." : "Wrong PIN.", 401);
  const isAdmin = role === "admin" || checkSecret("admin", String(body.secret || ""));
  await createSession(isAdmin ? "admin" : "scanner", cleanText(body.label, 40));
  return json({ ok: true, role: isAdmin ? "admin" : "scanner" });
}
