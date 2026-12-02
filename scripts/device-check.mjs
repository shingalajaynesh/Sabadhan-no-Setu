// Cross-browser / cross-device check with Playwright.
// iPhone (WebKit = Safari engine), Android (Chromium), desktop Chrome, desktop Safari (WebKit).
// Reports horizontal overflow, console errors, page errors and failed requests; saves full-page screenshots.
// Usage: ADMIN_PASSWORD=... node scripts/device-check.mjs [outDir]
import { chromium, webkit, devices } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://localhost:3000";
const OUT = process.argv[2] || path.join(process.env.TEMP || "/tmp", "sns-device-check");
fs.mkdirSync(OUT, { recursive: true });

// Find a real pass token and invite code to test those pages.
async function fixtures() {
  const login = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ role: "admin", secret: process.env.ADMIN_PASSWORD }) });
  const cookie = (login.headers.get("set-cookie") || "").split(";")[0];
  const regs = await (await fetch(`${BASE}/api/admin/registrations?status=active`, { headers: { cookie } })).json();
  const links = await (await fetch(`${BASE}/api/admin/links`, { headers: { cookie } })).json();
  const active = (links.links || []).find((l) => l.status === "ACTIVE" && (!l.maxSeats || l.usedSeats < l.maxSeats));
  return { cookie, token: regs.rows?.[0]?.token, code: active?.code };
}

const TARGETS = [
  { name: "iphone-safari", browser: webkit, ctx: { ...devices["iPhone 15"] } },
  { name: "android-chrome", browser: chromium, ctx: { ...devices["Pixel 7"] } },
  { name: "desktop-chrome", browser: chromium, ctx: { viewport: { width: 1366, height: 900 } } },
  { name: "desktop-safari", browser: webkit, ctx: { viewport: { width: 1440, height: 900 } } },
];

const fx = await fixtures();
const PAGES = [
  ["home", "/"],
  ["register", "/register"],
  ["track", "/track"],
  ...(fx.token ? [["pass", `/pass/${fx.token}`]] : []),
  ...(fx.code ? [["invite", `/r/${fx.code}`]] : []),
  ["admin", "/admin", true],
  ["scanner-login", "/scanner"],
  ["not-found", "/this-page-does-not-exist"],
];

let problems = 0;
for (const t of TARGETS) {
  const browser = await t.browser.launch();
  const context = await browser.newContext({ ...t.ctx, reducedMotion: "no-preference" });
  const host = new URL(BASE).hostname;
  for (const [name, url, needsAdmin] of PAGES) {
    if (needsAdmin) await context.addCookies([{ name: "sns_session", value: fx.cookie.split("=").slice(1).join("="), domain: host, path: "/" }]);
    const page = await context.newPage();
    const issues = [];
    page.on("console", (m) => m.type() === "error" && !/Failed to load resource.*404/.test(m.text()) && issues.push(`console: ${m.text().slice(0, 160)}`));
    page.on("pageerror", (e) => issues.push(`pageerror: ${e.message.slice(0, 160)}`));
    page.on("requestfailed", (r) => !r.url().includes("_next/webpack-hmr") && issues.push(`requestfailed: ${r.url().slice(0, 120)} ${r.failure()?.errorText}`));
    await page.goto(BASE + url, { waitUntil: "networkidle" }).catch((e) => issues.push(`goto: ${e.message}`));
    // scroll through so lazy images load, then return to top and let the hero entrance finish
    // retry once if the dev server hot-reloads the page mid-check
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 500) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 60));
      }
      window.scrollTo(0, 0);
    }).catch(async () => {
      await page.waitForLoadState("networkidle");
    });
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll("body *")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.right > W + 1 && getComputedStyle(e).position !== "fixed";
        })
        .slice(0, 3)
        .map((e) => `${e.tagName}.${String(e.className?.baseVal ?? e.className).slice(0, 50)}`);
      const imgs = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(0, 80));
      return { W, sw: document.documentElement.scrollWidth, wide, brokenImgs: imgs };
    });
    if (m.sw > m.W + 1) issues.push(`overflow: page ${m.sw}px wide on ${m.W}px screen (${m.wide.join(", ")})`);
    if (m.brokenImgs.length) issues.push(`broken images: ${m.brokenImgs.join(", ")}`);
    await page.screenshot({ path: path.join(OUT, `${t.name}__${name}.png`), fullPage: true });
    problems += issues.length;
    console.log(`${issues.length ? "ISSUES" : "ok    "} ${t.name.padEnd(15)} ${name.padEnd(14)} ${issues.join(" | ")}`);
    await page.close();
  }
  await browser.close();
}
console.log(`\nScreenshots: ${OUT}\n${problems ? problems + " issue(s)" : "No issues found"}`);
process.exit(problems ? 1 : 0);
