import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const monorepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Zona do monorepo A Mesa: assets, navegação interna e PWA ficam sob a mesma
// URL pública, mesmo enquanto o Cassino ainda possui deploy independente.
const nextConfig: NextConfig = {
  basePath: "/cassino",
  outputFileTracingRoot: monorepoRoot,
};

export default nextConfig;
