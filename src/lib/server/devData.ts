import "server-only";
import os from "node:os";
import path from "node:path";

// Local-development storage (dev MongoDB files + dev QR keys). Never used in production.
// Kept OUTSIDE the project folder: the dev server watches the project, and the database writes
// files constantly, which would otherwise trigger endless recompiles/page reloads.
export function devDataDir(): string {
  return process.env.DEV_DATA_DIR || path.join(os.homedir(), ".sambandho-no-setu-dev");
}
