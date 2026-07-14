import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow phone/tablet access via LAN IP during `next dev`
  allowedDevOrigins: ["192.168.0.116", "127.0.0.1", "localhost"],
};

export default nextConfig;
