"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CasinoStage3D } from "@/components/CasinoStage3D";
import {
  CasinoChatButton,
  CasinoSocialHUD,
  useCasinoSocialRoom,
} from "@/components/CasinoSocialHUD";
import { HubReturnLink } from "@/components/HubReturnLink";
import { MusicButton } from "@/components/MusicButton";
import { SoundButton } from "@/components/SoundButton";
import { ThemeButton } from "@/components/ThemeButton";
import { ViewModeButton } from "@/components/ViewModeButton";
import {
  CASINO_APPEARANCE_GROUPS,
  DEFAULT_CASINO_APPEARANCE,
  randomCasinoAppearance,
  readCasinoProfile,
  writeCasinoProfile,
  type CasinoProfile,
} from "@/lib/appearance";
import { playCasinoSound } from "@/lib/audio";
import type { CasinoAppearance } from "@/lib/three/casinoGuest";
import { useCasinoTheme } from "@/lib/theme";
import { useCasinoViewMode } from "@/lib/viewMode";

const DEFAULT_PROFILE: CasinoProfile = {
  name: "NATH",
  appearance: DEFAULT_CASINO_APPEARANCE,
};

export default function CasinoLobby() {
  const [focus, setFocus] = useState<"blackjack" | "poker">("blackjack");
  const [profile, setProfile] = useState<CasinoProfile>(DEFAULT_PROFILE);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [theme, toggleTheme] = useCasinoTheme();
  const [viewMode, toggleViewMode] = useCasinoViewMode();
  const social = useCasinoSocialRoom("lobby");
  const view = useMemo(() => ({
    mode: "lobby" as const,
    focus: wardrobeOpen ? "avatar" as const : focus,
  }), [focus, wardrobeOpen]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setProfile(readCasinoProfile()));
    return () => cancelAnimationFrame(frame);
  }, []);

  const saveProfile = (next: CasinoProfile) => {
    setProfile(next);
    writeCasinoProfile(next);
  };

  const changeAppearance = (key: keyof CasinoAppearance, value: string) => {
    saveProfile({
      ...profile,
      appearance: { ...profile.appearance, [key]: value } as CasinoAppearance,
    });
    playCasinoSound("chip");
  };

  const randomize = () => {
    saveProfile({ ...profile, appearance: randomCasinoAppearance() });
    playCasinoSound("win");
  };

  return (
    <main className={`${wardrobeOpen ? "casino-engine casino-engine-lobby is-wardrobe-open" : "casino-engine casino-engine-lobby"} theme-${theme} view-${viewMode}`}>
      {viewMode === "3d" ? (
        <CasinoStage3D
          className="casino-stage"
          view={view}
          appearance={profile.appearance}
          playerName={profile.name}
          sceneEvent={social.sceneEvent}
          onReady={() => setReady(true)}
        />
      ) : (
        <section className="casino-lobby-2d" aria-label="Salão do Cassino em visão 2D">
          <div className="casino-lobby-2d-sign">
            <span>SALÃO PRIVADO · 21</span>
            <strong>CASSINO</strong>
          </div>
          <div className="casino-lobby-2d-tables" aria-hidden="true">
            <i data-game="blackjack"><b>21</b></i>
            <i data-game="poker"><b>♠</b></i>
          </div>
          <div className="casino-lobby-2d-seat">
            <span>CADEIRA RESERVADA</span>
            <strong>{profile.name || "VOCÊ"}</strong>
          </div>
        </section>
      )}
      <div className="engine-vignette" aria-hidden="true" />
      <div className="engine-grain" aria-hidden="true" />

      <header className="engine-header">
        <div className="engine-brand-nav">
          <HubReturnLink />
          <div className="engine-brand">
            <span>UMA CASA D&apos;A MESA · MOTOR SP/3D</span>
            <strong>CASSINO<span>.</span></strong>
          </div>
        </div>
        <div className="engine-header-actions">
          <span className={ready ? "engine-status is-ready" : "engine-status"}>
            <i /> {ready ? "SALÃO CONECTADO" : "ABRINDO SALÃO"}
          </span>
          <ViewModeButton mode={viewMode} onToggle={toggleViewMode} />
          <MusicButton />
          <SoundButton />
          <ThemeButton theme={theme} onToggle={toggleTheme} />
        </div>
      </header>

      <section className="lobby-prologue">
        <span>SALÃO 21 · TURNO DA MADRUGADA</span>
        <h1>SUA CADEIRA.<br /><em>SUAS REGRAS.</em></h1>
        <p>
          O personagem entra com você. A mesa, a câmera e as reações continuam;
          Blackjack e Poker só mudam o ritual das cartas.
        </p>
      </section>

      <aside className="appearance-dock" aria-label="Personagem do jogador">
        <span>SEU PERSONAGEM · PERSISTE ENTRE AS MESAS</span>
        <div className="appearance-profile-line">
          <input
            value={profile.name}
            onChange={(event) => saveProfile({ ...profile, name: event.target.value.slice(0, 14) })}
            maxLength={14}
            aria-label="Nome do jogador"
          />
          <button type="button" onClick={() => setWardrobeOpen((open) => !open)}>
            {wardrobeOpen ? "FECHAR" : "VESTIÁRIO"}
          </button>
          <button type="button" onClick={randomize}>SORTEAR</button>
        </div>
      </aside>

      {wardrobeOpen && (
        <section className="wardrobe-panel" aria-label="Vestiário do Cassino">
          <header>
            <div>
              <span>PROVADOR · SALÃO 21</span>
              <h2>TRAJE DA NOITE</h2>
            </div>
            <button type="button" onClick={() => setWardrobeOpen(false)} aria-label="Fechar vestiário">×</button>
          </header>
          <div className="wardrobe-groups">
            {CASINO_APPEARANCE_GROUPS.map((group) => (
              <fieldset key={group.key}>
                <legend>{group.label}</legend>
                <div>
                  {group.options.map((option) => {
                    const selected = profile.appearance[group.key] === option.value;
                    return (
                      <button
                        type="button"
                        key={option.value}
                        className={selected ? "is-selected" : ""}
                        aria-pressed={selected}
                        onClick={() => changeAppearance(group.key, option.value)}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
          </div>
          <footer>mesma geometria de presença · identidade de cassino</footer>
        </section>
      )}

      <nav className="mode-dock" aria-label="Escolha o jogo">
        <Link
          href="/blackjack"
          className={focus === "blackjack" ? "mode-ticket is-focused" : "mode-ticket"}
          onPointerEnter={() => setFocus("blackjack")}
          onFocus={() => setFocus("blackjack")}
          onClick={() => playCasinoSound("turn")}
        >
          <span><i /> MESA ABERTA · SOCIAL LOCAL</span>
          <strong>BLACKJACK</strong>
          <small>21 · CONTRA A CRUPIÊ</small>
          <b>PUXAR CADEIRA →</b>
        </Link>
        <Link
          href="/poker"
          className={focus === "poker" ? "mode-ticket mode-ticket-poker is-focused" : "mode-ticket mode-ticket-poker"}
          onPointerEnter={() => setFocus("poker")}
          onFocus={() => setFocus("poker")}
          onClick={() => playCasinoSound("turn")}
        >
          <span><i /> MESA ABERTA · SOCIAL LOCAL</span>
          <strong>POKER</strong>
          <small>TEXAS HOLD&apos;EM · HEADS-UP</small>
          <b>PUXAR CADEIRA →</b>
        </Link>
      </nav>

      <footer className="engine-footer">
        <span>ARRASTE PARA OLHAR O SALÃO</span>
        <span>AVATAR · EXPRESSÕES · GESTOS · OBJETOS 3D</span>
        <span>FICHAS SEM VALOR REAL</span>
      </footer>
      <CasinoChatButton social={social} />
      <CasinoSocialHUD social={social} />
    </main>
  );
}
