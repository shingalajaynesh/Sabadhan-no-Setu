import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { cleanText, fail, json } from "@/lib/server/http";
import { Zone } from "@/lib/server/models";
import { listZones } from "@/lib/server/service";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  return json({ ok: true, zones: await listZones() });
}

export async function PUT(req: Request) {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const body = await req.json().catch(() => ({}));
  const id = cleanText(body.id, 40);
  const zone = await Zone.findOne({ id });
  if (!zone) return fail("Zone not found.", 404);
  const capacity = Math.floor(Number(body.capacity));
  if (!Number.isFinite(capacity) || capacity < 0) return fail("Capacity must be a number.");
  if (capacity < (zone.booked ?? 0)) return fail(`Capacity can't be below seats already booked (${zone.booked}).`);
  zone.name = cleanText(body.name, 40) || zone.name;
  zone.nameGu = cleanText(body.nameGu, 40);
  zone.gate = cleanText(body.gate, 40);
  zone.capacity = capacity;
  zone.publicOpen = Boolean(body.publicOpen);
  if (typeof body.color === "string" && /^#[0-9a-fA-F]{6}$/.test(body.color)) zone.color = body.color;
  await zone.save();
  return json({ ok: true, zones: await listZones() });
}
