import type {
  MesaGameDefinition,
  EngineStage,
  GameStatus,
} from "@/lib/mesa/game-contract";

export type { MesaGameDefinition, EngineStage, GameStatus };
export type Game = MesaGameDefinition;

// Catálogo único d'A Mesa. Novo jogo = definição + cena visual; as regras
// continuam isoladas no próprio jogo e futuramente entram por adaptador.
export const GAMES: MesaGameDefinition[] = [
  {
    id: "sem-perdao",
    nome: "Sem Perdão",
    marca: "SEM PERDÃO*",
    codigoMesa: "SP-01",
    tagline: "cartas contra a humanidade",
    descricao:
      "Um juiz, uma pergunta terrível e a resposta mais cruel da mesa leva o ponto. O tribunal mais caótico da casa.",
    minPlayers: 3,
    maxPlayers: 12,
    estimatedMinutes: [20, 45],
    playersNote: "completa com bots",
    adulto: true,
    status: "no-ar",
    engine: "base",
    repo: "https://github.com/JablesPoles/SEM-PERDAO",
    playUrl:
      process.env.NEXT_PUBLIC_URL_SEM_PERDAO ??
      "/sem-perdao",
    presentation: {
      scene: "tribunal",
      fundo: "#f2efe9",
      texto: "#17161a",
      acento: "#ff3b2f",
      feltro: "#25242a",
      luz: "#ff3b2f",
    },
  },
  {
    id: "fdp",
    nome: "FDP",
    marca: "FDP",
    codigoMesa: "FDP-05",
    tagline: "fodinha — filho da puta",
    descricao:
      "Declare quantas vazas vai fazer e pague caro se errar. Manilha, cinco vidas e só um sobrevivente.",
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: [15, 35],
    playersNote: "solo contra bots",
    status: "no-ar",
    engine: "familia",
    repo: "https://github.com/gabrielbueno99/FDP",
    playUrl:
      process.env.NEXT_PUBLIC_URL_FDP ??
      "/fdp",
    presentation: {
      scene: "fodinha",
      fundo: "#123524",
      texto: "#f4eddc",
      acento: "#c9a55a",
      feltro: "#123f2c",
      luz: "#e7b95c",
    },
  },
  {
    id: "la-corte",
    nome: "La Corte",
    marca: "LA CORTE",
    codigoMesa: "LC-06",
    tagline: "blefe e influência",
    descricao:
      "Minta sobre suas influências, conteste a corte e seja o último de pé entre moedas, retratos e traições.",
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: [15, 30],
    playersNote: "bots na partida solo",
    status: "no-ar",
    engine: "migracao",
    repo: "https://github.com/ppvaz/coup-game",
    playUrl:
      process.env.NEXT_PUBLIC_URL_LA_CORTE ??
      "/la-corte",
    presentation: {
      scene: "corte",
      fundo: "#221833",
      texto: "#efe6d8",
      acento: "#d4a94e",
      feltro: "#3a244d",
      luz: "#c992ff",
    },
  },
  {
    id: "mistory",
    nome: "MiStory",
    marca: "MISTORY",
    codigoMesa: "MI-08",
    tagline: "enigmas de sim ou não",
    descricao:
      "O mestre conhece a história completa. A mesa pergunta, investiga e tenta desvendar o mistério antes do tempo acabar.",
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: [20, 50],
    playersNote: "um jogador é o mestre",
    status: "no-ar",
    engine: "migracao",
    repo: "https://github.com/GabrielVanzo/MiStory",
    playUrl:
      process.env.NEXT_PUBLIC_URL_MISTORY ??
      "https://mistory-teal.vercel.app/",
    presentation: {
      scene: "misterio",
      fundo: "#10131f",
      texto: "#e6e9f5",
      acento: "#7c8cf8",
      feltro: "#17203d",
      luz: "#7c8cf8",
    },
  },
  {
    id: "cassino",
    nome: "Cassino",
    marca: "CASSINO",
    codigoMesa: "CS-21",
    tagline: "poker & blackjack",
    descricao:
      "Uma casa de apostas fictícias, com fichas apenas da sessão. Lá dentro você escolhe entre Poker e Blackjack.",
    minPlayers: 1,
    maxPlayers: 9,
    estimatedMinutes: [15, 90],
    playersNote: "dois modos dentro do jogo",
    status: "beta",
    engine: "planejado",
    playUrl:
      process.env.NEXT_PUBLIC_URL_CASSINO ??
      // A URL pública é sempre da zona d'A Mesa. Em desenvolvimento o rewrite
      // do hub encaminha para o processo do Cassino na porta 3000.
      "/cassino",
    presentation: {
      scene: "cassino",
      fundo: "#11271f",
      texto: "#f4eddc",
      acento: "#e0b85f",
      feltro: "#0b5a3d",
      luz: "#f2c46b",
    },
  },
];

export const GAMES_BY_ID = new Map(GAMES.map((game) => [game.id, game]));

export const ENGINE_LABEL: Record<EngineStage, string> = {
  base: "motor de referência",
  familia: "mesma família",
  migracao: "migração planejada",
  planejado: "nasce no motor comum",
};

export const STATUS_LABEL: Record<GameStatus, string> = {
  "no-ar": "aberta",
  beta: "laboratório",
  "em-breve": "em construção",
};

export function playerRange(game: MesaGameDefinition): string {
  return game.minPlayers === game.maxPlayers
    ? `${game.minPlayers} jogadores`
    : `${game.minPlayers}–${game.maxPlayers} jogadores`;
}

export function durationRange(game: MesaGameDefinition): string {
  const [min, max] = game.estimatedMinutes;
  return min === max ? `${min} min` : `${min}–${max} min`;
}
