import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import { Registration } from "@/lib/server/models";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireRole("scanner"))) return fail("Scanner login required.", 401);
  await connectDb();
  const [agg] = await Registration.aggregate([
    { $match: { status: "active" } },
    { $group: { _id: null, passes: { $sum: 1 }, people: { $sum: "$members" }, inside: { $sum: "$admittedCount" } } },
  ]);
  return json({ ok: true, stats: { passes: agg?.passes ?? 0, people: agg?.people ?? 0, inside: agg?.inside ?? 0 } });
}
