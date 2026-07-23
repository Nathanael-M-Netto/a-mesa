"use client";

// Jazz da casa — "A Good Bass for Gambling", de Komiku, domínio público (CC0
// via FreePD). Mesma faixa e mesma abordagem do FDP: o arquivo vive em
// /public/audio, então não há nada externo pra carregar ou licenciar.
//
// <audio> singleton pra faixa sobreviver a re-render e continuar tocando ao
// trocar de mesa. Nasce desligada: o navegador bloqueia autoplay de qualquer
// jeito, e o primeiro toque no botão é o gesto que libera o som.

const KEY = "casino-music";
const TRACK = "/cassino/audio/lounge.mp3";
const VOLUME = 0.2;

let audio: HTMLAudioElement | null = null;

function ensure(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(TRACK);
    audio.loop = true;
    audio.volume = VOLUME;
    audio.preload = "none";
  }
  return audio;
}

export function isMusicOn(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(KEY) === "1";
}

const listeners = new Set<() => void>();

/** Assinatura pro useSyncExternalStore: todos os botões acompanham a chave. */
export function subscribeMusic(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setMusicOn(on: boolean) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, on ? "1" : "0");
  if (on) ensure().play().catch(() => {});
  else audio?.pause();
  listeners.forEach((listener) => listener());
}

/** Chamado quando uma mesa monta: retoma a faixa se o jogador deixou ligada. */
export function resumeMusicIfEnabled() {
  if (isMusicOn()) ensure().play().catch(() => {});
}
