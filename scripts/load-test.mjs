// Gate load test: N passes scanned by D phones in parallel, through the real /api/scan/entry endpoint.
// Usage: SCANNER_PIN=... MONGO=mongodb://127.0.0.1:27031/ BASE_URL=http://localhost:3100 node scripts/load-test.mjs [N=8000] [D=20]
// Inserts temporary LOADTEST passes into the given database and removes them afterwards. Never run on production data.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import mongoose from "mongoose";

const N = Number(process.argv[2] || 8000);
const D = Number(process.argv[3] || 20);
const BASE = process.env.BASE_URL || "http://localhost:3000";
const MONGO = process.env.MONGO || "mongodb://127.0.0.1:27031/";
const DUP_RATE = 0.05; // 5% of people get scanned twice (guard rescans, second gate)

// Sign QRs exactly like the server does (same dev key file).
const keyFile = process.env.QR_KEY_FILE || path.join(os.homedir(), ".sambandho-no-setu-dev", "qr-keys.json");
const priv = crypto.createPrivateKey(JSON.parse(fs.readFileSync(keyFile, "utf8")).privateKeyPem);
const canonical = (o) => JSON.stringify(Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])));
const sign = (p, t) => {
  const body = Buffer.from(canonical({ v: 1, e: "sns-2026", p, t }));
  return `SNS1.${body.toString("base64url")}.${crypto.sign(null, body, priv).toString("base64url")}`;
};

await mongoose.connect(MONGO, { dbName: process.env.MONGODB_DB || "sambandho_no_setu" });
const regs = mongoose.connection.db.collection("registrations");
const logs = mongoose.connection.db.collection("scan_logs");
await regs.deleteMany({ source: "LOADTEST" });

console.log(`Creating ${N} test passes…`);
const docs = Array.from({ length: N }, (_, i) => ({
  passId: `LT-${String(i + 1).padStart(5, "0")}`,
  token: crypto.randomBytes(12).toString("base64url"),
  name: `Load Test ${i + 1}`,
  mobile: `7${String(100000000 + i).slice(-9)}`,
  city: "",
  members: 1,
  zoneId: ["zone-a", "zone-b", "zone-c", "zone-d"][i % 4],
  source: "LOADTEST",
  utm: "",
  status: "active",
  admittedCount: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
}));
for (let i = 0; i < docs.length; i += 1000) await regs.insertMany(docs.slice(i, i + 1000));

// Scan queue: every pass once, plus 5% rescans at random later points.
const queue = docs.map((d) => ({ qr: sign(d.passId, d.token), passId: d.passId, dup: false }));
for (let i = 0; i < N * DUP_RATE; i++) {
  const d = queue[Math.floor(Math.random() * N)];
  queue.splice(Math.floor(N / 2 + Math.random() * (queue.length - N / 2)), 0, { ...d, dup: true });
}

const login = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "scanner", secret: process.env.SCANNER_PIN, label: "Load test" }) });
const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
if (!cookie) throw new Error("scanner login failed");

const lat = [];
const counts = {};
let errors = 0;
let next = 0;
const t0 = Date.now();
async function phone(id) {
  while (next < queue.length) {
    const item = queue[next++];
    const s = performance.now();
    try {
      const r = await fetch(`${BASE}/api/scan/entry`, {
        method: "POST",
        headers: { "Content-Type": "application/json", cookie },
        body: JSON.stringify({ qr: item.qr, requestId: crypto.randomUUID(), deviceId: `phone-${id}`, gate: `Gate ${1 + (id % 4)}` }),
      });
      const d = await r.json();
      lat.push(performance.now() - s);
      counts[d.result] = (counts[d.result] || 0) + 1;
    } catch {
      errors++;
    }
  }
}
await Promise.all(Array.from({ length: D }, (_, i) => phone(i)));
const secs = (Date.now() - t0) / 1000;

lat.sort((a, b) => a - b);
const pct = (p) => lat[Math.min(lat.length - 1, Math.floor((p / 100) * lat.length))].toFixed(0);
const admittedInDb = await regs.countDocuments({ source: "LOADTEST", admittedCount: 1 });
const over = await regs.countDocuments({ source: "LOADTEST", admittedCount: { $gt: 1 } });

console.log(`\n${queue.length} scans (${N} people + ${queue.length - N} rescans) by ${D} phones in ${secs.toFixed(1)} s`);
console.log(`Throughput: ${(queue.length / secs).toFixed(0)} scans/second`);
console.log(`Server response time: median ${pct(50)} ms · p95 ${pct(95)} ms · p99 ${pct(99)} ms · max ${lat[lat.length - 1].toFixed(0)} ms`);
console.log(`Results: ${JSON.stringify(counts)} · network errors: ${errors}`);
console.log(`Database: ${admittedInDb}/${N} admitted exactly once · ${over} admitted more than once`);
const ok = admittedInDb === N && over === 0 && errors === 0 && counts.admitted === N;
console.log(ok ? "\nLOAD TEST PASSED" : "\nLOAD TEST FAILED");

await regs.deleteMany({ source: "LOADTEST" });
await new Promise((r) => setTimeout(r, 1500)); // let after() log writes finish
await logs.deleteMany({ $or: [{ passId: /^LT-/ }, { deviceId: /^phone-/ }] });
await mongoose.disconnect();
process.exit(ok ? 0 : 1);
