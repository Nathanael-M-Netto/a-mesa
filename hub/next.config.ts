import type { NextConfig } from "next";
import path from "node:path";
import { fileURLToPath } from "node:url";

const monorepoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const casinoZone = process.env.CASINO_ZONE_ORIGIN
  ?? (process.env.NODE_ENV === "development" ? "http://localhost:3000" : null);
const fdpZone = process.env.FDP_ZONE_ORIGIN
  ?? (process.env.NODE_ENV === "development" ? "http://localhost:3001" : null);
const semPerdaoZone = process.env.SEM_PERDAO_ZONE_ORIGIN
  ?? (process.env.NODE_ENV === "development" ? "http://localhost:3002" : null);
const corteZone = process.env.CORTE_ZONE_ORIGIN
  ?? (process.env.NODE_ENV === "development" ? "http://localhost:3003" : null);

const nextConfig: NextConfig = {
  outputFileTracingRoot: monorepoRoot,
  transpilePackages: ["@a-mesa/tabletop-stage"],
  async rewrites() {
    return [
      casinoZone && {
        source: "/cassino/:path*",
        destination: `${casinoZone}/cassino/:path*`,
      },
      fdpZone && {
        source: "/fdp/:path*",
        destination: `${fdpZone}/fdp/:path*`,
      },
      semPerdaoZone && {
        source: "/sem-perdao/:path*",
        destination: `${semPerdaoZone}/sem-perdao/:path*`,
      },
      corteZone && {
        source: "/la-corte/:path*",
        destination: `${corteZone}/la-corte/:path*`,
      },
    ].filter((rewrite): rewrite is { source: string; destination: string } => Boolean(rewrite));
  },
};

export default nextConfig;
