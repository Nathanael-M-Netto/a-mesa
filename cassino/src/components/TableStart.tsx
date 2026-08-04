"use client";

import { useState, useSyncExternalStore } from "react";
import { isSupabaseConfigured } from "@/lib/supabase";
import { generateTableCode, normalizeTableCode } from "@/lib/table-room/logic";

export interface TableStartChoice {
  mode: "solo" | "online";
  code?: string;
  isHost?: boolean;
  name: string;
}

const NAME_KEY = "casino-player-name";
const noopSubscribe = () => () => {};
const inviteSnapshot = () =>
  normalizeTableCode(new URLSearchParams(window.location.search).get("room") ?? "");
const serverInviteSnapshot = () => "";
// O nome salvo segue o mesmo padrão do convite: ler localStorage direto no
// `useState` deixava o campo preenchido na tela mas o estado vazio depois de
// um reload (o servidor renderiza sem localStorage), e aí "JOGAR ONLINE"
// ficava morto sem motivo aparente.
const storedNameSnapshot = () => localStorage.getItem(NAME_KEY) ?? "";
const serverNameSnapshot = () => "";

/**
 * Antes de distribuir, a mesa pergunta: joga sozinho contra a casa ou abre
 * uma sala pra firma? Mesmo fluxo curto do FDP e do Sem Perdão — nome,
 * código, e pronto.
 */
export function TableStart({
  game,
  onChoose,
  onDismiss,
}: {
  game: "blackjack" | "poker";
  onChoose: (choice: TableStartChoice) => void;
  /** Recolhe a ficha para inspecionar a mesa antes de escolher o modo. */
  onDismiss: () => void;
}) {
  const invitedCode = useSyncExternalStore(noopSubscribe, inviteSnapshot, serverInviteSnapshot);
  const storedName = useSyncExternalStore(noopSubscribe, storedNameSnapshot, serverNameSnapshot);
  // `null` = ainda não digitou nada nesta visita; vale o nome salvo.
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? storedName;
  const setName = setTypedName;
  const [joinCode, setJoinCode] = useState("");
  const [step, setStep] = useState<"auto" | "mode" | "online">("auto");
  const visibleStep = step === "auto" ? (invitedCode ? "online" : "mode") : step;
  const roomCode = joinCode || (step === "auto" ? invitedCode : "");

  const label = game === "blackjack" ? "BLACKJACK" : "POKER";
  const cleanName = name.trim().slice(0, 14);

  const remember = () => {
    if (cleanName) localStorage.setItem(NAME_KEY, cleanName);
  };

  const solo = () => {
    remember();
    onChoose({ mode: "solo", name: cleanName || "VOCÊ" });
  };

  const host = () => {
    if (!cleanName) return;
    remember();
    onChoose({ mode: "online", code: generateTableCode(), isHost: true, name: cleanName });
  };

  const join = () => {
    const code = normalizeTableCode(roomCode);
    if (!cleanName || code.length < 4) return;
    remember();
    onChoose({ mode: "online", code, isHost: false, name: cleanName });
  };

  return (
    <div className="table-start-scrim">
      <section className="table-start" role="dialog" aria-modal="true" aria-labelledby="start-title">
        <button
          type="button"
          className="table-start-close"
          onClick={onDismiss}
          aria-label="Recolher ficha e ver a mesa"
          title="Ver a mesa antes de começar"
        >
          ×
        </button>
        <p className="table-start-kicker">MESA {label}</p>
        <h2 id="start-title">
          {visibleStep === "mode" ? "COMO VAI JOGAR?" : "JUNTE A FIRMA."}
        </h2>

        {invitedCode && visibleStep === "online" && (
          <p className="table-start-invite">CONVITE PARA A SALA {invitedCode}</p>
        )}

        <label className="table-start-name">
          <span>seu nome na mesa</span>
          <input
            value={name}
            maxLength={14}
            autoFocus
            placeholder="NATH"
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        {visibleStep === "mode" ? (
          <div className="table-start-modes">
            <button type="button" className="table-start-primary" onClick={solo}>
              <span>sozinho</span>
              <strong>CONTRA A CASA</strong>
              <small>bots preenchem a mesa na hora</small>
            </button>

            <button
              type="button"
              className="table-start-secondary"
              disabled={!isSupabaseConfigured || !cleanName}
              onClick={() => setStep("online")}
            >
              <span>com a firma</span>
              <strong>JOGAR ONLINE</strong>
              <small>
                {isSupabaseConfigured
                  ? "crie uma sala ou entre com um código"
                  : "precisa das chaves do Supabase (.env.example)"}
              </small>
            </button>
          </div>
        ) : (
          <div className="table-start-online">
            <button type="button" className="table-start-primary" onClick={host}>
              <span>abrir uma nova</span>
              <strong>CRIAR SALA</strong>
              <small>gera um código pra chamar os amigos</small>
            </button>

            <div className="table-start-join">
              <label>
                <span>já tem código?</span>
                <input
                  value={roomCode}
                  maxLength={6}
                  placeholder="ABCD"
                  onChange={(event) => setJoinCode(event.target.value.toUpperCase())}
                  onKeyDown={(event) => event.key === "Enter" && join()}
                />
              </label>
              <button
                type="button"
                disabled={normalizeTableCode(roomCode).length < 4 || !cleanName}
                onClick={join}
              >
                ENTRAR
              </button>
            </div>

            <button type="button" className="table-start-back" onClick={() => setStep("mode")}>
              ← voltar
            </button>
          </div>
        )}

        <footer>
          <button type="button" onClick={onDismiss}>VER A MESA ANTES DE COMEÇAR</button>
          <span>FICHAS SÃO DA SESSÃO · NADA DE DINHEIRO REAL</span>
        </footer>
      </section>
    </div>
  );
}
