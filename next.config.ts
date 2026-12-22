import type { NextConfig } from "next";

import { contentSecurityPolicy, PUBLIC_PATHS_SOURCE } from "./src/lib/content-security-policy";

/** Baseline security headers, on every response. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // The microphone is for the Speaking Lab, on Lexora itself.
  { key: "Permissions-Policy", value: "camera=(), geolocation=(), microphone=(self), payment=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // The signed-in areas get theirs, with a nonce, from src/proxy.ts.
      {
        source: PUBLIC_PATHS_SOURCE,
        headers: [
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy({ dev: process.env.NODE_ENV === "development" }),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
