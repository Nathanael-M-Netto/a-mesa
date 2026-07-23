import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const monorepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const nextConfig: NextConfig = {
  basePath: "/sem-perdao",
  outputFileTracingRoot: monorepoRoot,
  transpilePackages: ["@a-mesa/tabletop-stage"],
};

export default nextConfig;
