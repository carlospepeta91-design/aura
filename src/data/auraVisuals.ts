// ============================================================
// Aura Visuals — config visual da camada PixiJS por forma.
// Mantido separado de `forms.ts` para não poluir gameplay.
// ============================================================
import type { FormId } from '@/types/game';

export interface AuraVisualConfig {
  /** Cor principal da aura (hex 0x). */
  primary: number;
  /** Cor secundária / partículas (hex 0x). */
  secondary: number;
  /** Cor de borda/glow externo (hex 0x). */
  glow: number;
  /** Quantidade base de partículas ambientes. */
  baseParticles: number;
  /** Velocidade base do fluxo de partículas (subindo). */
  particleSpeed: number;
  /** Raio do glow central, em px. */
  coreRadius: number;
  /** Multiplicador de opacidade do core. */
  coreAlpha: number;
  /** Anéis orbitais ao redor (0..3). */
  orbitalRings: number;
  /** Frequência de raios curtos por segundo (probabilidade por frame). */
  lightningChance: number;
  /** Pulso (escala max). */
  pulseScale: number;
  /** Período de pulso, em ms. */
  pulsePeriodMs: number;
}

const DEFAULTS: AuraVisualConfig = {
  primary: 0x10b981,
  secondary: 0x6ee7b7,
  glow: 0x10b981,
  baseParticles: 14,
  particleSpeed: 0.6,
  coreRadius: 90,
  coreAlpha: 0.55,
  orbitalRings: 0,
  lightningChance: 0,
  pulseScale: 1.06,
  pulsePeriodMs: 1700,
};

export const AURA_VISUALS: Record<FormId, AuraVisualConfig> = {
  mortal: {
    ...DEFAULTS,
    primary: 0x10b981,
    secondary: 0x6ee7b7,
    glow: 0x34d399,
    baseParticles: 12,
    particleSpeed: 0.55,
    coreRadius: 88,
    coreAlpha: 0.5,
    orbitalRings: 0,
    lightningChance: 0,
    pulseScale: 1.05,
    pulsePeriodMs: 1800,
  },
  desperto: {
    ...DEFAULTS,
    primary: 0xf59e0b,
    secondary: 0xfde047,
    glow: 0xfbbf24,
    baseParticles: 26,
    particleSpeed: 1.0,
    coreRadius: 100,
    coreAlpha: 0.7,
    orbitalRings: 1,
    lightningChance: 0,
    pulseScale: 1.1,
    pulsePeriodMs: 1300,
  },
  ascendente_azul: {
    ...DEFAULTS,
    primary: 0x06b6d4,
    secondary: 0x67e8f9,
    glow: 0x22d3ee,
    baseParticles: 36,
    particleSpeed: 1.4,
    coreRadius: 110,
    coreAlpha: 0.8,
    orbitalRings: 2,
    lightningChance: 0.018,
    pulseScale: 1.13,
    pulsePeriodMs: 1100,
  },
  aura_divina: {
    ...DEFAULTS,
    primary: 0x8b5cf6,
    secondary: 0xc4b5fd,
    glow: 0xa78bfa,
    baseParticles: 44,
    particleSpeed: 1.6,
    coreRadius: 118,
    coreAlpha: 0.85,
    orbitalRings: 3,
    lightningChance: 0.025,
    pulseScale: 1.15,
    pulsePeriodMs: 1000,
  },
  reflexo_prateado: {
    ...DEFAULTS,
    primary: 0xe2e8f0,
    secondary: 0xf8fafc,
    glow: 0xffffff,
    baseParticles: 50,
    particleSpeed: 1.8,
    coreRadius: 122,
    coreAlpha: 0.9,
    orbitalRings: 3,
    lightningChance: 0.04,
    pulseScale: 1.18,
    pulsePeriodMs: 900,
  },
};

// ----------------------------------------------------------------
// FX Quality preference (salva em localStorage, não no save v4).
// Fase 2.2: introduz "auto" + "balanced" e mantém compat com v1.
// ----------------------------------------------------------------
export type FxQuality = 'auto' | 'high' | 'balanced' | 'reduced' | 'off';
/** Qualidade efetivamente aplicada na renderização (sem 'auto'). */
export type FxEffectiveQuality = 'high' | 'balanced' | 'reduced' | 'off';

export const FX_QUALITY_STORAGE_KEY = 'aura.fxQuality.v1';

