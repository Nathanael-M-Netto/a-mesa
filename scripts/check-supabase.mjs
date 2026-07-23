import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const services = [
  {
    name: "A Mesa / Cassino",
    file: "cassino/.env.local",
    urlKey: "NEXT_PUBLIC_SUPABASE_URL",
    keyKeys: ["NEXT_PUBLIC_SUPABASE_ANON_KEY"],
  },
  {
    name: "Coup / La Corte",
    file: "coup-game/.env.local",
    urlKey: "VITE_SUPABASE_URL",
    keyKeys: ["VITE_SUPABASE_PUBLISHABLE_KEY", "VITE_SUPABASE_ANON_KEY"],
  },
  {
    name: "Sem Perdão",
    file: "SEM-PERDAO/.env.local",
    urlKey: "NEXT_PUBLIC_SUPABASE_URL",
    keyKeys: ["NEXT_PUBLIC_SUPABASE_ANON_KEY"],
  },
  {
    name: "FDP",
    file: "FDP/.env.local",
    urlKey: "NEXT_PUBLIC_SUPABASE_URL",
    keyKeys: ["NEXT_PUBLIC_SUPABASE_ANON_KEY"],
  },
];

function parseEnv(source) {
  const result = {};
  for (const rawLine of source.split(/\r?\n/u)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/u);
    if (!match) continue;
    let value = match[2].trim();
    if (
      value.length >= 2
      && ((value.startsWith('"') && value.endsWith('"'))
        || (value.startsWith("'") && value.endsWith("'")))
    ) {
      value = value.slice(1, -1);
    }
    result[match[1]] = value;
  }
  return result;
}

async function check(service) {
  let source;
  try {
    source = await readFile(path.join(root, service.file), "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") {
      console.log(`ignorado: ${service.name} (sem .env.local)`);
      return true;
    }
    throw error;
  }

  const env = parseEnv(source);
  const url = env[service.urlKey]?.replace(/\/+$/u, "");
  const publicKey = service.keyKeys.map((key) => env[key]).find(Boolean);
  if (!url || !publicKey) {
    console.error(`falhou: ${service.name} (variáveis públicas incompletas)`);
    return false;
  }

  try {
    const response = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: publicKey },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      console.error(`falhou: ${service.name} (HTTP ${response.status})`);
      return false;
    }
    console.log(`ok: ${service.name}`);
    return true;
  } catch (error) {
    console.error(`falhou: ${service.name} (${error?.name ?? "erro de rede"})`);
    return false;
  }
}

const results = await Promise.all(services.map(check));
if (results.some((result) => !result)) process.exitCode = 1;
