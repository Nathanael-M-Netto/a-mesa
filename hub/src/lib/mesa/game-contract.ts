export type GameStatus = "no-ar" | "beta" | "em-breve";

export type EngineStage = "base" | "familia" | "migracao" | "planejado";

export type SceneIdentity =
  | "tribunal"
  | "fodinha"
  | "corte"
  | "misterio"
  | "cassino";

/**
 * Contrato público de um jogo dentro d'A Mesa.
 *
 * A Mesa pode listar, enquadrar e abrir um jogo sem conhecer suas regras.
 * Quando os jogos forem migrados para o mesmo repositório, createGame e
 * projectTableView serão adicionados por adaptadores próprios de cada jogo.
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
  repo?: string;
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
