// End-to-end smoke test against a running server (default http://localhost:3000).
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

// --- public registration
const m1 = rnd();
let r = await call("/api/register", { method: "POST", body: { name: "Ramesh Patel", mobile: m1, city: "Adajan", members: 3, zoneId: "zone-c" } });
ok(r.data.ok && r.data.passId, `public register -> ${r.data.passId}`);
const tok = r.data.token, pid = r.data.passId;
r = await call("/api/register", { method: "POST", body: { name: "Other", mobile: m1, members: 1, zoneId: "zone-c" } });
ok(r.status === 409, "duplicate mobile rejected: " + r.data.error);
r = await call("/api/register", { method: "POST", body: { name: "X Y", mobile: rnd(), members: 1, zoneId: "zone-a" } });
ok(r.status === 403, "invite-only zone blocked for public: " + r.data.error);
r = await call("/api/register", { method: "POST", body: { name: "X Y", mobile: "12345", members: 1, zoneId: "zone-c" } });
ok(r.status === 400, "bad mobile rejected");
r = await call("/api/register", { method: "POST", body: { name: "X Y", mobile: rnd(), members: 9, zoneId: "zone-c" } });
ok(r.status === 400, "members above max rejected");

// --- admin + free links
r = await call("/api/admin/summary", {}, "admin");
ok(r.status === 401, "admin API requires login");
r = await call("/api/auth/login", { method: "POST", body: { role: "admin", secret: "wrong" } }, "admin");
ok(r.status === 401, "wrong admin password rejected");
r = await call("/api/auth/login", { method: "POST", body: { role: "admin", secret: process.env.ADMIN_PASSWORD } }, "admin");
ok(r.data.ok, "admin login");
r = await call("/api/admin/links", { method: "POST", body: { label: "Vedant Group VIP", zoneId: "zone-a", maxSeats: 4 } }, "admin");
ok(r.data.ok, "create free link " + r.data.code);
const code = r.data.code;
r = await call(`/api/links/${code}`);
ok(r.data.link?.seatsLeft === 4, "link resolves with 4 seats");
r = await call("/api/register", { method: "POST", body: { name: "VIP One", mobile: rnd(), members: 3, zoneId: "zone-d", linkCode: code } });
ok(r.data.ok, "link register 3 (zone forced to the link's zone)");
const vipTok = r.data.token;
const vipPass = r.data.passId;
r = await call("/api/register", { method: "POST", body: { name: "VIP Two", mobile: rnd(), members: 2, linkCode: code } });
ok(r.status === 409, "link quota enforced: " + r.data.error);
r = await call("/api/register", { method: "POST", body: { name: "VIP Two", mobile: rnd(), members: 1, linkCode: code } });
ok(r.data.ok, "last seat on link taken");
r = await call(`/api/links/${code}`);
ok(r.data.link?.status === "HOUSEFULL", "link now HOUSEFULL");

// --- concurrency: 10 parallel registrations of 1 person on a quota-5 link
r = await call("/api/admin/links", { method: "POST", body: { label: "Race test", zoneId: "zone-b", maxSeats: 5 } }, "admin");
const race = r.data.code;
const res = await Promise.all(Array.from({ length: 10 }, (_, i) => call("/api/register", { method: "POST", body: { name: "Race " + i, mobile: rnd(), members: 1, linkCode: race } })));
const wins = res.filter((x) => x.data.ok).length;
ok(wins === 5, `concurrent quota: ${wins}/10 succeeded (expect 5)`);

// --- pass page + QR decode
r = await call(`/pass/${tok}`);
const m = String(r.data).match(/src="data:image\/png;base64,([^"]+)"/);
ok(r.status === 200 && m, "pass page renders with QR");
const png = PNG.sync.read(Buffer.from(m[1], "base64"));
const qrText = jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data;
ok(qrText?.startsWith("SNS1."), "QR decodes to signed token");
r = await call(`/pass/notarealtoken123`);
ok(r.status === 404, "unknown pass token returns 404");

