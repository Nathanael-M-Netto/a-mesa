import type { CasinoAppearance } from "@/lib/three/casinoGuest";

export const DEFAULT_CASINO_APPEARANCE: CasinoAppearance = {
  jacket: "ink",
  hat: "fedora",
  shirt: "ivory",
  face: "calm",
  accessory: "bowtie",
  skin: "warm",
};

export interface CasinoProfile {
  name: string;
  appearance: CasinoAppearance;
}

export interface CasinoAppearanceGroup {
  key: keyof CasinoAppearance;
  label: string;
  options: Array<{ value: string; label: string }>;
}

export const CASINO_APPEARANCE_GROUPS: CasinoAppearanceGroup[] = [
  {
    key: "jacket",
    label: "Paletó",
    options: [
      { value: "ink", label: "Carvão" },
      { value: "wine", label: "Borgonha" },
      { value: "ivory", label: "Marfim" },
      { value: "emerald", label: "Esmeralda" },
      { value: "midnight", label: "Meia-noite" },
    ],
  },
  {
    key: "shirt",
    label: "Camisa",
    options: [
      { value: "ivory", label: "Creme" },
      { value: "black", label: "Preta" },
      { value: "ruby", label: "Rubi" },
    ],
  },
  {
    key: "hat",
    label: "Chapéu",
    options: [
      { value: "fedora", label: "Fedora" },
      { value: "visor", label: "Viseira" },
      { value: "bowler", label: "Coco" },
      { value: "none", label: "Sem chapéu" },
    ],
  },
  {
    key: "face",
    label: "Expressão-base",
    options: [
      { value: "calm", label: "Frio" },
      { value: "grin", label: "Sorriso" },
      { value: "sharp", label: "Afiado" },
      { value: "sleepy", label: "Sonolento" },
    ],
  },
  {
    key: "accessory",
    label: "Acessório",
    options: [
      { value: "bowtie", label: "Gravata" },
      { value: "carnation", label: "Cravo" },
      { value: "pocketwatch", label: "Relógio" },
      { value: "none", label: "Lenço" },
    ],
  },
  {
    key: "skin",
    label: "Tom de pele",
    options: [
      { value: "light", label: "Claro" },
      { value: "warm", label: "Quente" },
      { value: "deep", label: "Profundo" },
    ],
  },
];

const PROFILE_KEY = "casino-player-profile-v2";
const LEGACY_APPEARANCE_KEY = "casino-appearance";
const APPEARANCE_EVENT = "casino-profile-change";
const DEFAULT_NAME = "NATH";

const VALID: { [K in keyof CasinoAppearance]: readonly CasinoAppearance[K][] } = {
  jacket: ["ink", "wine", "ivory", "emerald", "midnight"],
  hat: ["fedora", "visor", "bowler", "none"],
  shirt: ["ivory", "black", "ruby"],
  face: ["calm", "grin", "sharp", "sleepy"],
  accessory: ["bowtie", "carnation", "pocketwatch", "none"],
  skin: ["light", "warm", "deep"],
};

function isKnown<K extends keyof CasinoAppearance>(
  key: K,
  value: unknown,
): value is CasinoAppearance[K] {
  return (VALID[key] as readonly unknown[]).includes(value);
}

export function normalizeCasinoAppearance(value: unknown): CasinoAppearance {
  const candidate = value && typeof value === "object"
    ? value as Partial<CasinoAppearance>
    : {};
  return {
    jacket: isKnown("jacket", candidate.jacket) ? candidate.jacket : DEFAULT_CASINO_APPEARANCE.jacket,
    hat: isKnown("hat", candidate.hat) ? candidate.hat : DEFAULT_CASINO_APPEARANCE.hat,
    shirt: isKnown("shirt", candidate.shirt) ? candidate.shirt : DEFAULT_CASINO_APPEARANCE.shirt,
    face: isKnown("face", candidate.face) ? candidate.face : DEFAULT_CASINO_APPEARANCE.face,
    accessory: isKnown("accessory", candidate.accessory) ? candidate.accessory : DEFAULT_CASINO_APPEARANCE.accessory,
    skin: isKnown("skin", candidate.skin) ? candidate.skin : DEFAULT_CASINO_APPEARANCE.skin,
  };
}

function normalizeName(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_NAME;
  const clean = value.replace(/\s+/g, " ").trim().slice(0, 14);
  return clean || DEFAULT_NAME;
}

export function readCasinoProfile(): CasinoProfile {
  if (typeof window === "undefined") {
    return { name: DEFAULT_NAME, appearance: DEFAULT_CASINO_APPEARANCE };
  }
  try {
    const stored = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Partial<CasinoProfile> | null;
    if (stored) {
      return {
        name: normalizeName(stored.name),
        appearance: normalizeCasinoAppearance(stored.appearance),
      };
    }
    const legacy = JSON.parse(localStorage.getItem(LEGACY_APPEARANCE_KEY) ?? "null");
    return { name: DEFAULT_NAME, appearance: normalizeCasinoAppearance(legacy) };
  } catch {
    return { name: DEFAULT_NAME, appearance: DEFAULT_CASINO_APPEARANCE };
  }
}

export function readCasinoAppearance(): CasinoAppearance {
  return readCasinoProfile().appearance;
}

export function readCasinoName(): string {
  return readCasinoProfile().name;
}

export function writeCasinoProfile(profile: CasinoProfile): void {
  if (typeof window === "undefined") return;
  const normalized = {
    name: normalizeName(profile.name),
    appearance: normalizeCasinoAppearance(profile.appearance),
  };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(normalized));
  window.dispatchEvent(new Event(APPEARANCE_EVENT));
}

export function writeCasinoAppearance(appearance: CasinoAppearance): void {
  const current = readCasinoProfile();
  writeCasinoProfile({ ...current, appearance });
}

export function writeCasinoName(name: string): void {
  const current = readCasinoProfile();
  writeCasinoProfile({ ...current, name });
}

export function randomCasinoAppearance(): CasinoAppearance {
  const choose = <T,>(values: readonly T[]): T => values[Math.floor(Math.random() * values.length)];
  return {
    jacket: choose(VALID.jacket),
    hat: choose(VALID.hat),
    shirt: choose(VALID.shirt),
    face: choose(VALID.face),
    accessory: choose(VALID.accessory),
    skin: choose(VALID.skin),
  };
}

export function subscribeCasinoAppearance(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PROFILE_KEY || event.key === LEGACY_APPEARANCE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(APPEARANCE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(APPEARANCE_EVENT, onChange);
  };
}
