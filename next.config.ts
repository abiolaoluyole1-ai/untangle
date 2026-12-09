import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // fonts for the share images are read from node_modules at runtime
  outputFileTracingIncludes: { "/**": ["./node_modules/@fontsource/inter/files/inter-latin-800-normal.woff", "./node_modules/@fontsource/inter/files/inter-latin-400-normal.woff", "./node_modules/@fontsource/inter/files/inter-latin-600-normal.woff"] },
};

export default nextConfig;
