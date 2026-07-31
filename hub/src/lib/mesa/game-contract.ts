export type GameStatus = "no-ar" | "beta" | "em-breve";

export type EngineStage = "base" | "familia" | "migracao" | "planejado";

/**
 * Como o jogo é hospedado em relação a'A Mesa:
 *
 * - `zone`     — vive no mesmo monorepo do hub e é servido como uma zona
 *   (`/cassino`, `/fdp`). Compartilha a sala do salão: dá pra reunir a firma
 *   no lobby 3D e cair todo mundo junto na mesa. Hoje: FDP e Cassino.
 * - `external` — tem repositório e banco próprios; A Mesa só conhece o link.
 *   Abre o jogo direto (ele tem o próprio lobby), sem o handoff de sala do
 *   salão. Hoje: Sem Perdão, La Corte, MiStory e os jogos parceiros.
 */
export type GameHosting = "zone" | "external";

export type SceneIdentity =
  | "tribunal"
  | "fodinha"
  | "corte"
  | "misterio"
  | "cassino"
  | "arena"
  | "minhocas";

/**
 * Contrato público de um jogo dentro d'A Mesa.
 *
 * A Mesa pode listar, enquadrar e abrir um jogo sem conhecer suas regras.
 * Jogos `zone` expõem adaptadores (sala/projeção) no próprio repo; jogos
 * `external` são apenas endereçados pelo catálogo.
 */
export interface MesaGameDefinition {
  id: string;
  nome: string;
  marca: string;
  codigoMesa: string;
  tagline: string;
  descricao: string;
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: [number, number];
  playersNote?: string;
  adulto?: boolean;
  status: GameStatus;
  engine: EngineStage;
  hosting: GameHosting;
  repo?: string;
  /** Zona interna (`/cassino`) para `zone`; URL absoluta para `external`. */
  playUrl?: string;
  presentation: {
    scene: SceneIdentity;
    fundo: string;
    texto: string;
    acento: string;
    feltro: string;
    luz: string;
  };
}

/** Só os jogos `zone` participam da sala compartilhada do salão. */
export function sharesMesaRoom(game: Pick<MesaGameDefinition, "hosting">): boolean {
  return game.hosting === "zone";
}

export interface MesaGameSession {
  id: string;
  gameId: MesaGameDefinition["id"];
  startedAt: number;
}

export interface MesaPlayerIdentity {
  id: string;
  name: string;
  connected: boolean;
  ready: boolean;
  appearanceId: string;
}

export interface MesaRoom {
  code: string;
  hostId: string;
  status: "lobby" | "countdown" | "loading" | "playing" | "results";
  selectedGameId: MesaGameDefinition["id"] | null;
  players: MesaPlayerIdentity[];
  gameOptions: Record<string, unknown>;
  gameSession: MesaGameSession | null;
}
