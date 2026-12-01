import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { fail, json, maskMobile } from "@/lib/server/http";
import { Registration } from "@/lib/server/models";

export const dynamic = "force-dynamic";

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Manual fallback at the gate: search by pass ID, mobile digits, or name.
export async function GET(req: Request) {
  if (!(await requireRole("scanner"))) return fail("Scanner login required.", 401);
  const q = (new URL(req.url).searchParams.get("q") || "").trim().slice(0, 40);
  if (q.length < 3) return json({ ok: true, results: [] });
  await connectDb();
  const digits = q.replace(/\D/g, "");
  const or: Record<string, unknown>[] = [{ passId: q.toUpperCase() }, { name: { $regex: escapeRegex(q), $options: "i" } }];
  if (digits.length >= 4) or.push({ mobile: { $regex: escapeRegex(digits) } }, { passId: { $regex: escapeRegex(digits) + "$" } });
  const rows = await Registration.find({ $or: or }).sort({ createdAt: -1 }).limit(15).lean();
  return json({
    ok: true,
    results: rows.map((r) => ({ passId: r.passId, name: r.name, city: r.city, mobile: maskMobile(r.mobile), members: r.members, admittedCount: r.admittedCount, status: r.status })),
  });
}
