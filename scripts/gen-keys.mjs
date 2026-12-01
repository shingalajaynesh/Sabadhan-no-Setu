// Generates production secrets: Ed25519 QR signing keys + session secret. Paste the output into your host's env settings.
import crypto from "node:crypto";
const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
console.log(`QR_PRIVATE_KEY=${privateKey.export({ type: "pkcs8", format: "der" }).toString("base64")}`);
console.log(`QR_PUBLIC_KEY=${publicKey.export({ type: "spki", format: "der" }).toString("base64")}`);
console.log(`SESSION_SECRET=${crypto.randomBytes(32).toString("base64url")}`);
