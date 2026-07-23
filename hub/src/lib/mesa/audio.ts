const AUDIO_KEY = "a-mesa-audio";

let context: AudioContext | null = null;
let ambience: {
  master: GainNode;
  oscillators: OscillatorNode[];
  noise: AudioBufferSourceNode;
} | null = null;

function getContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioContextClass) return null;
  context ??= new AudioContextClass();
  if (context.state === "suspended") void context.resume();
  return context;
}

export function audioPreference(): boolean {
  return typeof window !== "undefined" && localStorage.getItem(AUDIO_KEY) === "1";
}

export function playSelectionCue(accent = "warm"): void {
  if (!audioPreference()) return;
  const audio = getContext();
  if (!audio) return;
  const now = audio.currentTime;
  const frequencies = accent === "red" ? [174, 261] : [220, 330];
  frequencies.forEach((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = index === 0 ? "triangle" : "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now + index * 0.045);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.02 + index * 0.045);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28 + index * 0.045);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now + index * 0.045);
    oscillator.stop(now + 0.32 + index * 0.045);
  });
}

function startAmbience(): void {
  if (ambience) return;
  const audio = getContext();
  if (!audio) return;
  const master = audio.createGain();
  master.gain.setValueAtTime(0.0001, audio.currentTime);
  master.gain.exponentialRampToValueAtTime(0.028, audio.currentTime + 0.7);
  master.connect(audio.destination);

  const oscillators = [55, 82.5].map((frequency, index) => {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = index === 0 ? "sine" : "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.value = index === 0 ? 0.38 : 0.08;
    oscillator.connect(gain).connect(master);
    oscillator.start();
    return oscillator;
  });

  const noiseBuffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  for (let index = 0; index < channel.length; index += 1) {
    channel[index] = (Math.random() * 2 - 1) * 0.12;
  }
  const noise = audio.createBufferSource();
  const noiseFilter = audio.createBiquadFilter();
  const noiseGain = audio.createGain();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 620;
  noiseGain.gain.value = 0.07;
  noise.connect(noiseFilter).connect(noiseGain).connect(master);
  noise.start();
  ambience = { master, oscillators, noise };
}

function stopAmbience(): void {
  if (!ambience || !context) return;
  const current = ambience;
  ambience = null;
  const now = context.currentTime;
  current.master.gain.cancelScheduledValues(now);
  current.master.gain.setValueAtTime(Math.max(0.0001, current.master.gain.value), now);
  current.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
  window.setTimeout(() => {
    current.oscillators.forEach((oscillator) => oscillator.stop());
    current.noise.stop();
    current.master.disconnect();
  }, 260);
}

export function setMesaAudio(enabled: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(AUDIO_KEY, enabled ? "1" : "0");
  if (enabled) {
    startAmbience();
    playSelectionCue();
  } else {
    stopAmbience();
  }
}

export function restoreMesaAudio(): boolean {
  const enabled = audioPreference();
  if (enabled) startAmbience();
  return enabled;
}

export function disposeMesaAudio(): void {
  stopAmbience();
}
