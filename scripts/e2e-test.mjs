// End-to-end smoke test against a running server (default http://localhost:3000). Plan v2: one pass = one person.
// Usage: ADMIN_PASSWORD=... SCANNER_PIN=... node scripts/e2e-test.mjs
// Creates test registrations. Run it against a local/test database only, never production.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { PNG } = require("pngjs");
const jsQR = require("jsqr");

const B = process.env.BASE_URL || "http://localhost:3000";
const jar = {};
let failed = 0;
async function call(path, opts = {}, who) {
  const h = { "Content-Type": "application/json", ...(who && jar[who] ? { Cookie: jar[who] } : {}) };
  const r = await fetch(B + path, { ...opts, headers: h, body: opts.body ? JSON.stringify(opts.body) : undefined });
  const sc = r.headers.get("set-cookie");
  if (sc && who) jar[who] = sc.split(";")[0];
  const ct = r.headers.get("content-type") || "";
  return { status: r.status, data: ct.includes("json") ? await r.json() : await r.text() };
}
const ok = (c, m) => {
  if (!c) failed++;
  console.log((c ? "PASS " : "FAIL ") + m);
};
const rnd = () => "9" + String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
// Seat counts are admin-only: the public zone API hides them. "adm" is a separate admin session just for these reads.
const booked = async (id) => (await call("/api/admin/zones", {}, "adm")).data.zones.find((z) => z.id === id).booked;

// --- zones: all four public
let r = await call("/api/zones");
ok(r.data.zones.length === 4 && r.data.zones.every((z) => z.publicOpen), "all 4 zones are public");
ok(r.data.zones.every((z) => z.booked === 0 && z.capacity <= 1), "public zone API shows no seat counts");
r = await call("/api/admin/zones");
ok(r.status === 401, "admin zone API requires login");
await call("/api/auth/login", { method: "POST", body: { role: "admin", secret: process.env.ADMIN_PASSWORD } }, "adm");

// --- public registration: one person per pass
const m1 = rnd();
const before = await booked("zone-c");
r = await call("/api/register", { method: "POST", body: { name: "Ramesh Patel", mobile: m1, city: "Adajan", members: 5, zoneId: "zone-c" } });
ok(r.data.ok && r.data.passId, `public register -> ${r.data.passId}`);
const tok = r.data.token, pid = r.data.passId;
ok((await booked("zone-c")) - before === 1, "a pass takes exactly 1 seat (members field ignored)");
r = await call("/api/register", { method: "POST", body: { name: "Other", mobile: m1, zoneId: "zone-d" } });
ok(r.status === 409, "same mobile cannot register twice: " + r.data.error);
for (const z of ["zone-a", "zone-b", "zone-d"]) {
  r = await call("/api/register", { method: "POST", body: { name: "Public " + z, mobile: rnd(), zoneId: z } });
  ok(r.data.ok, `public can register in ${z}`);
}
r = await call("/api/register", { method: "POST", body: { name: "X Y", mobile: "12345", zoneId: "zone-c" } });
ok(r.status === 400, "bad mobile rejected");
r = await call("/api/register", { method: "POST", body: { name: "X Y", mobile: rnd(), zoneId: "zone-x" } });
ok(r.status === 400, "unknown zone rejected");

// --- admin + free links (quota counts passes)
r = await call("/api/admin/summary", {}, "admin");
ok(r.status === 401, "admin API requires login");
r = await call("/api/auth/login", { method: "POST", body: { role: "admin", secret: "wrong" } }, "admin");
ok(r.status === 401, "wrong admin password rejected");
r = await call("/api/auth/login", { method: "POST", body: { role: "admin", secret: process.env.ADMIN_PASSWORD } }, "admin");
ok(r.data.ok, "admin login");
r = await call("/api/admin/links", { method: "POST", body: { label: "Vedant Group guests", zoneId: "zone-a", maxSeats: 2 } }, "admin");
ok(r.data.ok, "create free link " + r.data.code);
const code = r.data.code;
r = await call("/api/register", { method: "POST", body: { name: "Guest One", mobile: rnd(), zoneId: "zone-d", linkCode: code } });
ok(r.data.ok, "link register #1 (zone forced to the link's zone)");
const guestPass = r.data.passId;
r = await call("/api/register", { method: "POST", body: { name: "Guest Two", mobile: rnd(), linkCode: code } });
ok(r.data.ok, "link register #2");
r = await call("/api/register", { method: "POST", body: { name: "Guest Three", mobile: rnd(), linkCode: code } });
ok(r.status === 409, "link quota enforced: " + r.data.error);
r = await call(`/api/links/${code}`);
ok(r.data.link?.status === "HOUSEFULL", "link now HOUSEFULL");

