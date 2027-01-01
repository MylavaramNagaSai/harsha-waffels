import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    const noCacheHeaders = [
      {
        key: "Cache-Control",
        value: "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
      },
      { key: "Pragma", value: "no-cache" },
      { key: "Expires", value: "0" },
      { key: "Surrogate-Control", value: "no-store" },
    ];

    const globalSecurityHeaders = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      {
        key: "Strict-Transport-Security",
        value: "max-age=63072000; includeSubDomains; preload",
      },
      {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
      },
    ];

    return [
      {
        source: "/(.*)",
        headers: globalSecurityHeaders,
      },
      {
        source: "/admin/:path*",
        headers: noCacheHeaders,
      },
      {
        source: "/admin",
        headers: noCacheHeaders,
      },
      {
        source: "/kitchen/:path*",
        headers: noCacheHeaders,
      },
      {
        source: "/kitchen",
        headers: noCacheHeaders,
      },
      {
        source: "/api/:path*",
        headers: noCacheHeaders,
      },
    ];
  },
};

export default nextConfig;
