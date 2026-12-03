// Pre-builds every image the site shows, at every width it can ask for, as WebP in public/img/.
// The site then serves plain files from Vercel's CDN: nothing is converted while a visitor waits,
// and Vercel's monthly image-optimisation quota is never used.
//
// Run after adding or changing anything in public/brand or public/photos:  npm run images
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC = path.join(ROOT, "public");
const OUT = path.join(PUBLIC, "img");
const MANIFEST = path.join(ROOT, "src", "lib", "image-manifest.json");
const SOURCES = ["brand", "photos"];
// Covers phones at 1x–3x and desktops; the loader picks the nearest one at or above what the browser asks for.
const WIDTHS = [160, 320, 480, 640, 828, 1080, 1280, 1600];
// The poster is only used for WhatsApp/social previews, never through next/image.
const SKIP = new Set(["/brand/poster.jpg", "/brand/title-lockup.jpg", "/brand/swamiji-hd.jpg", "/brand/swamiji-cutout.png"]);

const files = [];
for (const dir of SOURCES) {
  for (const f of fs.readdirSync(path.join(PUBLIC, dir), { recursive: true })) {
    if (/\.(png|jpe?g|webp)$/i.test(f)) files.push(`/${dir}/${String(f).replace(/\\/g, "/")}`);
  }
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const manifest = {};
let total = 0;
for (const src of files.sort()) {
  if (SKIP.has(src)) continue;
  const input = path.join(PUBLIC, src);
  const { width } = await sharp(input).metadata();
  const widths = [...new Set([...WIDTHS.filter((w) => w < width), width])].sort((a, b) => a - b);
  const slug = src.slice(1).replace(/\.[^.]+$/, "").replace(/[/\\]/g, "-");
  for (const w of widths) {
    const out = path.join(OUT, `${slug}-${w}.webp`);
    await sharp(input).resize({ width: w, withoutEnlargement: true }).webp({ quality: 78, effort: 6 }).toFile(out);
    total += fs.statSync(out).size;
  }
  manifest[src] = { slug, widths };
  console.log(`${src.padEnd(40)} ${widths.join(", ")}`);
}

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`\n${Object.keys(manifest).length} images, ${Math.round(total / 1024)} KB in public/img`);
