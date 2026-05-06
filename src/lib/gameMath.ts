import type { ActiveTechniqueBuff, EnemyStatusKind, FormId, Upgrade } from '@/types/game';
import { findPassive } from '@/data/passives';
import {
  PRESTIGE_FORMULA,
  PRESTIGE_MULTIPLIER,
  PRESTIGE_REQUIREMENTS,
} from '@/data/prestige';
import { AURA_FORGE_UPGRADES } from '@/data/auraForge';

// Cost of the next level of an upgrade
export function getUpgradeCost(upgrade: Upgrade): number {
  return Math.floor(upgrade.baseCost * Math.pow(upgrade.costMultiplier, upgrade.level));
}

export function isUpgradeMaxed(upgrade: Upgrade): boolean {
  return upgrade.maxLevel != null && upgrade.level >= upgrade.maxLevel;
}

// Total Ki per click considering base + upgrades + form multiplier
export function calcKiPerClick(baseKiPerClick: number, formMultiplier: number): number {
  return Math.max(1, Math.floor(baseKiPerClick * formMultiplier));
}
export function calcKiPerSecond(baseKiPerSecond: number, formMultiplier: number): number {
  return Math.floor(baseKiPerSecond * formMultiplier);
}
export function calcClickDamage(baseClickDamage: number, formMultiplier: number): number {
  return Math.max(1, Math.floor(baseClickDamage * formMultiplier));
}
export function calcAutoDamage(baseAutoDamage: number, formMultiplier: number): number {
  return Math.floor(baseAutoDamage * formMultiplier);
}

// Combo bonus: gentle curve, capped so it doesn't explode the economy.
// Returns multiplier (e.g. 1.45) — easier to compose than absolute number.
export function calcComboMultiplier(combo: number, comboBonusPerLevel: number): number {
  if (combo <= 1) return 1;
  // base curve: every 1 combo adds (3% + bonus%) up to combo 50, then flatlines.
  const cappedCombo = Math.min(combo, 50);
  return 1 + (0.03 + comboBonusPerLevel) * cappedCombo;
}

// Combo tier (visual + small ki bump bracket)
export type ComboTier = 0 | 1 | 2 | 3 | 4;
export function getComboTier(combo: number): ComboTier {
  if (combo >= 100) return 4;
  if (combo >= 50)  return 3;
  if (combo >= 25)  return 2;
  if (combo >= 10)  return 1;
  return 0;
}
export const COMBO_TIER_LABEL: Record<ComboTier, string> = {
  0: '',
  1: 'AQUECENDO',
  2: 'EM CHAMAS',
  3: 'FRENESI',
  4: 'TRANSCENDENTE',
};

// Sum up all upgrade effects of a given type (multiplied by level)
export function sumUpgradeEffect(
  upgrades: Upgrade[],
  type: Upgrade['effect']['type']
): number {
  return upgrades.reduce((acc, u) => {
    if (u.effect.type === type) return acc + u.effect.value * u.level;
    return acc;
  }, 0);
}

// Crit roll
export function rollCrit(chance: number): boolean {
  return Math.random() < Math.min(0.95, Math.max(0, chance));
}

// Combo bonus per level coming from "controle_de_fluxo" — the Upgrade itself
// declares critChance, but we want it to also gently boost combo bonus.
// We synthesize that here so logic stays in one place.
export function calcComboBonusFromUpgrades(upgrades: Upgrade[]): number {
  // 5% per level of controle_de_fluxo, capped at 60%.
  const flow = upgrades.find((u) => u.id === 'controle_de_fluxo');
  const lvl = flow?.level ?? 0;
  return Math.min(0.6, 0.05 * lvl);
}

