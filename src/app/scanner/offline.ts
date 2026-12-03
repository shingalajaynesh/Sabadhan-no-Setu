"use client";

import { verifyAsync } from "@noble/ed25519";

/*
 * Offline mode for the gate phone.
 * If the stadium network is slow or down, the phone checks the QR's Ed25519 signature itself (the public key
 * comes from /api/scan/offline-pack), refuses cancelled passes and passes this phone already let in, then
 * queues the entry and uploads it to /api/scan/sync when the network returns. The server still applies the
 * one-entry-per-pass rule on sync; a pass let in offline at two different gates shows up as "offline_duplicate"
 * in the admin Gate Log.
 */

export interface OfflinePack {
  eventId: string;
  publicKey: string; // base64 raw 32 bytes
  cancelled: string[];
  at: string;
}
export interface QueuedEntry {
  qr: string;
  passId: string;
  requestId: string;
  at: string;
}

const K_PACK = "sns_pack";
const K_QUEUE = "sns_queue";
const K_SEEN = "sns_admitted_here"; // passIds this phone let in (online or offline)

function read<T>(k: string, fallback: T): T {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* storage full or blocked: offline features degrade, online scanning still works */
  }
}

export const getPack = () => read<OfflinePack | null>(K_PACK, null);
export const setPack = (p: OfflinePack) => write(K_PACK, p);
export const getQueue = () => read<QueuedEntry[]>(K_QUEUE, []);
export const setQueue = (q: QueuedEntry[]) => write(K_QUEUE, q);
export function rememberAdmitted(passId: string) {
  const seen = new Set(read<string[]>(K_SEEN, []));
  seen.add(passId);
  write(K_SEEN, [...seen].slice(-20000));
}
export const admittedHere = (passId: string) => read<string[]>(K_SEEN, []).includes(passId);

function b64urlToBytes(s: string) {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64ToBytes(s: string) {
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export type OfflineCheck =
  | { ok: true; passId: string }
  | { ok: false; reason: "not_ready" | "format" | "signature" | "wrong_event" | "cancelled" | "already_here" };

/** Verifies a scanned QR on the phone, with no network. */
export async function checkOffline(qr: string): Promise<OfflineCheck> {
  const pack = getPack();
  if (!pack) return { ok: false, reason: "not_ready" };
  const parts = qr.trim().split(".");
  if (parts.length !== 3 || parts[0] !== "SNS1") return { ok: false, reason: "format" };
  let body: Uint8Array, sig: Uint8Array;
  try {
    body = b64urlToBytes(parts[1]);
    sig = b64urlToBytes(parts[2]);
  } catch {
    return { ok: false, reason: "format" };
  }
  let valid = false;
  try {
    valid = await verifyAsync(sig, body, b64ToBytes(pack.publicKey));
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, reason: "signature" };
  let payload: { e?: string; p?: string };
  try {
    payload = JSON.parse(new TextDecoder().decode(body));
  } catch {
    return { ok: false, reason: "format" };
  }
  if (payload.e !== pack.eventId || !payload.p) return { ok: false, reason: "wrong_event" };
  if (pack.cancelled.includes(payload.p)) return { ok: false, reason: "cancelled" };
  if (admittedHere(payload.p)) return { ok: false, reason: "already_here" };
  return { ok: true, passId: payload.p };
}