// --- concurrency: 10 parallel registrations on a 5-pass link
r = await call("/api/admin/links", { method: "POST", body: { label: "Race test", zoneId: "zone-b", maxSeats: 5 } }, "admin");
const race = r.data.code;
const res = await Promise.all(Array.from({ length: 10 }, (_, i) => call("/api/register", { method: "POST", body: { name: "Race " + i, mobile: rnd(), linkCode: race } })));
const wins = res.filter((x) => x.data.ok).length;
ok(wins === 5, `concurrent quota: ${wins}/10 succeeded (expect 5)`);

// --- pass page + QR decode
r = await call(`/pass/${tok}`);
const m = String(r.data).match(/src="data:image\/png;base64,([^"]+)"/);
ok(r.status === 200 && m, "pass page renders with QR");
ok(String(r.data).includes("1 વ્યક્તિ"), "pass says 1 person");
const png = PNG.sync.read(Buffer.from(m[1], "base64"));
const qrText = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
ok(qrText?.startsWith("SNS1."), "QR decodes to signed token");
r = await call(`/pass/notarealtoken123`);
ok(r.status === 404, "unknown pass token returns 404");

// --- scanner: one tap admits one person
r = await call("/api/scan/verify", { method: "POST", body: { qr: qrText } }, "scan");
ok(r.status === 401, "scanner requires login");
r = await call("/api/auth/login", { method: "POST", body: { role: "scanner", secret: process.env.SCANNER_PIN, label: "Gate C - Test" } }, "scan");
ok(r.data.ok && r.data.role === "scanner", "scanner PIN login");
r = await call("/api/admin/summary", {}, "scan");
ok(r.status === 401, "scanner cannot open admin API");
r = await call("/api/scan/verify", { method: "POST", body: { qr: qrText } }, "scan");
ok(r.data.result === "valid", `verify valid: ${r.data.pass?.name}, ${r.data.pass?.zone?.name}`);
const [h, body, sig] = qrText.split(".");
const forged = Buffer.from(Buffer.from(body, "base64url").toString().replace(pid, "SNS-99999")).toString("base64url");
r = await call("/api/scan/verify", { method: "POST", body: { qr: `${h}.${forged}.${sig}` } }, "scan");
ok(r.data.result === "invalid", "tampered QR rejected: " + r.data.error);
r = await call("/api/scan/verify", { method: "POST", body: { qr: "hello" } }, "scan");
ok(r.data.result === "invalid", "random QR rejected");
// one request per scan: verify + admit
const reqId = "req-" + Date.now();
r = await call("/api/scan/entry", { method: "POST", body: { qr: qrText, requestId: reqId, deviceId: "dev-1", gate: "Gate C" } }, "scan");
ok(r.data.ok && r.data.result === "admitted" && r.data.pass?.name === "Ramesh Patel", "scan = entry allowed in one request");
r = await call("/api/scan/entry", { method: "POST", body: { qr: qrText, requestId: reqId, deviceId: "dev-1" } }, "scan");
ok(r.data.result === "admitted", "network retry of the same scan is still 'admitted' (idempotent)");
r = await call("/api/scan/entry", { method: "POST", body: { qr: qrText, requestId: reqId + "b", deviceId: "dev-2" } }, "scan");
ok(r.data.result === "already_admitted" && r.data.pass?.admittedAt && r.data.pass?.admitGate === "Gate C", "second scan: ALREADY ENTERED with time and gate");
r = await call("/api/scan/verify", { method: "POST", body: { qr: qrText } }, "scan");
ok(r.data.result === "already_admitted", "verify also shows already entered");
r = await call("/api/scan/entry", { method: "POST", body: { qr: `${h}.${forged}.${sig}`, requestId: "x1" } }, "scan");
ok(r.data.result === "invalid", "entry rejects tampered QR");

