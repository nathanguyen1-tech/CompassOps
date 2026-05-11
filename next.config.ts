import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 là native addon — để Node nạp trực tiếp, không bundle.
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
