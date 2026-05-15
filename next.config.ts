import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    serverActions: {
      bodySizeLimit: "5mb",
      allowedOrigins: ["http://localhost:3000", "https://djregistration.berlinrecords.cloud"],
    }
  },
  output: "standalone",
};

export default nextConfig;
