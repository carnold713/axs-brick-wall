import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // troika-three-text and three ship modern ESM; keep them transpiled for safety.
  transpilePackages: ["three"],
  experimental: {
    optimizePackageImports: ["@react-three/drei"],
  },
};

export default nextConfig;
