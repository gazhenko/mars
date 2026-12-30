import type { NextConfig } from "next";

const pagesUrl = process.env.PAGES_URL;
const nextConfig: NextConfig = pagesUrl
  ? {
      output: "export",
      basePath: new URL(pagesUrl).pathname.replace(/\/$/, ""),
      trailingSlash: true,
    }
  : {};

export default nextConfig;
