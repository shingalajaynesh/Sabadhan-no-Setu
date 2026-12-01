import "server-only";
import crypto from "node:crypto";
import { EVENT } from "../event";
import type { ZoneView } from "../zones";
import { connectDb } from "./db";
import { FreeLink, Registration, ScanLog, Zone, nextSeq } from "./models";
import { cleanText, normalizeMobile } from "./http";

export async function listZones(): Promise<ZoneView[]> {
  await connectDb();
  const zones = await Zone.find().sort({ order: 1 }).lean();
  return zones.map((z) => ({
    id: z.id,
    area: z.area as ZoneView["area"],
    name: z.name,
    nameGu: z.nameGu || "",
    capacity: z.capacity,
    booked: z.booked ?? 0,
    gate: z.gate || "",
    color: z.color || "#0E4A55",
    publicOpen: Boolean(z.publicOpen),
    order: z.order ?? 0,
  }));
}

export interface LinkView {
  code: string;
  label: string;
  zoneId: string;
  maxSeats: number;
  usedSeats: number;
  status: "ACTIVE" | "CLOSED" | "HOUSEFULL";
}

export async function resolveLink(code: string, countVisit = false): Promise<LinkView | null> {
  await connectDb();
  const c = cleanText(code, 60).toLowerCase();
  if (!c) return null;
  const link = countVisit
    ? await FreeLink.findOneAndUpdate({ code: c }, { $inc: { visits: 1 } }, { returnDocument: "after" }).lean()
    : await FreeLink.findOne({ code: c }).lean();
  if (!link) return null;
  const full = link.maxSeats > 0 && link.usedSeats >= link.maxSeats;
  return {
    code: link.code,
    label: link.label,
    zoneId: link.zoneId,
    maxSeats: link.maxSeats,
    usedSeats: link.usedSeats,
    status: link.status === "CLOSED" ? "CLOSED" : full ? "HOUSEFULL" : "ACTIVE",
  };
}

export type RegisterInput = { name: unknown; mobile: unknown; city: unknown; members: unknown; zoneId: unknown; linkCode?: unknown; utm?: unknown };
export type RegisterResult =
  | { ok: true; token: string; passId: string; existing?: boolean }
  | { ok: false; status: number; error: string; field?: string };

function newToken() {
  return crypto.randomBytes(12).toString("base64url");
}

export async function register(input: RegisterInput): Promise<RegisterResult> {
  await connectDb();
  const name = cleanText(input.name, 80);
  const city = cleanText(input.city, 60);
  const mobile = normalizeMobile(input.mobile);
  const members = Number(input.members);
  const linkCode = cleanText(input.linkCode, 60).toLowerCase();
  let zoneId = cleanText(input.zoneId, 40);

  if (name.length < 2) return { ok: false, status: 400, error: "Please enter your full name.", field: "name" };
  if (!mobile) return { ok: false, status: 400, error: "Please enter a valid 10-digit mobile number.", field: "mobile" };
  if (!Number.isInteger(members) || members < 1 || members > EVENT.maxMembers)
    return { ok: false, status: 400, error: `Members must be between 1 and ${EVENT.maxMembers}.`, field: "members" };

  const existing = await Registration.findOne({ mobile }).lean();
  if (existing) {
    return { ok: false, status: 409, error: "This mobile number is already registered. Use 'Find my pass' to open it.", field: "mobile" };
  }

  // Free link: the link decides the zone, not the browser.
  let link: LinkView | null = null;
  if (linkCode) {
    link = await resolveLink(linkCode);
    if (!link) return { ok: false, status: 404, error: "This invitation link is not valid." };
    if (link.status === "CLOSED") return { ok: false, status: 410, error: "This invitation link is closed." };
    zoneId = link.zoneId;
  }

  const zone = await Zone.findOne({ id: zoneId }).lean();
  if (!zone) return { ok: false, status: 400, error: "Please select a zone.", field: "zone" };
  if (!link && !zone.publicOpen) return { ok: false, status: 403, error: "This zone is by invitation only.", field: "zone" };

  // 1) Reserve link quota atomically.
  if (link) {
    const reserved = await FreeLink.findOneAndUpdate(
      {
        code: link.code,
        status: "ACTIVE",
        $or: [{ maxSeats: 0 }, { $expr: { $lte: [{ $add: ["$usedSeats", members] }, "$maxSeats"] } }],
      },
      { $inc: { usedSeats: members, registrations: 1 } }
    );
    if (!reserved) {
      const left = Math.max(0, link.maxSeats - link.usedSeats);
      return { ok: false, status: 409, error: left > 0 ? `Only ${left} seat(s) left on this invitation.` : "This invitation is full (Housefull)." };
    }
  }

  const releaseLink = async () => {
    if (link) await FreeLink.updateOne({ code: link.code }, { $inc: { usedSeats: -members, registrations: -1 } });
  };

  // 2) Reserve zone capacity atomically.
  const zoneReserved = await Zone.findOneAndUpdate(
    { id: zoneId, $expr: { $lte: [{ $add: ["$booked", members] }, "$capacity"] } },
    { $inc: { booked: members } }
  );
  if (!zoneReserved) {
    await releaseLink();
    const left = Math.max(0, zone.capacity - (zone.booked ?? 0));
    return { ok: false, status: 409, error: left > 0 ? `Only ${left} seat(s) left in ${zone.name}.` : `${zone.name} is Housefull.`, field: "zone" };
  }

  // 3) Create the registration (unique mobile index is the final duplicate guard).
  try {
    const seq = await nextSeq("pass");
    const passId = `${EVENT.passPrefix}-${String(seq).padStart(5, "0")}`;
    const token = newToken();
    await Registration.create({
      passId,
      token,
      name,
      mobile,
      city,
      members,
      zoneId,
      source: link ? link.code : "public",
      utm: cleanText(input.utm, 60),
    });
    return { ok: true, token, passId };
  } catch (err: unknown) {
    await Zone.updateOne({ id: zoneId }, { $inc: { booked: -members } });
    await releaseLink();
    if ((err as { code?: number })?.code === 11000) {
      return { ok: false, status: 409, error: "This mobile number is already registered. Use 'Find my pass' to open it.", field: "mobile" };
    }
    throw err;
  }
}

