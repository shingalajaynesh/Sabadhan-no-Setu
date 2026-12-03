import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import { Registration } from "@/lib/server/models";

export const dynamic = "force-dynamic";

// 20 phones poll this every 15 s; one shared result per 5 s keeps it to a single aggregation.
let cache: { at: number; stats: { passes: number; people: number; inside: number } } | null = null;

export async function GET() {
  if (!(await requireRole("scanner"))) return fail("Scanner login required.", 401);
  if (cache && Date.now() - cache.at < 5000) return json({ ok: true, stats: cache.stats });
  await connectDb();
  const [agg] = await Registration.aggregate([
    { $match: { status: "active" } },
    { $group: { _id: null, passes: { $sum: 1 }, people: { $sum: "$members" }, inside: { $sum: "$admittedCount" } } },
  ]);
  const stats = { passes: agg?.passes ?? 0, people: agg?.people ?? 0, inside: agg?.inside ?? 0 };
  cache = { at: Date.now(), stats };
  return json({ ok: true, stats });
}
