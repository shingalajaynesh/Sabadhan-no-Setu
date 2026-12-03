import "server-only";
import { connectDb } from "./db";
import { Registration, ScanLog, Zone, type RegistrationDoc } from "./models";
import { maskMobile } from "./http";

/*
 * Gate entry: the hot path during the event.
 *
 * Lessons from Ek Duje Ke Liye (25 Oct 2026): each scan there ran ~10–15 sequential database queries
 * (event lookups, station, several pass/registration lookups across two databases, duplicate check, update,
 * log), returned a couple photo, and the phone gave up after 2.5 s. Under a congested stadium network that
 * made every scan slow.
 *
 * Here a successful scan is ONE atomic MongoDB update (find-by-passId+token AND set admitted), the zone
 * comes from a 30 s in-memory cache, the gate log is written after the response is sent, and the response
 * is a few hundred bytes with no images. Only problem cases (already entered, cancelled, unknown) need a
 * second read to explain why.
 */

type ZoneLite = { name: string; nameGu: string; gate: string; color: string };
let zoneCache: { at: number; map: Map<string, ZoneLite> } | null = null;

async function zoneMap() {
  if (zoneCache && Date.now() - zoneCache.at < 30_000) return zoneCache.map;
  const zones = await Zone.find({}, { id: 1, name: 1, nameGu: 1, gate: 1, color: 1 }).lean();
  const map = new Map(zones.map((z) => [z.id, { name: z.name, nameGu: z.nameGu || "", gate: z.gate || "", color: z.color || "#0F4C55" }]));
  zoneCache = { at: Date.now(), map };
  return map;
}

const PROJECTION = { passId: 1, token: 1, name: 1, mobile: 1, city: 1, zoneId: 1, status: 1, admittedCount: 1, firstAdmittedAt: 1, admitGate: 1, admitRequestId: 1 };

export type EntryResult = "admitted" | "already_admitted" | "cancelled" | "not_found" | "invalid";

export interface EntryView {
  passId: string;
  name: string;
  city: string;
  mobile: string;
  zone: ZoneLite | null;
  admittedAt: string | null;
  admitGate: string;
}

async function view(reg: Pick<RegistrationDoc, "passId" | "name" | "city" | "mobile" | "zoneId" | "firstAdmittedAt" | "admitGate">): Promise<EntryView> {
  const zones = await zoneMap();
  return {
    passId: reg.passId,
    name: reg.name,
    city: reg.city || "",
    mobile: maskMobile(reg.mobile),
    zone: zones.get(reg.zoneId) ?? null,
    admittedAt: reg.firstAdmittedAt ? new Date(reg.firstAdmittedAt).toISOString() : null,
    admitGate: reg.admitGate || "",
  };
}

export interface EntryInput {
  passId: string;
  token?: string; // present when the QR was scanned (signed payload); absent for manual search entry
  requestId: string; // unique per tap/scan on the device; makes retries safe
  gate: string;
  deviceId: string;
  offline?: boolean; // admitted on the phone while offline, now being synced
  at?: Date; // device time for offline entries
}

export async function entry(input: EntryInput): Promise<{ result: EntryResult; pass: EntryView | null; replay?: boolean }> {
  await connectDb();
  const at = input.at && !Number.isNaN(input.at.getTime()) ? input.at : new Date();
  const filter: Record<string, unknown> = { passId: input.passId, status: "active", admittedCount: 0 };
  if (input.token) filter.token = input.token;

  // 1 query: verify + admit atomically. Two phones scanning the same QR at the same moment: only one wins.
  const updated = await Registration.findOneAndUpdate(
    filter,
    {
      $set: {
        admittedCount: 1,
        firstAdmittedAt: at,
        lastAdmittedAt: at,
        admitRequestId: input.requestId,
        admitGate: input.gate,
        admitDeviceId: input.deviceId,
        admitOffline: Boolean(input.offline),
      },
    },
    { returnDocument: "after", projection: PROJECTION }
  ).lean();

  if (updated) return { result: "admitted", pass: await view(updated) };

  // Not admitted: find out why (second and last query).
  const reg = await Registration.findOne({ passId: input.passId }, PROJECTION).lean();
  if (!reg) return { result: "not_found", pass: null };
  if (input.token && reg.token !== input.token) return { result: "invalid", pass: null }; // replaced/stale QR
  if (reg.status !== "active") return { result: "cancelled", pass: await view(reg) };
  if (input.requestId && reg.admitRequestId === input.requestId) return { result: "admitted", pass: await view(reg), replay: true };
  return { result: "already_admitted", pass: await view(reg) };
}

/** Gate log row; called after the response is sent so it never slows the guard down. */
export async function logScan(row: { passId: string; result: string; gate: string; deviceId: string; requestId?: string; note?: string; count?: number }) {
  try {
    await connectDb();
    await ScanLog.create({ ...row, count: row.count ?? (row.result === "admitted" ? 1 : 0), requestId: row.requestId || undefined });
  } catch (err: unknown) {
    if ((err as { code?: number })?.code !== 11000) console.warn("[gate] scan log failed", (err as Error)?.message);
  }
}

/** Data a scanner phone keeps for offline mode: public key + cancelled passes. */
export async function offlinePack() {
  await connectDb();
  const cancelled = await Registration.find({ status: "cancelled" }, { passId: 1, _id: 0 }).lean();
  return { cancelled: cancelled.map((c) => c.passId), at: new Date().toISOString() };
}
