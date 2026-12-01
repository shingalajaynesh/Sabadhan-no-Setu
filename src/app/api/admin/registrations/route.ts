import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { fail, json } from "@/lib/server/http";
import { Registration } from "@/lib/server/models";

export const dynamic = "force-dynamic";

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(req: Request) {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const sp = new URL(req.url).searchParams;
  const q = (sp.get("q") || "").trim().slice(0, 60);
  const zone = sp.get("zone") || "";
  const source = sp.get("source") || "";
  const status = sp.get("status") || "";
  const checkin = sp.get("checkin") || "";
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const size = 50;

  const filter: Record<string, unknown> = {};
  if (zone) filter.zoneId = zone;
  if (source) filter.source = source;
  if (status === "active" || status === "cancelled") filter.status = status;
  if (checkin === "in") filter.admittedCount = { $gt: 0 };
  if (checkin === "out") filter.admittedCount = 0;
  if (q) {
    const r = { $regex: escapeRegex(q), $options: "i" };
    filter.$or = [{ name: r }, { mobile: r }, { passId: r }, { city: r }];
  }
  const [rows, total] = await Promise.all([
    Registration.find(filter).sort({ createdAt: -1 }).skip((page - 1) * size).limit(size).lean(),
    Registration.countDocuments(filter),
  ]);
  return json({
    ok: true,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / size)),
    rows: rows.map((r) => ({
      passId: r.passId,
      token: r.token,
      name: r.name,
      mobile: r.mobile,
      city: r.city,
      members: r.members,
      zoneId: r.zoneId,
      source: r.source,
      status: r.status,
      admittedCount: r.admittedCount,
      createdAt: r.createdAt,
    })),
  });
}
