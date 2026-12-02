import { requireRole } from "@/lib/server/auth";
import { connectDb } from "@/lib/server/db";
import { fail } from "@/lib/server/http";
import { Registration } from "@/lib/server/models";
import { listZones } from "@/lib/server/service";

export const dynamic = "force-dynamic";

function cell(v: unknown) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // neutralise spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
}

export async function GET() {
  if (!(await requireRole("admin"))) return fail("Admin login required.", 401);
  await connectDb();
  const zones = new Map((await listZones()).map((z) => [z.id, z]));
  const rows = await Registration.find().sort({ passId: 1 }).lean();
  const head = ["Pass ID", "Name", "Mobile", "City", "Zone", "Gate", "Source", "Status", "Checked in", "Registered At (IST)"];
  const lines = rows.map((r) =>
    [
      r.passId,
      r.name,
      r.mobile,
      r.city,
      zones.get(r.zoneId)?.name ?? r.zoneId,
      zones.get(r.zoneId)?.gate ?? "",
      r.source,
      r.status,
      r.admittedCount > 0 ? "Yes" : "No",
      new Date(r.createdAt as unknown as string).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
    ]
      .map(cell)
      .join(",")
  );
  const csv = "﻿" + [head.map(cell).join(","), ...lines].join("\r\n");
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sambandho-no-setu-registrations-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
