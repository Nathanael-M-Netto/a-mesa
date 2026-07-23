import { SUIT_SYMBOL, type PlayingCard as CardData } from "@/lib/cards";

export function PlayingCard({ card, index = 0 }: { card: CardData; index?: number }) {
  const red = card.suit === "hearts" || card.suit === "diamonds";
  return (
    <article
      className={`playing-card ${red ? "playing-card-red" : ""}`}
      style={{ "--card-index": index } as React.CSSProperties}
      aria-label={`${card.rank} de ${card.suit}`}
    >
      <div className="card-corner">
        <strong>{card.rank}</strong>
        <span>{SUIT_SYMBOL[card.suit]}</span>
      </div>
      <span className="card-suit">{SUIT_SYMBOL[card.suit]}</span>
      <div className="card-corner card-corner-bottom">
        <strong>{card.rank}</strong>
        <span>{SUIT_SYMBOL[card.suit]}</span>
      </div>
    </article>
  );
}

export function CardBack({ index = 0 }: { index?: number }) {
  return (
    <article
      className="playing-card card-back"
      style={{ "--card-index": index } as React.CSSProperties}
      aria-label="Carta fechada"
    >
      <div className="card-back-frame">
        <span>CS</span>
        <i>◆</i>
      </div>
    </article>
  );
}