// --- scanner
r = await call("/api/scan/verify", { method: "POST", body: { qr: qrText } }, "scan");
ok(r.status === 401, "scanner requires login");
r = await call("/api/auth/login", { method: "POST", body: { role: "scanner", secret: process.env.SCANNER_PIN, label: "Gate C - Test" } }, "scan");
ok(r.data.ok && r.data.role === "scanner", "scanner PIN login");
r = await call("/api/admin/summary", {}, "scan");
ok(r.status === 401, "scanner cannot open admin API");
r = await call("/api/scan/verify", { method: "POST", body: { qr: qrText } }, "scan");
ok(r.data.result === "valid" && r.data.pass.remaining === 3, `verify valid: ${r.data.pass?.name}, ${r.data.pass?.zone?.name}, remaining ${r.data.pass?.remaining}`);
const [h, body, sig] = qrText.split(".");
const forged = Buffer.from(Buffer.from(body, "base64url").toString().replace(pid, "SNS-99999")).toString("base64url");
r = await call("/api/scan/verify", { method: "POST", body: { qr: `${h}.${forged}.${sig}` } }, "scan");
ok(r.data.result === "invalid", "tampered QR rejected: " + r.data.error);
r = await call("/api/scan/verify", { method: "POST", body: { qr: "hello" } }, "scan");
ok(r.data.result === "invalid", "random QR rejected");
const reqId = "req-" + Date.now();
r = await call("/api/scan/admit", { method: "POST", body: { passId: pid, count: 2, requestId: reqId } }, "scan");
ok(r.data.ok && r.data.pass.admittedCount === 2, "admit 2 of 3");
r = await call("/api/scan/admit", { method: "POST", body: { passId: pid, count: 2, requestId: reqId } }, "scan");
ok(r.data.ok && r.data.pass.admittedCount === 2, "retrying the same request is idempotent (still 2)");
r = await call("/api/scan/admit", { method: "POST", body: { passId: pid, count: 2, requestId: reqId + "b" } }, "scan");
ok(!r.data.ok, "over-admit blocked: " + r.data.error);
r = await call("/api/scan/admit", { method: "POST", body: { passId: pid, count: 1, requestId: reqId + "c" } }, "scan");
ok(r.data.ok && r.data.pass.remaining === 0, "admit last 1");
r = await call("/api/scan/verify", { method: "POST", body: { qr: qrText } }, "scan");
ok(r.data.result === "already_admitted", "re-scan shows ALREADY ENTERED");
r = await call(`/api/scan/search?q=${m1.slice(-4)}`, {}, "scan");
ok(r.data.results?.some((x) => x.passId === pid), "manual search by mobile digits");

// --- cancellation frees seats and blocks the QR
const zoneBooked = async () => (await call("/api/zones")).data.zones.find((z) => z.id === "zone-a").booked;
const before = await zoneBooked();
r = await call(`/api/admin/registrations/${vipPass}`, { method: "PATCH", body: { status: "cancelled" } }, "admin");
ok(r.data.ok, "admin cancels " + vipPass);
const after = await zoneBooked();
ok(before - after === 3, `zone seats released (${before} -> ${after})`);
r = await call(`/api/links/${code}`);
ok(r.data.link?.status === "ACTIVE" && r.data.link.seatsLeft === 3, "link quota released too");
r = await call("/api/scan/verify", { method: "POST", body: { passId: vipPass } }, "scan");
ok(r.data.result === "cancelled", "cancelled pass shows CANCELLED at the gate");
r = await call(`/pass/${vipTok}`);
ok(String(r.data).includes("CANCELLED"), "cancelled pass page shows CANCELLED stamp");

// --- lookup, export, summary
r = await call("/api/lookup", { method: "POST", body: { mobile: m1, name: "ramesh" } });
ok(r.data.token === tok, "find my pass (mobile + first name)");
r = await call("/api/lookup", { method: "POST", body: { mobile: m1, name: "suresh" } });
ok(r.status === 404, "lookup with wrong name refused");
r = await call("/api/admin/export", {}, "admin");
ok(String(r.data).includes(pid), "CSV export contains the pass");
r = await call("/api/admin/summary", {}, "admin");
ok(r.data.ok, `summary: ${r.data.totals?.people} people, ${r.data.totals?.inside} inside, ${r.data.totals?.passes} passes`);

console.log(failed ? `\n${failed} FAILED` : "\nALL PASSED");
process.exit(failed ? 1 : 0);
