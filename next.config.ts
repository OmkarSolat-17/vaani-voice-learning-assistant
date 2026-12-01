import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A new id per build: the service worker replaces saved pages after an update.
  env: { VAANI_BUILD: process.env.VAANI_BUILD ?? Date.now().toString(36) },
  cacheComponents: true,
  partialPrefetching: true,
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
