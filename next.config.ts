import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Alle Seiten sind personalisiert (Login), daher dynamisches Rendering ohne Cache Components.
  cacheComponents: false,
  partialPrefetching: false,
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
