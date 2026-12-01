import crypto from "node:crypto";
import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { cleanText, fail, json } from "@/lib/server/http";
import { FreeLink, Zone } from "@/lib/server/models";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const links = await FreeLink.find().sort({ createdAt: -1 }).lean();
  return json({
    ok: true,
    links: links.map((l) => ({
      code: l.code,
      label: l.label,
      zoneId: l.zoneId,
      maxSeats: l.maxSeats,
      usedSeats: l.usedSeats,
      registrations: l.registrations,
      visits: l.visits,
      status: l.status,
      notes: l.notes,
      createdAt: l.createdAt,
    })),
  });
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24);
}

export async function POST(req: Request) {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const body = await req.json().catch(() => ({}));
  const label = cleanText(body.label, 80);
  const zoneId = cleanText(body.zoneId, 40);
  const maxSeats = Math.max(0, Math.floor(Number(body.maxSeats) || 0));
  if (label.length < 2) return fail("Give the link a name (e.g. who it is for).");
  if (!(await Zone.exists({ id: zoneId }))) return fail("Choose a zone.");
  // Random suffix keeps codes unguessable even when the name is predictable.
  let code = slug(cleanText(body.code, 40)) || slug(label) || "guest";
  code = `${code}-${crypto.randomBytes(3).toString("hex")}`;
  try {
    const l = await FreeLink.create({ code, label, zoneId, maxSeats, notes: cleanText(body.notes, 300) });
    return json({ ok: true, code: l.code });
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 11000) return fail("That code already exists. Try again.", 409);
    throw err;
  }
}
