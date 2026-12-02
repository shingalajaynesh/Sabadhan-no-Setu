import "server-only";
import { devDataDir } from "./devData";
import mongoose from "mongoose";
import { DEFAULT_ZONES } from "../zones";
import { Counter, Zone } from "./models";

type Cache = { conn: Promise<typeof mongoose> | null };
const g = globalThis as unknown as { __snsMongo?: Cache };
const cache: Cache = g.__snsMongo ?? (g.__snsMongo = { conn: null });

async function resolveUri(): Promise<string> {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  if (process.env.NODE_ENV === "production") {
    throw new Error("MONGODB_URI is not set. Refusing to start without a database in production.");
  }
  // Local development only: persistent on-disk MongoDB so data survives restarts.
  const { MongoMemoryServer } = await import("mongodb-memory-server");
  const path = await import("node:path");
  const fs = await import("node:fs");
  const dbPath = path.join(devDataDir(), "mongo");
  fs.mkdirSync(dbPath, { recursive: true });
  const server = await MongoMemoryServer.create({ instance: { dbPath, storageEngine: "wiredTiger", port: 27031 } });
  console.log("[db] Local dev MongoDB started at", server.getUri());
  return server.getUri("sambandho_no_setu");
}

async function seed() {
  const count = await Zone.countDocuments();
  if (count === 0) {
    await Zone.insertMany(DEFAULT_ZONES.map((z) => ({ ...z, booked: 0 })));
    console.log("[db] Seeded default zones");
  }
  await migrate();
}

/**
 * One-time data migrations, each recorded in `counters` so it runs exactly once per database.
 * v2-public-zones (plan v2, 2 Dec 2026): all four zones open to the public. Databases created
 * before v2 still have zones A/B invite-only. Runs once; if an admin closes a zone later, it stays closed.
 */
async function migrate() {
  const done = await Counter.findOneAndUpdate(
    { _id: "migration:v2-public-zones" },
    { $setOnInsert: { seq: 1 } },
    { upsert: true, returnDocument: "before" }
  );
  if (done) return; // already applied on this database
  const r = await Zone.updateMany({ publicOpen: { $ne: true } }, { $set: { publicOpen: true } });
  console.log(`[db] Migration v2-public-zones: opened ${r.modifiedCount} zone(s) to the public`);
}

export async function connectDb() {
  if (!cache.conn) {
    cache.conn = (async () => {
      const uri = await resolveUri();
      const m = await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || "sambandho_no_setu", maxPoolSize: 20 });
      await seed();
      return m;
    })().catch((err) => {
      cache.conn = null;
      throw err;
    });
  }
  return cache.conn;
}