export function loadFxQuality(): FxQuality {
  if (typeof window === 'undefined') return 'auto';
  try {
    const v = window.localStorage.getItem(FX_QUALITY_STORAGE_KEY);
    if (
      v === 'auto' ||
      v === 'high' ||
      v === 'balanced' ||
      v === 'reduced' ||
      v === 'off'
    ) {
      return v;
    }
  } catch {
    /* ignore */
  }
  // Default mais seguro pra novos jogadores: deixa o sistema decidir.
  return 'auto';
}

export function saveFxQuality(q: FxQuality): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(FX_QUALITY_STORAGE_KEY, q);
  } catch {
    /* ignore */
  }
}

export function isMobileEnv(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.matchMedia('(max-width: 640px)').matches;
  } catch {
    return false;
  }
}

/** Heurística simples para escolher o ponto inicial do modo 'auto'. */
export function pickInitialEffectiveForDevice(): FxEffectiveQuality {
  if (typeof window === 'undefined') return 'high';
  const mobile = isMobileEnv();
  const cores = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  const dpr = window.devicePixelRatio || 1;
  if (mobile) {
    // Mobile com DPR alto (>=3) começa em reduced para evitar canvas pesado.
    if (dpr >= 3 || cores <= 4) return 'reduced';
    return 'balanced';
  }
  if (cores <= 4) return 'balanced';
  if (dpr >= 2 && cores <= 6) return 'balanced';
  return 'high';
}

/** Resolve o modo configurado para uma qualidade efetiva (sem 'auto'). */
export function resolveEffective(
  q: FxQuality,
  reducedMotion: boolean,
  autoEffective: FxEffectiveQuality,
): FxEffectiveQuality {
  if (q === 'off') return 'off';
  if (q === 'auto') {
    if (reducedMotion) return 'reduced';
    return autoEffective;
  }
  if (reducedMotion && q === 'high') return 'balanced';
  return q;
}

/** Caps por qualidade efetiva. */
export interface FxCaps {
  maxParticles: number;
  enableOrbitals: boolean;
  enableLightning: boolean;
  enableShockwaves: boolean;
  /** Pode aplicar BlurFilter no core/bg? */
  enableBlurFilter: boolean;
  /** Cap multiplicativo aplicado a devicePixelRatio. */
  resolutionCap: number;
  /** Multiplicador para frequência de raios ambientes. */
  ambientLightningMult: number;
  /** Multiplicador para a taxa de spawn de partículas ambientes. */
  ambientParticleMult: number;
  /** Limite global de floating texts no DOM. */
  maxFloatingTexts: number;
}

export function capsForQuality(q: FxEffectiveQuality, isMobile: boolean): FxCaps {
  if (q === 'off') {
    return {
      maxParticles: 0,
      enableOrbitals: false,
      enableLightning: false,
      enableShockwaves: false,
      enableBlurFilter: false,
      resolutionCap: 1,
      ambientLightningMult: 0,
      ambientParticleMult: 0,
      maxFloatingTexts: isMobile ? 10 : 16,
    };
  }
  if (q === 'reduced') {
    return {
      maxParticles: isMobile ? 18 : 36,
      enableOrbitals: false,
      enableLightning: false,
      enableShockwaves: true,
      enableBlurFilter: false,
      resolutionCap: 1,
      ambientLightningMult: 0,
      ambientParticleMult: 0.45,
      maxFloatingTexts: isMobile ? 10 : 14,
    };
  }
  if (q === 'balanced') {
    return {
      maxParticles: isMobile ? 48 : 95,
      enableOrbitals: true,
      enableLightning: true,
      enableShockwaves: true,
      enableBlurFilter: !isMobile,
      // balanced: cap 1.5 desktop, 1 mobile.
      resolutionCap: isMobile ? 1 : 1.5,
      ambientLightningMult: 0.55,
      ambientParticleMult: 0.75,
      maxFloatingTexts: isMobile ? 14 : 20,
    };
  }
  // high
  return {
    maxParticles: isMobile ? 70 : 150,
    enableOrbitals: true,
    enableLightning: true,
    enableShockwaves: true,
    enableBlurFilter: true,
    // high: cap 2 desktop, 1.5 mobile (mas DPR=3+ raramente chega aqui em auto).
    resolutionCap: isMobile ? 1.5 : 2,
    ambientLightningMult: 1,
    ambientParticleMult: 1,
    maxFloatingTexts: isMobile ? 16 : 24,
  };
}
