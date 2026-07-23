import type { OnlineGameView } from "@/lib/table-room/online-game";

export function OnlineSeatBar({ view }: { view: OnlineGameView }) {
  return (
    <aside className="online-seat-bar" aria-label="Jogadores da mesa online">
      <header>
        <span>MESA CIFRADA</span>
        <strong>{view.players.filter((player) => !player.isBot).length} ONLINE</strong>
      </header>
      <div>
        {view.players.map((player) => {
          const active = view.actingPlayerId === player.id;
          const detail = "status" in player
            ? player.status
            : player.folded ? "fold" : player.allIn ? "all-in" : `${player.bet} na mesa`;
          return (
            <article key={player.id} data-active={active || undefined} data-self={player.id === view.selfId || undefined}>
              <i aria-hidden="true" />
              <span>{player.name}{player.isBot ? " · BOT" : ""}</span>
              <strong>{player.chips}</strong>
              <small>{active ? "JOGANDO" : detail.toUpperCase()}</small>
            </article>
          );
        })}
      </div>
    </aside>
  );
}
