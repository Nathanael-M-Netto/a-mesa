import { rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const targets = [
  "hub/.next",
  "cassino/.next",
  "FDP/.next",
  "SEM-PERDAO/.next",
  "coup-game/dist",
  "hub/coverage",
  "cassino/coverage",
  "FDP/coverage",
  "SEM-PERDAO/coverage",
  "coup-game/coverage",
  ".audit",
];

for (const relative of targets) {
  const target = path.resolve(root, relative);
  if (!target.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Alvo fora do monorepo: ${target}`);
  }
  await rm(target, { recursive: true, force: true });
  console.log(`limpo: ${relative}`);
}
