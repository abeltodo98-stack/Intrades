import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@intrades/shared"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  async headers() {
    // Private pre-launch: ask search engines not to index anything.
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
  },
};

export default nextConfig;
