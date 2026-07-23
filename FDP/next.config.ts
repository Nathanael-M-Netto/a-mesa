import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const monorepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const nextConfig: NextConfig = {
  basePath: "/fdp",
  outputFileTracingRoot: monorepoRoot,
};

export default nextConfig;