// race: the same QR scanned on 10 phones at the same instant -> exactly one entry
const m2 = rnd();
r = await call("/api/register", { method: "POST", body: { name: "Race Gate", mobile: m2, zoneId: "zone-d" } });
const raceTok = r.data.token;
const racePage = await call(`/pass/${raceTok}`);
const rp = PNG.sync.read(Buffer.from(String(racePage.data).match(/src="data:image\/png;base64,([^"]+)"/)[1], "base64"));
const raceQr = jsQR(new Uint8ClampedArray(rp.data), rp.width, rp.height).data;
const raceRes = await Promise.all(Array.from({ length: 10 }, (_, i) => call("/api/scan/entry", { method: "POST", body: { qr: raceQr, requestId: `race-${i}`, deviceId: `dev-${i}` } }, "scan")));
ok(raceRes.filter((x) => x.data.result === "admitted").length === 1 && raceRes.filter((x) => x.data.result === "already_admitted").length === 9, "same QR on 10 phones at once: exactly 1 admitted, 9 already entered");

// offline mode: pack + sync
r = await call("/api/scan/offline-pack", {}, "scan");
ok(r.data.ok && Buffer.from(r.data.publicKey, "base64").length === 32 && Array.isArray(r.data.cancelled), "offline pack has 32-byte public key and cancelled list");
const m3 = rnd();
r = await call("/api/register", { method: "POST", body: { name: "Offline Person", mobile: m3, zoneId: "zone-c" } });
const offTok = r.data.token;
const offPage = await call(`/pass/${offTok}`);
const op = PNG.sync.read(Buffer.from(String(offPage.data).match(/src="data:image\/png;base64,([^"]+)"/)[1], "base64"));
const offQr = jsQR(new Uint8ClampedArray(op.data), op.width, op.height).data;
r = await call("/api/scan/sync", { method: "POST", body: { deviceId: "dev-off-1", gate: "Gate D", items: [{ qr: offQr, requestId: "off-1", at: new Date().toISOString() }] } }, "scan");
ok(r.data.results?.[0]?.result === "admitted", "offline entry synced and admitted");
r = await call("/api/scan/sync", { method: "POST", body: { deviceId: "dev-off-1", items: [{ qr: offQr, requestId: "off-1" }] } }, "scan");
ok(r.data.results?.[0]?.result === "admitted", "re-uploading the same offline entry is safe");
r = await call("/api/scan/sync", { method: "POST", body: { deviceId: "dev-off-2", items: [{ qr: offQr, requestId: "off-2" }] } }, "scan");
ok(r.data.results?.[0]?.result === "offline_duplicate", "same pass let in offline at another gate is flagged offline_duplicate");
r = await call(`/api/scan/search?q=${m1.slice(-4)}`, {}, "scan");
ok(r.data.results?.some((x) => x.passId === pid), "manual search by mobile digits");

// --- cancellation frees the seat and blocks the QR
const beforeA = await booked("zone-a");
r = await call(`/api/admin/registrations/${guestPass}`, { method: "PATCH", body: { status: "cancelled" } }, "admin");
ok(r.data.ok, "admin cancels " + guestPass);
ok(beforeA - (await booked("zone-a")) === 1, "zone seat released");
r = await call(`/api/links/${code}`);
ok(r.data.link?.status === "ACTIVE" && !("seatsLeft" in r.data.link), "public link API shows no seat count");
r = await call("/api/admin/links", {}, "admin");
const lk = r.data.links?.find((l) => l.code === code);
ok(lk && lk.maxSeats - lk.usedSeats === 1, "link quota released too");
r = await call("/api/scan/verify", { method: "POST", body: { passId: guestPass } }, "scan");
ok(r.data.result === "cancelled", "cancelled pass shows CANCELLED at the gate");

// --- find my pass (mobile + name), export, summary
r = await call("/api/lookup", { method: "POST", body: { mobile: m1, name: "Ramesh Patel" } });
ok(r.data.token === tok, "find my pass with mobile + full name");
r = await call("/api/lookup", { method: "POST", body: { mobile: m1, name: "ramesh" } });
ok(r.data.token === tok, "find my pass with mobile + first name");
r = await call("/api/lookup", { method: "POST", body: { mobile: m1, name: "Suresh" } });
ok(r.status === 404, "lookup with wrong name refused");
r = await call("/api/admin/export", {}, "admin");
ok(String(r.data).includes(pid) && !String(r.data).includes("Members"), "CSV export has the pass and no Members column");
r = await call("/api/admin/summary", {}, "admin");
ok(r.data.ok && r.data.totals.people === r.data.totals.passes, `summary: ${r.data.totals?.passes} passes, ${r.data.totals?.inside} checked in`);

console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exit(failed ? 1 : 0);
