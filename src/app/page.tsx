import { ENGINE_LABEL, GAMES, STATUS_LABEL, type Game } from "@/lib/games";

function GameCard({ game, index }: { game: Game; index: number }) {
  const play = game.playUrl;

  return (
    <article
      className="game-card rounded-2xl p-6 flex flex-col gap-4 border"
      style={{
        background: game.cor.fundo,
        color: game.cor.texto,
        borderColor: game.cor.borda ?? "rgba(255,255,255,0.08)",
        animationDelay: `${index * 80}ms`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-3xl leading-[0.95]">
          {game.marca.split("*")[0]}
          {game.marca.includes("*") && (
            <span style={{ color: game.cor.acento }}>*</span>
          )}
        </h2>
        <span
          className="shrink-0 text-[10px] font-bold tracking-[0.15em] uppercase rounded-full px-2.5 py-1 border"
          style={{
            borderColor: game.cor.acento,
            color: game.cor.acento,
          }}
        >
          {STATUS_LABEL[game.status]}
        </span>
      </div>

      <p
        className="text-[11px] font-bold tracking-[0.15em] uppercase -mt-2"
        style={{ color: game.cor.acento }}
      >
        {game.tagline}
        {game.adulto && " · 18+"}
      </p>

      <p className="text-sm leading-relaxed font-medium opacity-80 flex-1">
        {game.descricao}
      </p>

      <div className="text-[12px] font-bold opacity-60">{game.jogadores}</div>

      <div className="flex items-center gap-2">
        {play ? (
          <a
            href={play}
            className="flex-1 h-11 rounded-xl font-display text-sm tracking-wide flex items-center justify-center transition-all hover:brightness-110 active:scale-95"
            style={{ background: game.cor.acento, color: game.cor.fundo }}
          >
            JOGAR
          </a>
        ) : (
          <span
            className="flex-1 h-11 rounded-xl font-display text-sm tracking-wide flex items-center justify-center border opacity-50"
            style={{ borderColor: game.cor.texto }}
          >
            URL NO .ENV
          </span>
        )}
        <a
          href={game.repo}
          target="_blank"
          rel="noreferrer"
          className="h-11 px-4 rounded-xl border font-bold text-[12px] flex items-center justify-center transition-all hover:opacity-100 opacity-70 active:scale-95"
          style={{ borderColor: game.cor.texto, color: game.cor.texto }}
        >
          GitHub
        </a>
      </div>

      <div
        className="text-[10px] font-bold tracking-[0.12em] uppercase opacity-50"
        title="Situação em relação ao motor base (o do Sem Perdão)"
      >
        ⚙ {ENGINE_LABEL[game.engine]}
      </div>
    </article>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen hub-bg flex flex-col items-center px-6 py-14">
      {/* Cabeçalho */}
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
      </header>

      <div className="h-0.5 w-16 my-10 bg-paper/20" />

      {/* Grade de jogos */}
      <main className="w-full max-w-5xl grid grid-cols-1 sm:grid-cols-2 gap-5">
        {GAMES.map((game, i) => (
          <GameCard key={game.id} game={game} index={i} />
        ))}
      </main>

      {/* O motor */}
      <section className="w-full max-w-5xl mt-12 rounded-2xl border border-line bg-panel p-6 sm:p-8">
        <p className="font-display text-sm tracking-wide mb-3">
          UM MOTOR, VÁRIOS JOGOS
        </p>
        <p className="text-gray text-sm leading-relaxed font-medium max-w-3xl">
          Todos os jogos da casa convergem pra mesma base — a do Sem Perdão:
          regras puras em TypeScript sem UI, host autoritativo que aplica as
          ações de todos e envia pra cada jogador só o que ele pode ver,
          multiplayer via Supabase Realtime (sem banco, sem cadastro),
          reconexão com assento preservado e migração de host. Jogo novo é
          regra nova em cima do mesmo esqueleto.
        </p>
      </section>

      {/* Próximo jogo */}
      <section className="w-full max-w-5xl mt-5 rounded-2xl border border-dashed border-line p-6 sm:p-8 text-center">
        <p className="font-display text-sm tracking-wide text-gray">
          PRÓXIMO JOGO AQUI
        </p>
        <p className="text-gray/70 text-[13px] font-medium mt-2">
          Nasce direto do motor base: uma entrada em{" "}
          <code className="text-[12px]">src/lib/games.ts</code> e a carta entra
          na mesa.
        </p>
      </section>

      <footer className="mt-12 text-gray/50 text-[11px] font-bold tracking-[0.2em] uppercase">
        a mesa · {new Date().getFullYear()}
      </footer>
    </div>
  );
}
