import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    // the service worker must never be cached, or updates never reach phones
    return [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }];
  },
};

export default nextConfig;
