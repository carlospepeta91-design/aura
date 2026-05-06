import type { Enemy, Form } from '@/types/game';

export const ENEMY_NAMES = [
  'Guardião das Sombras',
  'Espectro da Névoa',
  'Devorador de Almas',
  'Colosso das Trevas',
  'Arauto do Vazio',
  'Sombra Corrompida',
  'Guardião do Abismo',
  'Titan Espectral',
  'Senhor das Ruínas',
  'Vigia Eterno',
];

export const BOSS_NAMES = [
  'Guardião da Faísca',
  'Discípulo Sombrio',
  'Titã Menor do Ki',
  'Sentinela da Aura',
  'Arquiconde do Vazio',
];

// Boss aparece a cada BOSS_INTERVAL kills.
export const BOSS_INTERVAL = 10;

// ---------------------------------------------------------------
// Phase 2.3.1 — Balanceamento
// Curva piecewise: cresce devagar nos primeiros tiers e acelera
// gradualmente. Antes era 20 * 1.45^tier, que explodia o HP cedo.
// ---------------------------------------------------------------

const NORMAL_HP_BASE = 20;
const PHASE1_END_TIER = 10;   // tiers 0..10  (curva suave)
const PHASE2_END_TIER = 30;   // tiers 11..30 (moderada)
const PHASE3_END_TIER = 50;   // tiers 31..50 (pré-prestígio)
const PHASE1_GROWTH = 1.28;
const PHASE2_GROWTH = 1.30;
const PHASE3_GROWTH = 1.20;
const PHASE4_GROWTH = 1.15;

/** HP-base de inimigo normal num determinado tier (sem passivos). */
export function computeNormalHp(tier: number): number {
  const t = Math.max(0, tier);
  if (t <= PHASE1_END_TIER) {
    return Math.floor(NORMAL_HP_BASE * Math.pow(PHASE1_GROWTH, t));
  }
  const at1 = NORMAL_HP_BASE * Math.pow(PHASE1_GROWTH, PHASE1_END_TIER);
  if (t <= PHASE2_END_TIER) {
    return Math.floor(at1 * Math.pow(PHASE2_GROWTH, t - PHASE1_END_TIER));
  }
  const at2 = at1 * Math.pow(PHASE2_GROWTH, PHASE2_END_TIER - PHASE1_END_TIER);
  if (t <= PHASE3_END_TIER) {
    return Math.floor(at2 * Math.pow(PHASE3_GROWTH, t - PHASE2_END_TIER));
  }
  const at3 = at2 * Math.pow(PHASE3_GROWTH, PHASE3_END_TIER - PHASE2_END_TIER);
  return Math.floor(at3 * Math.pow(PHASE4_GROWTH, t - PHASE3_END_TIER));
}

/** Recompensa de Ki base de inimigo normal (também suavizada). */
export function computeNormalKiReward(tier: number): number {
  const t = Math.max(0, tier);
  if (t <= PHASE1_END_TIER) {
    return Math.floor(15 * Math.pow(1.28, t));
  }
  const at1 = 15 * Math.pow(1.28, PHASE1_END_TIER);
  if (t <= PHASE2_END_TIER) {
    return Math.floor(at1 * Math.pow(1.34, t - PHASE1_END_TIER));
  }
  const at2 = at1 * Math.pow(1.34, PHASE2_END_TIER - PHASE1_END_TIER);
  return Math.floor(at2 * Math.pow(1.42, t - PHASE2_END_TIER));
}

/**
 * Multiplicador de HP do mini-chefão pelo seu número (1 = primeiro).
 * Suaviza muito os primeiros para que o jogador consiga vencer
 * com upgrades médios.
 */
export function miniBossHpMultiplier(bossNumber: number): number {
  if (bossNumber <= 1) return 3.5;
  if (bossNumber === 2) return 4.5;
  if (bossNumber === 3) return 5.0;
  if (bossNumber === 4) return 5.5;
  if (bossNumber === 5) return 6.0;
  if (bossNumber === 6) return 6.5;
  return 7.0;
}

