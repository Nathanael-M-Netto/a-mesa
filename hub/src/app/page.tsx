import {
  durationRange,
  ENGINE_LABEL,
  GAMES,
  playerRange,
  sharesMesaRoom,
  STATUS_LABEL,
  type Game,
} from "@/lib/games";
import { SalonLastViewRedirect, SalonViewToggle } from "@/components/SalonViewToggle";

function GameCard({ game, index }: { game: Game; index: number }) {
  const palette = game.presentation;

  return (
    <article
      className="game-card rounded-2xl p-6 flex flex-col gap-4 border"
      style={{
        background: palette.fundo,
        color: palette.texto,
        borderColor: `${palette.acento}55`,
        animationDelay: `${index * 80}ms`,
      }}
    >
      {/* `min-w-0` porque um item flex não encolhe abaixo da palavra mais
          longa por padrão: "TESTEMUNHAS" empurrava o selo de status pra fora
          da borda do card. */}
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-3xl leading-[0.95] min-w-0 break-words">
          {game.marca.split("*")[0]}
          {game.marca.includes("*") && (
            <span style={{ color: palette.acento }}>*</span>
          )}
        </h2>
        <span
          className="shrink-0 text-[10px] font-bold tracking-[0.15em] uppercase rounded-full px-2.5 py-1 border"
          style={{ borderColor: palette.acento, color: palette.acento }}
        >
          {STATUS_LABEL[game.status]}
        </span>
      </div>

      <p
        className="text-[11px] font-bold tracking-[0.15em] uppercase -mt-2"
        style={{ color: palette.acento }}
      >
        {game.tagline}
        {game.adulto && " · 18+"}
      </p>

      <p className="text-sm leading-relaxed font-medium opacity-80 flex-1">
        {game.descricao}
      </p>

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-bold opacity-60">
        <span>{playerRange(game)}</span>
        <span>·</span>
        <span>{durationRange(game)}</span>
      </div>

      <div className="flex items-center gap-2">
        {game.playUrl ? (
          <a
            href={`/jogos/${game.id}`}
            // Jogo externo (repo próprio) abre em nova aba e mantém A Mesa viva.
            {...(sharesMesaRoom(game) ? {} : { target: "_blank", rel: "noreferrer" })}
            className="flex-1 h-11 rounded-xl font-display text-sm tracking-wide flex items-center justify-center transition-all hover:brightness-110 active:scale-95"
            style={{ background: palette.acento, color: palette.fundo }}
          >
            {sharesMesaRoom(game) ? "JOGAR" : "JOGAR ↗"}
          </a>
        ) : (
          <span
            className="flex-1 h-11 rounded-xl font-display text-sm tracking-wide flex items-center justify-center border opacity-50"
            style={{ borderColor: palette.texto }}
          >
            EM CONSTRUÇÃO
          </span>
        )}
        {game.repo && (
          <a
            href={game.repo}
            target="_blank"
            rel="noreferrer"
            className="h-11 px-4 rounded-xl border font-bold text-[12px] flex items-center justify-center transition-all hover:opacity-100 opacity-70 active:scale-95"
            style={{ borderColor: palette.texto, color: palette.texto }}
          >
            GitHub
          </a>
        )}
      </div>

      <div
        className="text-[10px] font-bold tracking-[0.12em] uppercase opacity-50"
        title="Situação em relação ao motor compartilhado"
      >
        {ENGINE_LABEL[game.engine]}
      </div>
    </article>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen hub-bg flex flex-col items-center px-6 py-14">
      <SalonLastViewRedirect />
      <header className="text-center max-w-2xl">
        <p className="text-gray text-[11px] font-bold tracking-[0.3em] uppercase mb-4">
          os jogos da firma
        </p>
        <h1 className="font-display text-6xl sm:text-7xl leading-[0.92]">
          A MESA<span className="text-red">.</span>
        </h1>
        <p className="text-gray text-sm font-medium mt-5 leading-relaxed">
          Sala por código, sem cadastro, direto no navegador. Escolhe o jogo,
          manda o link no grupo e pronto.
        </p>

        <div className="mt-7 flex justify-center">
          <SalonViewToggle current="2d" />
        </div>
      </header>

      <div className="h-0.5 w-16 my-10 bg-paper/20" />

      <main className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 gap-5">
        {GAMES.map((game, index) => (
          <GameCard key={game.id} game={game} index={index} />
        ))}
      </main>

      <section className="w-full max-w-5xl mt-12 rounded-2xl border border-line bg-panel p-6 sm:p-8">
        <p className="font-display text-sm tracking-wide mb-3">
          UM MOTOR, VÁRIAS IDENTIDADES
        </p>
        <p className="text-gray text-sm leading-relaxed font-medium max-w-3xl">
          Sala, presença, reconexão, áudio, chat, reações, HUD e palco 3D
          convergem para a mesma base. Cada jogo continua dono das próprias
          regras, segredos e direção de arte.
        </p>
      </section>

      <section className="w-full max-w-5xl mt-5 rounded-2xl border border-dashed border-line p-6 sm:p-8 text-center">
        <p className="font-display text-sm tracking-wide text-gray">
          O PRÓXIMO JOGO: CASSINO
        </p>
        <p className="text-gray/70 text-[13px] font-medium mt-2">
          Uma experiência separada com dois modos internos: Blackjack e Poker.
        </p>
      </section>

      <footer className="mt-12 text-gray/50 text-[11px] font-bold tracking-[0.2em] uppercase">
        a mesa · {new Date().getFullYear()}
      </footer>
    </div>
  );
}
