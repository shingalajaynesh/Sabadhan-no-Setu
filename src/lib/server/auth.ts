import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";

export type Role = "admin" | "scanner";
const COOKIE = "sns_session";
const TTL_MS = 1000 * 60 * 60 * 18; // one event day

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("SESSION_SECRET (32+ chars) is required in production.");
  return "dev-only-session-secret-change-me-0123456789";
}

function hmac(data: string) {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/** Checks a login secret. Admin password also unlocks the scanner. */
export function checkSecret(role: Role, value: string): boolean {
  const admin = process.env.ADMIN_PASSWORD;
  const pin = process.env.SCANNER_PIN;
  if (!admin || (role === "scanner" && !pin)) return false; // fail closed when not configured
  if (role === "admin") return safeEqual(value, admin);
  return safeEqual(value, pin!) || safeEqual(value, admin);
}

export async function createSession(role: Role, label = "") {
  const body = Buffer.from(JSON.stringify({ role, label: label.slice(0, 40), exp: Date.now() + TTL_MS })).toString("base64url");
  const store = await cookies();
  store.set(COOKIE, `${body}.${hmac(body)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TTL_MS / 1000,
  });
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}

export async function getSession(): Promise<{ role: Role; label: string } | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [body, sig] = raw.split(".");
  if (!body || !sig || !safeEqual(sig, hmac(body))) return null;
  try {
    const s = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof s.exp !== "number" || s.exp < Date.now()) return null;
    if (s.role !== "admin" && s.role !== "scanner") return null;
    return { role: s.role, label: s.label || "" };
  } catch {
    return null;
  }
}

/** Admin can do everything a scanner can. */
export async function requireRole(role: Role) {
  const s = await getSession();
  if (!s) return null;
  if (role === "scanner") return s;
  return s.role === "admin" ? s : null;
}
