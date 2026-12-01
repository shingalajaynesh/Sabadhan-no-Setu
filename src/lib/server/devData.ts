import "server-only";

// Local-development storage (dev MongoDB files + dev QR keys). Resolved at runtime from an env var so the
// production build's file tracer never tries to bundle the live database files. Never used in production.
export function devDataDir(): string {
  const base = process.env.DEV_DATA_DIR || [process.cwd(), ".data"].join(process.platform === "win32" ? "\\" : "/");
  return base;
}