// ---------------------------------------------------------------
// Passive modifiers (Phase 1.2)
// Combina todos os passivos ativos em um único conjunto de multiplicadores.
// Multiplicadores compõem multiplicativamente entre si (1+v1)*(1+v2),
// crítico é aditivo.
// ---------------------------------------------------------------
export interface PassiveModifiers {
  kiPerClickMult: number;
  kiPerSecondMult: number;
  clickDamageMult: number;
  autoDamageMult: number;
  critChanceAdd: number;
  critMultiplierAdd: number;
  comboWindowMult: number;   // somatório aditivo (0.75 = +75%)
  enemyHpReduce: number;     // somatório aditivo (0.12 = -12%)
}

export function calcPassiveModifiers(activePassiveIds: string[]): PassiveModifiers {
  const mods: PassiveModifiers = {
    kiPerClickMult: 1,
    kiPerSecondMult: 1,
    clickDamageMult: 1,
    autoDamageMult: 1,
    critChanceAdd: 0,
    critMultiplierAdd: 0,
    comboWindowMult: 0,
    enemyHpReduce: 0,
  };

  for (const id of activePassiveIds) {
    const p = findPassive(id);
    if (!p) continue;
    for (const e of p.effects) {
      switch (e.type) {
        case 'kiPerClickMult':    mods.kiPerClickMult   *= 1 + e.value; break;
        case 'kiPerSecondMult':   mods.kiPerSecondMult  *= 1 + e.value; break;
        case 'clickDamageMult':   mods.clickDamageMult  *= 1 + e.value; break;
        case 'autoDamageMult':    mods.autoDamageMult   *= 1 + e.value; break;
        case 'critChanceAdd':     mods.critChanceAdd    += e.value; break;
        case 'critMultiplierAdd': mods.critMultiplierAdd += e.value; break;
        case 'comboWindowMult':   mods.comboWindowMult  += e.value; break;
        case 'enemyHpReduce':     mods.enemyHpReduce    += e.value; break;
      }
    }
  }
  return mods;
}

// HP de inimigo normal após redução de passivo.
export function applyEnemyHpReduce(hp: number, mods: PassiveModifiers): number {
  return Math.max(1, Math.floor(hp * Math.max(0, 1 - mods.enemyHpReduce)));
}

// ---------------------------------------------------------------
// Technique modifiers (Phase 2.1)
// Buffs temporários são compostos aqui para evitar lógica duplicada.
// Valores `*Mult` são bônus aditivos exibidos como +100% (= 1),
// aplicados como multiplicadores finais (1 + soma).
// ---------------------------------------------------------------
export interface TechniqueStatModifiers {
  kiPerSecondMult: number;
  clickDamageMult: number;
  autoDamageMult: number;
  critChanceAdd: number;
  critMultiplierAdd: number;
  comboWindowMult: number;
  auraIntensityMult: number;
}

export function calcTechniqueModifiers(
  activeTechniqueBuffs: ActiveTechniqueBuff[],
  now = Date.now()
): TechniqueStatModifiers {
  const mods: TechniqueStatModifiers = {
    kiPerSecondMult: 1,
    clickDamageMult: 1,
    autoDamageMult: 1,
    critChanceAdd: 0,
    critMultiplierAdd: 0,
    comboWindowMult: 0,
    auraIntensityMult: 1,
  };

  for (const b of activeTechniqueBuffs) {
    if (b.expiresAt <= now) continue;
    const x = b.buffs;
    if (x.kiPerSecondMult) mods.kiPerSecondMult *= 1 + x.kiPerSecondMult;
    if (x.clickDamageMult) mods.clickDamageMult *= 1 + x.clickDamageMult;
    if (x.autoDamageMult) mods.autoDamageMult *= 1 + x.autoDamageMult;
    if (x.critChanceAdd) mods.critChanceAdd += x.critChanceAdd;
    if (x.critMultiplierAdd) mods.critMultiplierAdd += x.critMultiplierAdd;
    if (x.comboWindowMult) mods.comboWindowMult += x.comboWindowMult;
    if (x.auraIntensityMult) mods.auraIntensityMult *= 1 + x.auraIntensityMult;
  }

  return mods;
}

