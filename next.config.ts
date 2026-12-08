import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The route reads the library's schemas; load react-lang with normal React, not the react-server build.
  serverExternalPackages: ["@openuidev/react-lang"],
};

export default nextConfig;
