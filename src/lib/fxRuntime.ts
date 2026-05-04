// ============================================================
// fxRuntime — singleton leve para compartilhar estado de FX
// entre PixiAuraStage, FpsMeter e CSS (data-aura-fx).
// Não vai pro Zustand pra não causar rerender de gameplay
// e ser atualizado no máximo 2x por segundo.
// ============================================================

import type { FxEffectiveQuality } from '@/data/auraVisuals';

export interface FxRuntimeStats {
  /** FPS médio reportado pelo ticker do Pixi. */
  fps: number;
  /** Qualidade efetivamente aplicada (após auto resolver). */
  effective: FxEffectiveQuality;
  /** Qualidade visada pelo modo auto (sem hysteresis aplicada). */
  autoTarget: FxEffectiveQuality;
  particles: number;
  shockwaves: number;
  lightnings: number;
  /** devicePixelRatio bruto do dispositivo. */
  dpr: number;
  /** resolution efetivamente passada para o renderer. */
  resolution: number;
  tickerActive: boolean;
}

const initial: FxRuntimeStats = {
  fps: 60,
  effective: 'high',
  autoTarget: 'high',
  particles: 0,
  shockwaves: 0,
  lightnings: 0,
  dpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  resolution: 1,
  tickerActive: false,
};

let current: FxRuntimeStats = initial;
const listeners = new Set<(s: FxRuntimeStats) => void>();

export function getFxRuntime(): FxRuntimeStats {
  return current;
}

export function setFxRuntime(patch: Partial<FxRuntimeStats>): void {
  let dirty = false;
  const next = { ...current };
  for (const k in patch) {
    const key = k as keyof FxRuntimeStats;
    const v = patch[key];
    if (v !== undefined && next[key] !== v) {
      // @ts-expect-error narrow
      next[key] = v;
      dirty = true;
    }
  }
  if (!dirty) return;
  current = next;
  // Atualiza um data-attribute no <html> pra CSS reagir.
  if (typeof document !== 'undefined') {
    try {
      document.documentElement.dataset.auraFx = current.effective;
    } catch {
      /* ignore */
    }
  }
  listeners.forEach((l) => l(current));
}

export function subscribeFxRuntime(l: (s: FxRuntimeStats) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