export function calcComboResetMs(
  baseMs: number,
  mods: PassiveModifiers,
  techniqueMods?: Pick<TechniqueStatModifiers, 'comboWindowMult'>
): number {
  const techniqueWindow = techniqueMods?.comboWindowMult ?? 0;
  return Math.max(500, Math.floor(baseMs * (1 + mods.comboWindowMult + techniqueWindow)));
}


// ---------------------------------------------------------------
// Prestige (Phase 1.4) — Ruptura da Aura
// ---------------------------------------------------------------
const FORM_ORDER: FormId[] = [
  'mortal',
  'desperto',
  'ascendente_azul',
  'aura_divina',
  'reflexo_prateado',
];

function formIndex(id: FormId): number {
  const i = FORM_ORDER.indexOf(id);
  return i < 0 ? 0 : i;
}

export interface PrestigeProgressInput {
  totalKiEarned: number;
  bossesDefeated: number;
  auraEssence: number;
  highestFormReached: FormId;
  highestEnemyTierReached?: number;
  totalPrestiges?: number;
}

export interface PrestigeRequirementCheck {
  label: string;
  ok: boolean;
  current: number;
  target: number;
  /** 0..1 — quão perto está de cumprir o requisito. */
  ratio: number;
}

/** Lista checks individuais dos requisitos de prestígio. */
export function getPrestigeRequirementChecks(
  state: PrestigeProgressInput
): PrestigeRequirementCheck[] {
  const r = PRESTIGE_REQUIREMENTS;
  const formOk = formIndex(state.highestFormReached) >= formIndex(r.highestFormId);
  return [
    {
      label: 'Ki total acumulado',
      ok: state.totalKiEarned >= r.totalKiEarned,
      current: state.totalKiEarned,
      target: r.totalKiEarned,
      ratio: Math.min(1, state.totalKiEarned / r.totalKiEarned),
    },
    {
      label: 'Chefões derrotados',
      ok: state.bossesDefeated >= r.bossesDefeated,
      current: state.bossesDefeated,
      target: r.bossesDefeated,
      ratio: Math.min(1, state.bossesDefeated / r.bossesDefeated),
    },
    {
      label: 'Essência de Aura',
      ok: state.auraEssence >= r.auraEssence,
      current: state.auraEssence,
      target: r.auraEssence,
      ratio: Math.min(1, state.auraEssence / r.auraEssence),
    },
    {
      label: 'Forma Ascendente Azul alcançada',
      ok: formOk,
      current: formOk ? 1 : 0,
      target: 1,
      ratio: formOk ? 1 : 0,
    },
  ];
}

export function isPrestigeUnlocked(state: PrestigeProgressInput): boolean {
  return getPrestigeRequirementChecks(state).every((c) => c.ok);
}

export function calculatePrestigeMaxFragments(state: PrestigeProgressInput): number {
  const f = PRESTIGE_FORMULA;
  const highestTier = Math.max(0, Math.floor(state.highestEnemyTierReached ?? 0));
  const totalPrestiges = Math.max(0, Math.floor(state.totalPrestiges ?? 0));
  const dynamicMax =
    f.baseMaxFragments +
    Math.floor(highestTier / f.tierMilestoneInterval) * f.fragmentsPerTierMilestone +
    totalPrestiges * f.fragmentsPerPrestige;

  return Math.min(f.hardMaxPerPrestige, dynamicMax);
}

/**
 * Calcula quantos Fragmentos de Aura serão concedidos no prestígio.
 * Função pura — não depende do store.
 */