/** Frees seats when a registration is cancelled (and re-reserves on restore). */
export async function setRegistrationStatus(passId: string, status: "active" | "cancelled") {
  await connectDb();
  const reg = await Registration.findOne({ passId });
  if (!reg) return { ok: false as const, error: "Not found" };
  if (reg.status === status) return { ok: true as const };
  const sign = status === "cancelled" ? -1 : 1;
  if (sign > 0) {
    const ok = await Zone.findOneAndUpdate(
      { id: reg.zoneId, $expr: { $lte: [{ $add: ["$booked", reg.members] }, "$capacity"] } },
      { $inc: { booked: reg.members } }
    );
    if (!ok) return { ok: false as const, error: "Zone is full; cannot restore." };
  } else {
    await Zone.updateOne({ id: reg.zoneId }, { $inc: { booked: -reg.members } });
  }
  if (reg.source !== "public") {
    await FreeLink.updateOne({ code: reg.source }, { $inc: { usedSeats: sign * reg.members, registrations: sign } });
  }
  reg.status = status;
  await reg.save();
  return { ok: true as const };
}

export async function admit(passId: string, count: number, meta: { gate: string; deviceId: string; requestId: string }) {
  await connectDb();
  // The log row doubles as an idempotency lock: a retried request from the same device can't admit twice.
  let log;
  try {
    log = await ScanLog.create({ passId, result: "pending", count, gate: meta.gate, deviceId: meta.deviceId, requestId: meta.requestId || undefined });
  } catch (err: unknown) {
    if ((err as { code?: number })?.code === 11000) {
      const reg = await Registration.findOne({ passId }).lean();
      return { ok: true as const, replay: true, admittedCount: reg?.admittedCount ?? 0, members: reg?.members ?? 0 };
    }
    throw err;
  }
  const now = new Date();
  const updated = await Registration.findOneAndUpdate(
    { passId, status: "active", $expr: { $lte: [{ $add: ["$admittedCount", count] }, "$members"] } },
    { $inc: { admittedCount: count }, $set: { lastAdmittedAt: now }, $min: { firstAdmittedAt: now } },
    { returnDocument: "after" }
  ).lean();
  if (!updated) {
    const reg = await Registration.findOne({ passId }).lean();
    const result = !reg ? "not_found" : reg.status !== "active" ? "cancelled" : "already_admitted";
    await ScanLog.updateOne({ _id: log._id }, { $set: { result, count: 0, note: `requested ${count}` } });
    return { ok: false as const, result, remaining: reg ? reg.members - reg.admittedCount : 0 };
  }
  await ScanLog.updateOne({ _id: log._id }, { $set: { result: "admitted" } });
  return { ok: true as const, admittedCount: updated.admittedCount, members: updated.members };
}
