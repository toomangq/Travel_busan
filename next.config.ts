import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // 임시 터널(localtunnel)로 모바일에서 개발 서버를 볼 때 필요
  allowedDevOrigins: ["*.loca.lt", "*.trycloudflare.com"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