export function calculatePrestigeReward(state: PrestigeProgressInput): number {
  if (!isPrestigeUnlocked(state)) return 0;

  const f = PRESTIGE_FORMULA;
  let reward = f.minFragments;
  reward += Math.floor(state.totalKiEarned / f.kiPerFragment);
  reward += Math.floor(state.bossesDefeated / f.bossesPerFragment);
  reward += state.auraEssence * f.fragmentsPerEssence;

  const idx = formIndex(state.highestFormReached);
  const azulIdx = formIndex('ascendente_azul');
  if (idx >= azulIdx) reward += f.ascendenteAzulBonus;
  if (idx > azulIdx) reward += (idx - azulIdx) * f.formStageBonus;

  return Math.max(f.minFragments, Math.min(calculatePrestigeMaxFragments(state), Math.floor(reward)));
}

export interface PrestigeMultiplier {
  ki: number;     // multiplicador final aplicado em ganhos de Ki
  damage: number; // multiplicador final aplicado em dano
}

/** Bônus permanente baseado em fragmentos acumulados. */
export function calculatePrestigeMultiplier(auraFragments: number): PrestigeMultiplier {
  const safeFrag = Math.max(0, Math.floor(auraFragments));
  return {
    ki: 1 + safeFrag * PRESTIGE_MULTIPLIER.kiPerFragment,
    damage: 1 + safeFrag * PRESTIGE_MULTIPLIER.damagePerFragment,
  };
}

/** Helpers para exibição em % nos painéis. */
export function prestigeBonusPercents(auraFragments: number): {
  kiPct: number;
  damagePct: number;
} {
  const m = calculatePrestigeMultiplier(auraFragments);
  return {
    kiPct: Math.round((m.ki - 1) * 100),
    damagePct: Math.round((m.damage - 1) * 100),
  };
}

// ---------------------------------------------------------------
// Aura Forge (Phase 2.3.3) — modificadores derivados dos níveis
// comprados. Centraliza o cálculo para evitar duplicação em
// componentes visuais.
// ---------------------------------------------------------------
export interface ForgeModifiers {
  /** Ki inicial da run (após prestígio). */
  initialKi: number;
  /** Multiplicador adicional de dano contra mini-bosses e ascensionBoss (1+x). */
  bossDamageMult: number;
  /** Tempo extra (ms) adicionado ao timer de mini-chefões. */
  miniBossExtraTimerMs: number;
  /** Tempo extra (ms) adicionado ao timer do ascensionBoss. */
  ascensionExtraTimerMs: number;
  /** Bônus aditivo na chance de drop de Essência (0..1). */
  essenceChanceAdd: number;
  /** Redução fracional de cooldown das técnicas (0..cap). */
  cooldownReduce: number;
  /** Redução de HP inicial dos inimigos (todos os tipos), capada. */
  enemyHpReduce: number;
  /** Efeitos de status desbloqueados pela Forja. */
  statusEffects: Record<EnemyStatusKind, boolean>;
}

export function calcForgeModifiers(
  levels: Record<string, number> | undefined,
): ForgeModifiers {
  const out: ForgeModifiers = {
    initialKi: 0,
    bossDamageMult: 1,
    miniBossExtraTimerMs: 0,
    ascensionExtraTimerMs: 0,
    essenceChanceAdd: 0,
    cooldownReduce: 0,
    enemyHpReduce: 0,
    statusEffects: {
      bleed: false,
      burn: false,
    },
  };
  if (!levels) return out;
  for (const u of AURA_FORGE_UPGRADES) {
    const lvl = Math.max(0, Math.floor(levels[u.id] ?? 0));
    if (lvl <= 0) continue;
    const e = u.effect;
    switch (e.type) {
      case 'initialKi':
        out.initialKi += e.valuePerLevel * lvl;
        break;
      case 'bossDamageMult':
        out.bossDamageMult *= 1 + e.valuePerLevel * lvl;
        break;
      case 'bossTimerExtend':
        out.miniBossExtraTimerMs += e.miniBossMs * lvl;
        out.ascensionExtraTimerMs += e.ascensionMs * lvl;
        break;
      case 'essenceChanceAdd':
        out.essenceChanceAdd += e.valuePerLevel * lvl;
        break;
      case 'cooldownReduce':
        out.cooldownReduce = Math.min(e.cap, out.cooldownReduce + e.valuePerLevel * lvl);
        break;
      case 'enemyHpReduce':
        out.enemyHpReduce = Math.min(e.cap, out.enemyHpReduce + e.valuePerLevel * lvl);
        break;
      case 'unlockStatusEffect':
        out.statusEffects[e.status] = true;
        break;
      case 'noop':
        break;
      case 'unlockAutoClick':
        // Apenas flag: tratado em store (autoClickUnlocked).
        break;
    }
  }
  // Caps redundantes para garantir intervalos seguros
  out.cooldownReduce = Math.min(0.30, Math.max(0, out.cooldownReduce));
  out.enemyHpReduce = Math.min(0.50, Math.max(0, out.enemyHpReduce));
  out.essenceChanceAdd = Math.min(0.6, Math.max(0, out.essenceChanceAdd));
  return out;
}

