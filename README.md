# સંબંધોનો સેતુ: Registration, QR Pass & Gate Scanner

Free registration system for **Sambandho no Setu**: 17 December 2026, 7:30–10:00 PM, Indoor Stadium, Surat.
Built on the Ek Duje Ke Liye patterns: the same Indoor Stadium map, free-seat links, Ed25519-signed QR passes and a gate scanner.

| URL | Who | What |
|---|---|---|
| `/` | Public | Landing page in the poster's design |
| `/register` | Public | Free registration (public zones only) |
| `/r/<code>` | Invited guests | Free link: zone fixed by the link, seat quota tracked |
| `/pass/<token>` | Registrant | QR pass: download PNG, WhatsApp share, print |
| `/track` | Public | Find my pass (mobile + first name) |
| `/scanner` | Gate volunteers | Camera QR scan, partial admit, manual search |
| `/admin` | Organisers | Dashboard, registrations, free links, zones, gate log, CSV |

## Run locally

```powershell
cd web
npm install
npm run dev
```

With no `MONGODB_URI` set, dev mode starts a local MongoDB automatically and stores it in `web/.data/` (delete that folder to reset).
Logins come from `web/.env.local` (`ADMIN_PASSWORD`, `SCANNER_PIN`).

Smoke test (40 checks; it creates test registrations, so only run it against a local or test DB):

```powershell
$env:ADMIN_PASSWORD="..."; $env:SCANNER_PIN="..."; node scripts/e2e-test.mjs
```

## Deploy (e.g. Vercel + MongoDB Atlas)

1. Create a MongoDB Atlas database and copy the connection string.
2. Run `npm run keys` once, which prints `QR_PRIVATE_KEY`, `QR_PUBLIC_KEY` and `SESSION_SECRET`.
3. Set these env vars on the host: `MONGODB_URI`, `ADMIN_PASSWORD` (strong), `SCANNER_PIN`, `SESSION_SECRET`, `QR_PRIVATE_KEY`, `QR_PUBLIC_KEY`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MAX_MEMBERS` (default 5).
4. The site **must be on HTTPS**, because phones only allow camera access to the scanner over HTTPS.

The app refuses to start in production if the database, session secret or QR keys are missing. **Never change the QR keys after passes are issued**: every existing QR would stop scanning.

## Before going live

- Admin → **Zones**: set the real names, Gujarati names, capacity (people), gate, and which zones are public. The defaults are placeholders.
- Admin → **Free links**: one link per sponsor, VIP group, community or volunteer team. Set a seat quota and share the link on WhatsApp.

## Event day (gate)

- Each volunteer opens `/scanner` on their phone, enters their gate name + PIN and allows the camera.
- Scan → green **VALID** → tap **Admit N** (you can admit part of a group, e.g. 2 of 4, and the rest later).
- Amber **ALREADY ENTERED** = the QR was already used. Red = fake, tampered, cancelled or unknown pass.
- No QR? Use **Search** (pass ID, mobile digits or name).
- Admin → **Gate log** shows live admissions per gate.

## How the important parts work

- **Capacity and link quotas** are reserved with atomic MongoDB conditional updates, so the last seat can't be taken twice (tested with 10 parallel requests on a 5-seat link).
- **Cancelling** a pass releases its seats back to the zone and to the free link, and the QR shows CANCELLED at the gate.
- **QR** = `SNS1.<payload>.<Ed25519 signature>`. Only the server holds the private key, and edited QRs fail verification.
- **Admission** uses a per-tap request ID, so a network retry can never admit the same people twice.