/** Timer (ms) do mini-chefão pelo seu número. Mais tempo nos primeiros. */
export function miniBossTimerMs(bossNumber: number): number {
  if (bossNumber <= 2) return 45000;
  if (bossNumber === 3) return 40000;
  if (bossNumber <= 5) return 35000;
  return 30000;
}

/**
 * Multiplicador de Ki do mini-chefão sobre a recompensa normal do tier.
 * Mantém vantagem relativa forte mesmo com HP suavizado.
 */
function miniBossKiMultiplier(bossNumber: number): number {
  if (bossNumber <= 1) return 12;
  if (bossNumber === 2) return 14;
  if (bossNumber === 3) return 16;
  return 18;
}

// ---------------------------------------------------------------
// Geração
// ---------------------------------------------------------------

// `tier` aqui é a quantidade de inimigos derrotados quando este foi gerado.
export function generateEnemy(tier: number): Enemy {
  const isBoss = tier > 0 && tier % BOSS_INTERVAL === 0;

  if (isBoss) {
    const bossNumber = Math.max(1, Math.floor(tier / BOSS_INTERVAL));
    const name = BOSS_NAMES[(bossNumber - 1) % BOSS_NAMES.length];
    const hp = Math.floor(computeNormalHp(tier) * miniBossHpMultiplier(bossNumber));
    const kiReward = Math.floor(computeNormalKiReward(tier) * miniBossKiMultiplier(bossNumber));
    return {
      id: `boss_${tier}_${Date.now()}`,
      name,
      hp,
      maxHp: hp,
      kiReward,
      tier,
      isBoss: true,
      kind: 'miniBoss',
      timerMs: miniBossTimerMs(bossNumber),
    };
  }

  const name = ENEMY_NAMES[tier % ENEMY_NAMES.length];
  const hp = computeNormalHp(tier);
  const kiReward = computeNormalKiReward(tier);
  return {
    id: `enemy_${tier}_${Date.now()}`,
    name,
    hp,
    maxHp: hp,
    kiReward,
    tier,
    isBoss: false,
    kind: 'normal',
  };
}

// HP/Ki de referência baseado no tier atual usando a mesma curva suavizada
// dos mini-bosses, então o ascensionBoss escala junto sem explodir.
export function generateAscensionBoss(form: Form, currentTier: number): Enemy {
  if (!form.ascensionBoss) {
    throw new Error(`Form ${form.id} não tem ascensionBoss configurado`);
  }
  const cfg = form.ascensionBoss;
  // refTier ancorado no último boss já enfrentado (Math.floor) para que o
  // Guardião não pule de zona quando o jogador ainda não derrotou o
  // próximo mini-chefão.
  const refTier = Math.max(BOSS_INTERVAL, Math.floor(currentTier / BOSS_INTERVAL) * BOSS_INTERVAL);
  const bossNumber = Math.max(1, Math.floor(refTier / BOSS_INTERVAL));

  const baseBossHp = computeNormalHp(refTier) * miniBossHpMultiplier(bossNumber);
  const baseBossKi = computeNormalKiReward(refTier) * miniBossKiMultiplier(bossNumber);

  const hp = Math.floor(baseBossHp * cfg.hpMultiplier);
  const kiReward = Math.floor(baseBossKi * cfg.kiRewardMultiplier);

  return {
    id: `ascension_${form.id}_${Date.now()}`,
    name: cfg.name,
    hp,
    maxHp: hp,
    kiReward,
    tier: currentTier,
    isBoss: true,
    kind: 'ascensionBoss',
    unlockFormId: form.id,
    timerMs: cfg.timerMs,
    subtitle: cfg.subtitle,
    accent: cfg.accent,
    icon: cfg.icon,
  };
}

export const INITIAL_ENEMY: Enemy = generateEnemy(0);
