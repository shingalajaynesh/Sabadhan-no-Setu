import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["mongoose", "mongodb-memory-server"],
  // Photos are stored as WebP; phones get AVIF/WebP at their own size.
  images: { formats: ["image/avif", "image/webp"] },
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
