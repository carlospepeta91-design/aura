// ============================================================
// AURA BREAK — Phase 1.4: Ruptura da Aura
// Configurações estáticas do sistema de prestígio.
// ============================================================
import type { FormId } from '@/types/game';

export interface PrestigeRequirements {
  totalKiEarned: number;
  bossesDefeated: number;
  auraEssence: number;
  highestFormId: FormId;
}

/** Requisitos para liberar a Ruptura da Aura pela primeira vez. */
export const PRESTIGE_REQUIREMENTS: PrestigeRequirements = {
  totalKiEarned: 25_000,
  bossesDefeated: 3,
  auraEssence: 2,
  highestFormId: 'ascendente_azul',
};

/** Configuração da fórmula de fragmentos. Centralizada para balanceamento. */
export const PRESTIGE_FORMULA = {
  /** Fragmento mínimo garantido se requisitos cumpridos. */
  minFragments: 1,
  /** A cada N de Ki total, +1 fragmento. */
  kiPerFragment: 8_000,
  /** A cada X chefões derrotados, +1 fragmento. */
  bossesPerFragment: 2,
  /** Cada Essência converte em fragmentos. */
  fragmentsPerEssence: 1,
  /** Bônus por chegar no Ascendente Azul. */
  ascendenteAzulBonus: 2,
  /** Bônus extra por formas posteriores (futuro-proof). */
  formStageBonus: 3,
  /** Base do teto dinâmico por Ruptura. */
  baseMaxFragments: 50,
  /** A cada X tiers máximos alcançados na run, aumenta o teto. */
  tierMilestoneInterval: 25,
  /** Fragmentos adicionados ao teto por marco de tier. */
  fragmentsPerTierMilestone: 10,
  /** Fragmentos adicionados ao teto por Ruptura já realizada. */
  fragmentsPerPrestige: 10,
  /** Limite temporário de segurança para evitar snowball exagerado. */
  hardMaxPerPrestige: 300,
} as const;

/** Bônus permanente por fragmento. */
export const PRESTIGE_MULTIPLIER = {
  /** +5% Ki por fragmento. */
  kiPerFragment: 0.05,
  /** +3% Dano por fragmento. */
  damagePerFragment: 0.03,
} as const;

/** Limite do histórico mantido em memória/save. */
export const PRESTIGE_HISTORY_LIMIT = 5;

/** Duração total da cutscene (ms). Soma de stageDurations. */
export const PRESTIGE_CUTSCENE = {
  concentrate: 1600,
  flash: 600,
  rewind: 1800,
  banner: 1600,
} as const;

export const PRESTIGE_CUTSCENE_TOTAL_MS =
  PRESTIGE_CUTSCENE.concentrate +
  PRESTIGE_CUTSCENE.flash +
  PRESTIGE_CUTSCENE.rewind +
  PRESTIGE_CUTSCENE.banner;
