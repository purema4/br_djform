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
  images: {
    remotePatterns: [new URL('https://berlinrecords.s3.us-east-1.amazonaws.com/**')],
  },
};

export default nextConfig;