/** Aplica redução de HP por Forja em qualquer inimigo (normais e bosses). */
export function applyForgeHpReduce(hp: number, mods: ForgeModifiers): number {
  if (mods.enemyHpReduce <= 0) return hp;
  return Math.max(1, Math.floor(hp * (1 - mods.enemyHpReduce)));
}

// ---------------------------------------------------------------
// Phase 2.3.1 — Estimativa de DPS e indicador de preparo
// ---------------------------------------------------------------

export interface DpsEstimateInput {
  clickDamage: number;
  autoDamagePerSecond: number;
  critChance: number;
  critMultiplier: number;
  /** Cliques por segundo assumidos (default 4). */
  clicksPerSecond?: number;
  /** Bônus médio de combo presumido (default 1.25 = combo 10–15). */
  comboFactor?: number;
}

/** DPS estimado considerando cliques + auto + crit médio + combo médio. */
export function estimatePlayerDps(input: DpsEstimateInput): number {
  const cps = input.clicksPerSecond ?? 4;
  const combo = input.comboFactor ?? 1.25;
  const crit = Math.min(0.95, Math.max(0, input.critChance));
  const expectedClickMult = 1 - crit + crit * input.critMultiplier;
  const fromClicks = input.clickDamage * cps * combo * expectedClickMult;
  return Math.max(0, fromClicks + Math.max(0, input.autoDamagePerSecond));
}

export type PreparednessLevel = 'low' | 'fair' | 'ready' | 'easy';

export interface BossPreparedness {
  /** dps estimado dividido pelo dps necessário para vencer no tempo. */
  ratio: number;
  level: PreparednessLevel;
  label: string;
  color: string;
  /** Texto curto para badge. */
  short: string;
}

/** Indicador para o jogador ver se o boss atual é viável. */
export function estimateBossPreparedness(
  enemyHp: number,
  timerMs: number,
  estimatedDps: number
): BossPreparedness {
  const seconds = Math.max(1, timerMs / 1000);
  const required = enemyHp / seconds;
  const ratio = required > 0 ? estimatedDps / required : 99;

  if (ratio >= 1.6) {
    return {
      ratio,
      level: 'easy',
      short: 'Vantagem',
      label: 'Seu poder está acima do desafio.',
      color: '#34d399',
    };
  }
  if (ratio >= 1) {
    return {
      ratio,
      level: 'ready',
      short: 'Suficiente',
      label: 'Seu poder parece suficiente.',
      color: '#86efac',
    };
  }
  if (ratio >= 0.6) {
    return {
      ratio,
      level: 'fair',
      short: 'Equilibrado',
      label: 'Luta equilibrada — use técnicas para virar.',
      color: '#fbbf24',
    };
  }
  return {
    ratio,
    level: 'low',
    short: 'Dano baixo',
    label: 'Seu dano parece baixo para este chefão.',
    color: '#fb7185',
  };
}
