import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["22.22.22.2", "localhost", "127.0.0.1"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;