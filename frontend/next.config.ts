import type { NextConfig } from "next";

// Next.js stores rewrites in the production build. Only the container uses Compose DNS.
const docker = process.env.MARSA_DOCKER === "1";
const apiOrigin = docker ? "http://backend:8000" : "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  output: docker ? "standalone" : undefined,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
  experimental: {
    agentFeedback: true,
  },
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
