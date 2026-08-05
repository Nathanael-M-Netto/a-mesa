import type { StageQuality } from "@/lib/three/TabletopStage";

/**
 * O salão abria sempre em "cinema": escala de pixel 1, DPR até 2 e sombras
 * ligadas. Numa tela retina isso é renderizar em 2× com shadow map — e a
 * máquina que não aguenta travava sem nunca cair de nível, porque não existia
 * degradação nenhuma.
 *
 * Aqui são duas coisas separadas:
 *
 * 1. `guessQuality()` — o palpite inicial, antes de qualquer quadro existir.
 *    Só heurística de aparelho, sem prometer nada.
 * 2. `QualityGovernor` — o que decide de verdade: olha o tempo de quadro real
 *    e desce um degrau quando a mesa não sustenta. Nunca sobe sozinho; subir é
 *    escolha do dono, no botão.
 */

export const QUALITY_ORDER: StageQuality[] = ["cinematic", "balanced", "performance"];

/** Palpite pelo aparelho. Conservador de propósito: dá pra subir no botão. */
export function guessQuality(): StageQuality {
  if (typeof window === "undefined") return "balanced";

  const dpr = window.devicePixelRatio || 1;
  const cores = navigator.hardwareConcurrency ?? 4;
  const coarsePointer = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  // `deviceMemory` não existe em todo navegador; quando falta, não conta.
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;

  // Celular renderizando em 2× é o caso clássico de travar.
  if (coarsePointer && dpr > 1.5) return "performance";
  if (cores <= 4 || (memory !== undefined && memory <= 4)) return "performance";
  if (coarsePointer || dpr > 2 || cores <= 8) return "balanced";
  return "cinematic";
}

export interface QualityGovernorOptions {
  /** Nível de partida. */
  quality: StageQuality;
  /** Chamado quando o regulador decide descer um degrau. */
  onDowngrade: (next: StageQuality) => void;
  /** Acima disso o quadro conta como ruim. 22ms ≈ abaixo de 45fps. */
  badFrameMs?: number;
  /** Quantos quadros ruins seguidos até desistir do nível. */
  patience?: number;
  /** Ignora os primeiros quadros: compilar shader e subir textura sempre trava. */
  warmupFrames?: number;
}

export class QualityGovernor {
  private quality: StageQuality;
  private readonly onDowngrade: (next: StageQuality) => void;
  private readonly badFrameMs: number;
  private readonly patience: number;
  private readonly warmupFrames: number;
  private seen = 0;
  private badStreak = 0;

  constructor({
    quality,
    onDowngrade,
    badFrameMs = 22,
    patience = 45,
    warmupFrames = 90,
  }: QualityGovernorOptions) {
    this.quality = quality;
    this.onDowngrade = onDowngrade;
    this.badFrameMs = badFrameMs;
    this.patience = patience;
    this.warmupFrames = warmupFrames;
  }

  /** Alinha o regulador quando o dono mexe no botão. */
  setQuality(quality: StageQuality): void {
    this.quality = quality;
    this.badStreak = 0;
    this.seen = 0;
  }

  /** Um quadro. Devolve o novo nível quando desceu, senão `null`. */
  record(frameMs: number): StageQuality | null {
    this.seen += 1;
    if (this.seen <= this.warmupFrames) return null;

    // Aba em segundo plano devolve quadros enormes; isso não é a placa sofrendo.
    if (!Number.isFinite(frameMs) || frameMs > 400) return null;

    if (frameMs <= this.badFrameMs) {
      this.badStreak = 0;
      return null;
    }

    this.badStreak += 1;
    if (this.badStreak < this.patience) return null;

    const index = QUALITY_ORDER.indexOf(this.quality);
    if (index < 0 || index >= QUALITY_ORDER.length - 1) {
      // Já está no mais leve — não adianta continuar contando.
      this.badStreak = 0;
      return null;
    }

    const next = QUALITY_ORDER[index + 1];
    this.quality = next;
    this.badStreak = 0;
    this.seen = 0;
    this.onDowngrade(next);
    return next;
  }
}
