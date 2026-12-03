import "server-only";
import { devDataDir } from "./devData";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { EVENT } from "../event";

// QR format: SNS1.<base64url(canonical JSON payload)>.<base64url(Ed25519 signature)>
// Same signing approach as the Ek Duje Ke Liye passes: the scanner trusts nothing that is unsigned.
const PREFIX = "SNS1";

let keys: { priv: crypto.KeyObject; pub: crypto.KeyObject } | null = null;

function parseKey(raw: string, kind: "private" | "public") {
  const cleaned = raw.trim().replace(/^["']|["']$/g, "").replace(/\\n/g, "\n");
  if (cleaned.includes("-----BEGIN")) {
    return kind === "private" ? crypto.createPrivateKey(cleaned) : crypto.createPublicKey(cleaned);
  }
  const der = Buffer.from(cleaned, "base64");
  return kind === "private"
    ? crypto.createPrivateKey({ key: der, format: "der", type: "pkcs8" })
    : crypto.createPublicKey({ key: der, format: "der", type: "spki" });
}

function loadKeys() {
  if (keys) return keys;
  const p = process.env.QR_PRIVATE_KEY;
  const q = process.env.QR_PUBLIC_KEY;
  if (p && q) {
    keys = { priv: parseKey(p, "private"), pub: parseKey(q, "public") };
    return keys;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("QR_PRIVATE_KEY / QR_PUBLIC_KEY are not set. Run `npm run keys` and add them to the environment.");
  }
  // Development: persist a local key pair so passes stay valid across restarts.
  const file = path.join(devDataDir(), "qr-keys.json");
  if (fs.existsSync(file)) {
    const k = JSON.parse(fs.readFileSync(file, "utf8"));
    keys = { priv: crypto.createPrivateKey(k.privateKeyPem), pub: crypto.createPublicKey(k.publicKeyPem) };
    return keys;
  }
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    JSON.stringify({
      privateKeyPem: privateKey.export({ type: "pkcs8", format: "pem" }),
      publicKeyPem: publicKey.export({ type: "spki", format: "pem" }),
    }),
    { mode: 0o600 }
  );
  keys = { priv: privateKey, pub: publicKey };
  return keys;
}

/** Raw 32-byte Ed25519 public key (base64) for offline verification on scanner phones. Safe to share. */
export function publicKeyRawBase64(): string {
  const der = loadKeys().pub.export({ type: "spki", format: "der" }) as Buffer;
  return der.subarray(der.length - 32).toString("base64");
}

export interface QrPayload {
  v: 1;
  e: string; // event id
  p: string; // passId
  t: string; // pass token
}

function canonical(obj: Record<string, unknown>) {
  return JSON.stringify(Object.fromEntries(Object.keys(obj).sort().map((k) => [k, obj[k]])));
}

export function signPass(passId: string, token: string): string {
  const payload: QrPayload = { v: 1, e: EVENT.id, p: passId, t: token };
  const body = Buffer.from(canonical(payload as unknown as Record<string, unknown>));
  const sig = crypto.sign(null, body, loadKeys().priv);
  return `${PREFIX}.${body.toString("base64url")}.${sig.toString("base64url")}`;
}

export type VerifyResult =
  | { ok: true; payload: QrPayload }
  | { ok: false; reason: "format" | "signature" | "wrong_event" };

export function verifyPass(raw: string): VerifyResult {
  const parts = raw.trim().split(".");
  if (parts.length !== 3 || parts[0] !== PREFIX) return { ok: false, reason: "format" };
  let body: Buffer, sig: Buffer;
  try {
    body = Buffer.from(parts[1], "base64url");
    sig = Buffer.from(parts[2], "base64url");
  } catch {
    return { ok: false, reason: "format" };
  }
  if (!crypto.verify(null, body, loadKeys().pub, sig)) return { ok: false, reason: "signature" };
  let payload: QrPayload;
  try {
    payload = JSON.parse(body.toString("utf8"));
  } catch {
    return { ok: false, reason: "format" };
  }
  if (payload.e !== EVENT.id) return { ok: false, reason: "wrong_event" };
  return { ok: true, payload };
}
