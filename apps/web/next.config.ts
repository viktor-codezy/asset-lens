import path from "node:path";
import type { NextConfig } from "next";

const apiUrl = process.env.API_INTERNAL_URL ?? "http://localhost:3001";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: path.join(__dirname, "../.."),
  turbopack: { root: path.join(__dirname, "../..") },
  // The browser only talks to this app, so the API needs no CORS rules and stays private.
  rewrites: async () => [{ source: "/api/:path*", destination: `${apiUrl}/:path*` }],
};

export default nextConfig;
