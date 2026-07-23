export type CasinoSound = "chip" | "deal" | "turn" | "win" | "lose" | "blackjack";

const MUTE_KEY = "cassino-muted";
const MUTE_EVENT = "cassino-mute-change";
let context: AudioContext | null = null;

const CUES: Record<CasinoSound, Array<[number, number, number, OscillatorType?]>> = {
  chip: [[420, 0, 0.04, "square"], [610, 0.035, 0.04, "square"]],
  deal: [[260, 0, 0.05, "triangle"]],
  turn: [[520, 0, 0.08], [720, 0.075, 0.11]],
  win: [[523, 0, 0.11], [659, 0.1, 0.11], [880, 0.2, 0.2]],
  lose: [[330, 0, 0.14], [220, 0.12, 0.23]],
  blackjack: [[523, 0, 0.1], [659, 0.08, 0.1], [784, 0.16, 0.1], [1047, 0.25, 0.25]],
};

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass = window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  context ??= new AudioContextClass();
  if (context.state === "suspended") void context.resume();
  return context;
}

export function isMuted(): boolean {
  return typeof window !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";
}

export function setMuted(muted: boolean): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    window.dispatchEvent(new Event(MUTE_EVENT));
  }
}

export function subscribeMuted(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key === MUTE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(MUTE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(MUTE_EVENT, onChange);
  };
}

export function playCasinoSound(name: CasinoSound): void {
  if (isMuted()) return;
  const audio = getContext();
  if (!audio) return;
  const now = audio.currentTime;
  CUES[name].forEach(([frequency, offset, duration, type = "sine"]) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.085, now + offset + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now + offset);
    oscillator.stop(now + offset + duration + 0.02);
  });
}
