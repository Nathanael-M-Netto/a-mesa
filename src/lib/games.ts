// Registro central dos jogos da casa. Novo jogo = nova entrada aqui.
// URLs de produção têm padrão aqui; NEXT_PUBLIC_URL_* no .env sobrescreve.

export type GameStatus = "no-ar" | "beta" | "em-breve";

// Onde o jogo está em relação ao motor base (o do SEM PERDÃO):
// "base"     — é o motor de referência
// "familia"  — mesma família (Next + Supabase Realtime, host autoritativo), a alinhar
// "migracao" — stack própria hoje, migração pro motor base planejada
export type EngineStage = "base" | "familia" | "migracao";

export type Game = {
  id: string;
  nome: string;
  marca: string; // como o nome aparece no card (com quebras/asteriscos)
  tagline: string;
  descricao: string;
  jogadores: string;
  adulto?: boolean;
  status: GameStatus;
  engine: EngineStage;
  repo: string;
  playUrl?: string;
  // Paleta do card — cada jogo mantém a própria identidade dentro do hub
  cor: {
    fundo: string;
    texto: string;
    acento: string;
    borda?: string;
  };
};

export const GAMES: Game[] = [
  {
    id: "sem-perdao",
    nome: "Sem Perdão",
    marca: "SEM PERDÃO*",
    tagline: "cartas contra a humanidade",
    descricao:
      "Um juiz, uma pergunta terrível e a resposta mais cruel da mesa leva o ponto. Modos 1 Juiz e Democracia, baralho editável.",
    jogadores: "3–12 · completa com bots",
    adulto: true,
    status: "no-ar",
    engine: "base",
    repo: "https://github.com/JablesPoles/SEM-PERDAO",
    playUrl: process.env.NEXT_PUBLIC_URL_SEM_PERDAO ?? "https://sem-perdao.vercel.app/",
    cor: { fundo: "#f2efe9", texto: "#17161a", acento: "#ff3b2f" },
  },
  {
    id: "fdp",
    nome: "FDP",
    marca: "FDP",
    tagline: "fodinha — filho da puta",
    descricao:
      "Declare quantas vazas vai fazer e pague caro se errar. Manilha, rodada às cegas, 5 vidas e só um sobrevivente.",
    jogadores: "2–10 · solo contra bots",
    status: "no-ar",
    engine: "familia",
    repo: "https://github.com/gabrielbueno99/FDP",
    playUrl: process.env.NEXT_PUBLIC_URL_FDP ?? "https://fdp-game-git-main-gabriel-bueno-s-projects1.vercel.app/",
    cor: { fundo: "#123524", texto: "#f4eddc", acento: "#c9a55a" },
  },
  {
    id: "la-corte",
    nome: "La Corte",
    marca: "LA CORTE",
    tagline: "blefe e influência (Coup)",
    descricao:
      "Intriga renascentista: minta sobre suas influências, conteste as alegações alheias e seja o último de pé na corte.",
    jogadores: "2–6 · bots na solo",
    status: "no-ar",
    engine: "migracao",
    repo: "https://github.com/ppvaz/coup-game",
    playUrl: process.env.NEXT_PUBLIC_URL_LA_CORTE ?? "https://coup-game-swart.vercel.app/",
    cor: { fundo: "#221833", texto: "#efe6d8", acento: "#d4a94e" },
  },
  {
    id: "mistory",
    nome: "MiStory",
    marca: "MISTORY",
    tagline: "enigmas de sim ou não",
    descricao:
      "O mestre conhece a história completa; a mesa faz perguntas de sim ou não até alguém desvendar o mistério.",
    jogadores: "2–8 · com mestre",
    status: "no-ar",
    engine: "migracao",
    repo: "https://github.com/GabrielVanzo/MiStory",
    playUrl: process.env.NEXT_PUBLIC_URL_MISTORY ?? "https://mistory-teal.vercel.app/",
    cor: { fundo: "#10131f", texto: "#e6e9f5", acento: "#7c8cf8" },
  },
];

export const ENGINE_LABEL: Record<EngineStage, string> = {
  base: "motor base",
  familia: "mesma família",
  migracao: "migração planejada",
};

export const STATUS_LABEL: Record<GameStatus, string> = {
  "no-ar": "no ar",
  beta: "beta",
  "em-breve": "em breve",
};
