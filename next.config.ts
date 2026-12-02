import type { NextConfig } from "next";

// GitHub Pages serves the site from /<repo>/: the workflow sets NEXT_PUBLIC_BASE_PATH=/codice-chiaro.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath,
  images: { unoptimized: true },
};

export default nextConfig;
