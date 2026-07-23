import { PlayingCard } from "@/components/PlayingCard";
import type { PlayingCard as CardData } from "@/lib/cards";

interface Row {
  label: string;
  detail?: string;
  cards: Array<CardData | null>;
  /** Esconde a segunda carta (buraco do crupiê) sem tirá-la do baralho. */
  hideFrom?: number;
  highlight?: boolean;
}

/**
 * Mesa em 2D — a mesma partida, lida de forma direta. Segue a decisão de
 * design do Sem Perdão ("cartas legíveis são UI 2D; o 3D é o palco"), só que
 * aqui o 2D pode substituir o palco inteiro quando o jogador preferir.
 */
export function CasinoTable2D({
  rows,
  pot,
  status,
}: {
  rows: Row[];
  pot?: { label: string; value: string | number };
  status?: string;
}) {
  return (
    <section className="table-2d" aria-label="Mesa em visão 2D">
      <div className="table-2d-felt">
        {pot && (
          <div className="table-2d-pot">
            <span>{pot.label}</span>
            <strong>{pot.value}</strong>
          </div>
        )}

        {rows.map((row) => (
          <div
            key={row.label}
            className="table-2d-row"
            data-highlight={row.highlight || undefined}
          >
            <header>
              <span>{row.label}</span>
              {row.detail && <small>{row.detail}</small>}
            </header>
            <div className="table-2d-hand">
              {row.cards.length === 0 && <p className="table-2d-empty">sem cartas</p>}
              {row.cards.map((card, index) =>
                card === null || (row.hideFrom !== undefined && index >= row.hideFrom) ? (
                  <article key={card ? `${card.rank}${card.suit}${index}` : `hidden-${index}`} className="playing-card playing-card-back">
                    <span>?</span>
                  </article>
                ) : (
                  <PlayingCard key={`${card.rank}${card.suit}${index}`} card={card} index={index} />
                ),
              )}
            </div>
          </div>
        ))}

        {status && <p className="table-2d-status">{status}</p>}
      </div>
    </section>
  );
}
