"use client";

import manifest from "./image-manifest.json";

type Entry = { slug: string; widths: number[] };
const MAP = manifest as Record<string, Entry>;

/**
 * next/image loader for pre-built images (see scripts/build-images.mjs).
 * Returns the smallest pre-built WebP at least as wide as the browser asked for,
 * so every image is a plain CDN file and nothing is converted on request.
 */
export default function prebuiltLoader({ src, width }: { src: string; width: number; quality?: number }) {
  const e = MAP[src];
  if (!e) return src; // not pre-built: serve the original file as is
  const w = e.widths.find((x) => x >= width) ?? e.widths[e.widths.length - 1];
  return `/img/${e.slug}-${w}.webp`;
}
