import type {
  MesaGameDefinition,
  EngineStage,
  GameStatus,
  GameHosting,
} from "@/lib/mesa/game-contract";

export { sharesMesaRoom } from "@/lib/mesa/game-contract";
export type { MesaGameDefinition, EngineStage, GameStatus, GameHosting };
export type Game = MesaGameDefinition;

// Catálogo único d'A Mesa. Novo jogo = definição + cena visual; as regras
// continuam isoladas no próprio jogo.
//
// Hospedagem (ver game-contract):
// - `zone`     → FDP e Cassino: mesmo monorepo, servidos como zona interna,
//   compartilham a sala do salão.
// - `external` → repo e banco próprios; A Mesa só conhece o link e abre o jogo
//   direto (ele tem o próprio lobby).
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
    hosting: "external",
    repo: "https://github.com/JablesPoles/SEM-PERDAO",
    playUrl:
      process.env.NEXT_PUBLIC_URL_SEM_PERDAO ??
      "https://sem-perdao.vercel.app/",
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
    hosting: "zone",
    repo: "https://github.com/gabrielbueno99/FDP",
    playUrl:
      process.env.NEXT_PUBLIC_URL_FDP ??
      "/fdp",
    presentation: {
      // Boteco, não cassino: madeira e âmbar de chopp. O verde-feltro saiu
      // do FDP junto com a temática, e ficou só na mesa do Cassino.
      scene: "fodinha",
      fundo: "#2c1c12",
      texto: "#f3e6cd",
      acento: "#e6a942",
      feltro: "#7a4a26",
      luz: "#ffcf7d",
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
    hosting: "external",
    repo: "https://github.com/ppvaz/coup-game",
    playUrl:
      process.env.NEXT_PUBLIC_URL_LA_CORTE ??
      "https://coup-game-swart.vercel.app/",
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
    hosting: "external",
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
    hosting: "zone",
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
  {
    id: "zero-testemunhas",
    nome: "Zero Testemunhas",
    marca: "ZERO TESTEMUNHAS",
    codigoMesa: "ZT-30",
    tagline: "arena FPS · deathmatch",
    descricao:
      "Dez entram, um sai com vinte. Arena 3D brutal, partidas rápidas por código e nenhuma desculpa.",
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: [5, 15],
    playersNote: "salas por código · bots",
    status: "no-ar",
    engine: "familia",
    hosting: "external",
    repo: "https://github.com/",
    playUrl:
      process.env.NEXT_PUBLIC_URL_ZERO_TESTEMUNHAS ??
      "https://zero-testemunhas.vercel.app/",
    presentation: {
      scene: "arena",
      fundo: "#141414",
      texto: "#f2efe9",
      acento: "#ee4530",
      feltro: "#1c1c1c",
      luz: "#ff5a3c",
    },
  },
  {
    id: "minhocas",
    nome: "Minhocas",
    marca: "MINHOCAS",
    codigoMesa: "MH-42",
    tagline: "artilharia 2D",
    descricao:
      "Caos tático de orçamento duvidoso. Mire, calibre a força e mande a minhoca voar — no mesmo PC ou online.",
    minPlayers: 2,
    maxPlayers: 9,
    estimatedMinutes: [10, 25],
    playersNote: "local ou sala online",
    status: "no-ar",
    engine: "familia",
    hosting: "external",
    repo: "https://github.com/",
    playUrl:
      process.env.NEXT_PUBLIC_URL_MINHOCAS ??
      "https://minhocas-2d.vercel.app/",
    presentation: {
      // Artilharia a céu aberto: entardecer, grama e terra. Antes era verde
      // escuro com dourado, praticamente o mesmo card do Cassino.
      scene: "minhocas",
      fundo: "#24425c",
      texto: "#eef3e4",
      acento: "#f2a03d",
      feltro: "#4a7c32",
      luz: "#ffd98a",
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
