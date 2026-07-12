import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @react-pdf/renderer must not be bundled — it relies on Node internals.
  serverExternalPackages: ["@react-pdf/renderer"],
};

export default nextConfig;
