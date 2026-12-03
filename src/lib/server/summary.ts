import "server-only";
import { connectDb } from "./db";
import { FreeLink, Registration } from "./models";
import { listZones } from "./service";
import type { ZoneView } from "../zones";

export interface AdminSummary {
  at: number; // server time the numbers were read (ms), used as "now" on screen
  totals: { passes: number; people: number; inside: number; capacity: number; activeLinks: number; cancelled: number; last24People: number; last24Passes: number };
  zones: (ZoneView & { passes: number; people: number; inside: number })[];
  bySource: { _id: string; passes: number; people: number }[];
  byDay: { _id: string; passes: number; people: number }[];
  recent: { passId: string; token: string; name: string; city: string; zoneId: string; source: string; status: string; admittedCount: number; createdAt: string }[];
}

type Group = { _id: string; passes: number; people: number; inside?: number };
type Facets = { byZone: Group[]; bySource: Group[]; byDay: Group[]; last24: Group[]; cancelled: { n: number }[] };

/**
 * Everything the admin overview shows, in 4 database round trips (was 8).
 * All the registration counts come from one $facet pass over the collection.
 */
export async function getAdminSummary(): Promise<AdminSummary> {
  await connectDb();
  const now = Date.now();
  const since24h = new Date(now - 24 * 3600 * 1000);
  const active = { $match: { status: "active" } };
  const [zones, facetRows, activeLinks, recent] = await Promise.all([
    listZones(),
    Registration.aggregate<Facets>([
      {
        $facet: {
          byZone: [active, { $group: { _id: "$zoneId", passes: { $sum: 1 }, people: { $sum: "$members" }, inside: { $sum: "$admittedCount" } } }],
          bySource: [active, { $group: { _id: "$source", passes: { $sum: 1 }, people: { $sum: "$members" } } }, { $sort: { people: -1 } }, { $limit: 12 }],
          byDay: [
            active,
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: "Asia/Kolkata" } }, people: { $sum: "$members" }, passes: { $sum: 1 } } },
            { $sort: { _id: 1 } },
            { $limit: 60 },
          ],
          last24: [{ $match: { status: "active", createdAt: { $gte: since24h } } }, { $group: { _id: null, people: { $sum: "$members" }, passes: { $sum: 1 } } }],
          cancelled: [{ $match: { status: "cancelled" } }, { $count: "n" }],
        },
      },
    ]),
    FreeLink.countDocuments({ status: "ACTIVE" }),
    Registration.find({}, { passId: 1, name: 1, city: 1, zoneId: 1, source: 1, status: 1, admittedCount: 1, token: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(8).lean(),
  ]);
  const f = facetRows[0] ?? { byZone: [], bySource: [], byDay: [], last24: [], cancelled: [] };

  const zoneStats = zones.map((z) => {
    const s = f.byZone.find((b) => b._id === z.id);
    return { ...z, passes: s?.passes ?? 0, people: s?.people ?? 0, inside: s?.inside ?? 0 };
  });
  const totals = zoneStats.reduce(
    (a, z) => ({ passes: a.passes + z.passes, people: a.people + z.people, inside: a.inside + z.inside, capacity: a.capacity + z.capacity }),
    { passes: 0, people: 0, inside: 0, capacity: 0 }
  );
  return {
    at: now,
    totals: {
      ...totals,
      activeLinks,
      cancelled: f.cancelled[0]?.n ?? 0,
      last24People: f.last24[0]?.people ?? 0,
      last24Passes: f.last24[0]?.passes ?? 0,
    },
    zones: zoneStats,
    bySource: f.bySource.map((b) => ({ _id: String(b._id), passes: b.passes, people: b.people })),
    byDay: f.byDay.map((b) => ({ _id: String(b._id), passes: b.passes, people: b.people })),
    recent: recent.map((r) => ({
      passId: r.passId,
      token: r.token,
      name: r.name,
      city: r.city || "",
      zoneId: r.zoneId,
      source: r.source || "public",
      status: r.status,
      admittedCount: r.admittedCount ?? 0,
      createdAt: new Date(r.createdAt as Date).toISOString(),
    })),
  };
}
