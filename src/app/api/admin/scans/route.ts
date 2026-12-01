import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import { ScanLog } from "@/lib/server/models";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const [logs, byGate] = await Promise.all([
    ScanLog.find({ result: { $ne: "pending" } }).sort({ createdAt: -1 }).limit(200).lean(),
    ScanLog.aggregate([{ $match: { result: "admitted" } }, { $group: { _id: "$gate", people: { $sum: "$count" }, scans: { $sum: 1 } } }, { $sort: { people: -1 } }]),
  ]);
  return json({
    ok: true,
    byGate,
    logs: logs.map((l) => ({ passId: l.passId, result: l.result, count: l.count, gate: l.gate, note: l.note, at: l.createdAt })),
  });
}
