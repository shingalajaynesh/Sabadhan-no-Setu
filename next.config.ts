import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongoose", "mongodb-memory-server"],
  // Every image is pre-built at each width as WebP (npm run images), so Vercel serves plain CDN files
  // and never converts an image while a visitor waits. See scripts/build-images.mjs.
  images: { loader: "custom", loaderFile: "./src/lib/image-loader.ts" },
  async headers() {
    return [{ source: "/img/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }] }];
  },
  // Local dev database files must never be traced into the production bundle.
  outputFileTracingExcludes: { "*": [".data/**"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
