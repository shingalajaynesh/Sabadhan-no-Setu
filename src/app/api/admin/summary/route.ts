import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import { FreeLink, Registration } from "@/lib/server/models";
import { listZones } from "@/lib/server/service";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const since24h = new Date(Date.now() - 24 * 3600 * 1000);
  const [zones, byZone, bySource, byDay, links, cancelled, recent, last24] = await Promise.all([
    listZones(),
    Registration.aggregate([
      { $match: { status: "active" } },
      { $group: { _id: "$zoneId", passes: { $sum: 1 }, people: { $sum: "$members" }, inside: { $sum: "$admittedCount" } } },
    ]),
    Registration.aggregate([
      { $match: { status: "active" } },
      { $group: { _id: "$source", passes: { $sum: 1 }, people: { $sum: "$members" } } },
      { $sort: { people: -1 } },
      { $limit: 12 },
    ]),
    Registration.aggregate([
      { $match: { status: "active" } },
      { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } }, people: { $sum: "$members" }, passes: { $sum: 1 } } },
      { $sort: { _id: 1 } },
      { $limit: 60 },
    ]),
    FreeLink.countDocuments({ status: "ACTIVE" }),
    Registration.countDocuments({ status: "cancelled" }),
    Registration.find({}, { passId: 1, name: 1, city: 1, members: 1, zoneId: 1, source: 1, status: 1, admittedCount: 1, token: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(8).lean(),
    Registration.aggregate([{ $match: { status: "active", createdAt: { $gte: since24h } } }, { $group: { _id: null, people: { $sum: "$members" }, passes: { $sum: 1 } } }]),
  ]);
  const zoneStats = zones.map((z) => {
    const s = byZone.find((b) => b._id === z.id);
    return { ...z, passes: s?.passes ?? 0, people: s?.people ?? 0, inside: s?.inside ?? 0 };
  });
  const totals = zoneStats.reduce(
    (a, z) => ({ passes: a.passes + z.passes, people: a.people + z.people, inside: a.inside + z.inside, capacity: a.capacity + z.capacity }),
    { passes: 0, people: 0, inside: 0, capacity: 0 }
  );
  return json({
    ok: true,
    totals: { ...totals, activeLinks: links, cancelled, last24People: last24[0]?.people ?? 0, last24Passes: last24[0]?.passes ?? 0 },
    zones: zoneStats,
    bySource,
    byDay,
    recent: recent.map((r) => ({ passId: r.passId, token: r.token, name: r.name, city: r.city, members: r.members, zoneId: r.zoneId, source: r.source, status: r.status, admittedCount: r.admittedCount, createdAt: r.createdAt })),
  });
}
