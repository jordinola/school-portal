import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Required for Docker standalone output (copies server.js + minimal deps)
  output: 'standalone',
};

export default nextConfig;
