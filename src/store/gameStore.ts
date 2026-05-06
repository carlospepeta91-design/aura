'use client';

import { create } from 'zustand';
import type { ActiveTechniqueBuff, EnemyStatusKind, GameState, FloatingText, FormId, Enemy } from '@/types/game';
import { FORMS } from '@/data/forms';
import { INITIAL_UPGRADES } from '@/data/upgrades';
import { BOSS_INTERVAL, generateEnemy, generateAscensionBoss } from '@/data/enemies';
import { findPassive, getPassivesForForm } from '@/data/passives';
import {
  getUpgradeCost,
  isUpgradeMaxed,
  calcKiPerClick,
  calcKiPerSecond,
  calcClickDamage,
  calcAutoDamage,
  calcComboMultiplier,
  calcComboBonusFromUpgrades,
  sumUpgradeEffect,
  calcPassiveModifiers,
  calcTechniqueModifiers,
  calcComboResetMs,
  applyEnemyHpReduce,
  applyForgeHpReduce,
  calcForgeModifiers,
  rollCrit,
  calculatePrestigeReward,
  calculatePrestigeMultiplier,
} from '@/lib/gameMath';
import { findForgeUpgrade, getForgeUpgradeCost } from '@/data/auraForge';
import { findFormCinematic } from '@/data/formCinematics';
import {
  saveToLocalStorage,
  loadFromLocalStorage,
  clearLocalStorage,
  applyUpgradeLevels,
  pickHighestForm,
} from '@/lib/saveSystem';
import { PRESTIGE_HISTORY_LIMIT } from '@/data/prestige';
import { findTechnique, isFormAtLeast } from '@/data/techniques';

const BASE_COMBO_RESET_MS = 2000;
const BASE_CRIT_CHANCE = 0.05;
const BASE_CRIT_MULTIPLIER = 2;
const MAX_FLOATING_TEXTS = 24;
const STATUS_DURATION_MS = 5000;
const BLEED_MAX_STACKS = 3;
const BURN_PROC_CHANCE = 0.20;
const BURN_DPS_MULTIPLIER = 1.5;
const STATUS_DAMAGE_TEXT: Record<EnemyStatusKind, { label: string; color: string; y: number }> = {
  bleed: { label: 'Sangramento', color: '#fb7185', y: 195 },
  burn: { label: 'Queimação', color: '#fb923c', y: 215 },
};

// --- Boss timer config -----------------------------------------
// 30s para mini-chefão. ascensionBoss usa Enemy.timerMs.
// Timer NÃO é persistido — recarregar reseta. Ver decisão na Fase 1.2.
export const BOSS_TIMER_MS = 30000;
const BOSS_BONUS_KI_FACTOR = 0.5;
// Phase 2.3.1: chance base sobe de 35% para 50%, e a primeira derrota de
// mini-chefão (no save inteiro) garante a Essência caso vencida no tempo.
const BOSS_ESSENCE_DROP_CHANCE = 0.5;
const SECOND_PRESTIGELESS_MINIBOSS_ESSENCE_CHANCE = 0.65;
const FIRST_MINIBOSS_GUARANTEES_ESSENCE = true;

// ---------------------------------------------------------------
function deriveStats(
  state: Pick<GameState, 'upgrades' | 'currentFormId' | 'forms' | 'activePassives' | 'auraFragments'> & {
    activeTechniqueBuffs?: ActiveTechniqueBuff[];
  }
) {
  const form = state.forms.find((f) => f.id === state.currentFormId)!;
  const mult = form.multiplier;

  const baseKiPerClick = 1 + sumUpgradeEffect(state.upgrades, 'kiPerClick');
  const baseKiPerSecond = sumUpgradeEffect(state.upgrades, 'kiPerSecond');
  const baseClickDamage = 1 + sumUpgradeEffect(state.upgrades, 'clickDamage');
  const baseAutoDamage = sumUpgradeEffect(state.upgrades, 'autoDamagePerSecond');
  const elementalDamage = sumUpgradeEffect(state.upgrades, 'elementalDamage');
  const critFromUpgrades = sumUpgradeEffect(state.upgrades, 'critChance');

  const passive = calcPassiveModifiers(state.activePassives ?? []);
  const technique = calcTechniqueModifiers(state.activeTechniqueBuffs ?? []);
  const prestige = calculatePrestigeMultiplier(state.auraFragments ?? 0);

  // Multiplicador final = forma * prestígio (Ki ou Dano)
  const kiMult = mult * prestige.ki;
  const dmgMult = mult * prestige.damage;

  return {
    kiPerClick:          calcKiPerClick(baseKiPerClick * passive.kiPerClickMult, kiMult),
    kiPerSecond:         calcKiPerSecond(baseKiPerSecond * passive.kiPerSecondMult * technique.kiPerSecondMult, kiMult),
    clickDamage:         calcClickDamage(baseClickDamage * passive.clickDamageMult * technique.clickDamageMult, dmgMult),
    autoDamagePerSecond: calcAutoDamage(baseAutoDamage * passive.autoDamageMult * technique.autoDamageMult, dmgMult),
    elementalDamage,
    critChance: Math.min(0.95, BASE_CRIT_CHANCE + critFromUpgrades + passive.critChanceAdd + technique.critChanceAdd),
    critMultiplier: BASE_CRIT_MULTIPLIER + passive.critMultiplierAdd + technique.critMultiplierAdd,
  };
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 9);
}

/** Aplica passivo "Pressão Espiritual" em inimigos comuns. */
function applyPassiveToEnemy(enemy: Enemy, activePassives: string[]): Enemy {
  if (enemy.kind !== 'normal') return enemy;
  const mods = calcPassiveModifiers(activePassives);
  if (mods.enemyHpReduce <= 0) return enemy;
  const newHp = applyEnemyHpReduce(enemy.maxHp, mods);
  return { ...enemy, hp: newHp, maxHp: newHp };
}

function spawnNextEnemy(
  currentTier: number,
  activePassives: string[],
  forgeUpgrades?: Record<string, number>,
) {
  const nextTier = currentTier + 1;
  let next = applyPassiveToEnemy(generateEnemy(nextTier), activePassives);
  next = applyForgeToEnemy(next, forgeUpgrades);
  return {
    currentEnemy: next,
    bossTimerStartedAt: next.isBoss ? Date.now() : null,
  };
}

/** Aplica modificadores da Forja em um inimigo no momento do spawn. */
function applyForgeToEnemy(enemy: Enemy, forgeUpgrades?: Record<string, number>): Enemy {
  const forge = calcForgeModifiers(forgeUpgrades);
  let hp = enemy.maxHp;
  let timerMs = enemy.timerMs;
  if (forge.enemyHpReduce > 0) {
    hp = applyForgeHpReduce(hp, forge);
  }
  if (enemy.kind === 'miniBoss' && forge.miniBossExtraTimerMs > 0) {
    timerMs = (timerMs ?? BOSS_TIMER_MS) + forge.miniBossExtraTimerMs;
  } else if (enemy.kind === 'ascensionBoss' && forge.ascensionExtraTimerMs > 0) {
    timerMs = (timerMs ?? BOSS_TIMER_MS) + forge.ascensionExtraTimerMs;
  }
  return {
    ...enemy,
    hp: Math.min(enemy.hp, hp),
    maxHp: hp,
    ...(timerMs != null ? { timerMs } : {}),
  };
}

/** Tempo (ms) que o inimigo atual tem para ser derrotado (se for boss). */
function getCurrentBossTimerMs(enemy: Enemy): number {
  return enemy.timerMs ?? BOSS_TIMER_MS;
}

function rollAuraEssenceDrop(state: GameState, enemy: Enemy): number {
  const forge = calcForgeModifiers(state.auraForgeUpgrades);
  const baseDropChance = Math.min(0.95, BOSS_ESSENCE_DROP_CHANCE + forge.essenceChanceAdd);

  if (state.totalPrestiges > 0) {
    return Math.random() < baseDropChance ? 1 : 0;
  }

  const miniBossNumber = Math.max(1, Math.floor(enemy.tier / BOSS_INTERVAL));
  if (FIRST_MINIBOSS_GUARANTEES_ESSENCE && miniBossNumber === 1) return 1;
  if (miniBossNumber === 2) {
    return Math.random() < Math.max(baseDropChance, SECOND_PRESTIGELESS_MINIBOSS_ESSENCE_CHANCE)
      ? 1
      : 0;
  }
  if (miniBossNumber === 3 && state.auraEssence < 2) return 1;

  return Math.random() < baseDropChance ? 1 : 0;
}

function getTechniqueKiCost(techniqueId: string, enemyTier: number): number {
  const technique = findTechnique(techniqueId);
  if (!technique) return 0;
  return Math.max(0, Math.floor((technique.kiCost ?? 0) + (technique.kiCostPerEnemyTier ?? 0) * enemyTier));
}

function deriveWithTechniqueBuffs(state: GameState, activeTechniqueBuffs = state.activeTechniqueBuffs) {
  return deriveStats({
    currentFormId: state.currentFormId,
    forms: state.forms,
    upgrades: state.upgrades,
    activePassives: state.activePassives,
    auraFragments: state.auraFragments,
    activeTechniqueBuffs,
  });
}

// Helper: requisitos para liberar tentar o desafio de uma forma
export function isAscensionRequirementMet(state: GameState, formId: FormId): boolean {
  const form = state.forms.find((f) => f.id === formId);
  if (!form?.unlockRequirement) return false;
  const req = form.unlockRequirement;
  if (req.previousFormId && state.currentFormId !== req.previousFormId) return false;
  if (req.totalKiEarned != null && state.totalKiEarned < req.totalKiEarned) return false;
  if (req.enemiesDefeated != null && state.enemiesDefeated < req.enemiesDefeated) return false;
  if (req.bossesDefeated != null && state.bossesDefeated < req.bossesDefeated) return false;
  if (req.auraEssence != null && state.auraEssence < req.auraEssence) return false;
  return true;
}

// ---------------------------------------------------------------
export const useGameStore = create<GameState>((set, get) => ({
  // ---- Initial state ----------------------------------------
  ki: 0,
  totalKiEarned: 0,
  kiPerClick: 1,
  kiPerSecond: 0,
  clickDamage: 1,
  autoDamagePerSecond: 0,
  elementalDamage: 0,
  critChance: BASE_CRIT_CHANCE,
  critMultiplier: BASE_CRIT_MULTIPLIER,

  currentFormId: 'mortal',
  forms: FORMS,

  currentEnemy: generateEnemy(0),
  activeEnemyStatuses: [],
  enemiesDefeated: 0,
  bossesDefeated: 0,
  highestEnemyTierReached: 0,

  bossTimerStartedAt: null,
  bossEscapedAt: 0,

  activePassives: [],
  chosenPassivesByForm: {},
  showPassiveChoiceModal: false,
  pendingPassiveFormId: null,

  auraEssence: 0,

  // Prestige (Phase 1.4)
  auraFragments: 0,
  totalPrestiges: 0,
  lifetimeKiEarned: 0,
  bestFormReached: 'mortal',
  bestRunKi: 0,
  prestigeHistory: [],
  showPrestigeConfirm: false,
  prestigeCutsceneStage: null,
  pendingPrestigeFragments: 0,

  // Aura Forge (Phase 2.3.3)
  auraForgeUpgrades: {},
  pendingFormCinematicId: null,

  // Forge Scene
  forgeSceneOpen: false,
  gamePauseStartedAt: null,

  // Auto Click (Phase 2.3.4)
  autoClickUnlocked: false,
  autoClickEnabled: false,
  autoClickRate: 2,

  ascensionChallengeFormId: null,
  previousEnemyBeforeChallenge: null,
  ascensionBossEscapedAt: 0,
  highestFormReached: 'mortal',

  upgrades: INITIAL_UPGRADES,

  combo: 0,
  maxCombo: 0,
  lastClickAt: 0,

  floatingTexts: [],
  showTransformationModal: false,
  pendingTransformFormId: null,
  shakeNonce: 0,
  shakeIntensity: 0,
  bossBannerAt: 0,
  upgradeFlashId: null,
  upgradeFlashAt: 0,

  techniqueCooldowns: {},
  activeTechniqueBuffs: [],
  lastTechniqueUsed: null,
  lastTechniqueVisualKind: null,
  techniqueEventNonce: 0,

  // Visual FX nonces (Phase 2)
  clickNonce: 0,
  critNonce: 0,
  miniBossDefeatNonce: 0,
  ascensionDefeatNonce: 0,
  formChangeNonce: 0,

  // ---- Actions ----------------------------------------------

  clickCharacter: (clickX, clickY, opts) => {
    const state = get();
    const now = Date.now();
    const isAuto = opts?.source === 'auto';

    // Bloqueio quando a Forja está aberta — pausa total.
    if (state.forgeSceneOpen) return;

    // Bloqueio de segurança: auto click nunca dispara durante cutscenes/modais.
    if (isAuto) {
      if (
        state.showTransformationModal ||
        state.showPassiveChoiceModal ||
        state.showPrestigeConfirm ||
        state.prestigeCutsceneStage !== null ||
        state.pendingFormCinematicId !== null
      ) {
        return;
      }
    }

    const mods = calcPassiveModifiers(state.activePassives);
    const techniqueMods = calcTechniqueModifiers(state.activeTechniqueBuffs);
    const comboResetMs = calcComboResetMs(BASE_COMBO_RESET_MS, mods, techniqueMods);

    const timeDiff = now - state.lastClickAt;
    const newCombo = timeDiff < comboResetMs ? state.combo + 1 : 1;
    const newMaxCombo = Math.max(state.maxCombo, newCombo);

    const comboBonus = calcComboBonusFromUpgrades(state.upgrades);
    const comboMult = calcComboMultiplier(newCombo, comboBonus);

    const isCrit = rollCrit(state.critChance);
    const critMult = isCrit ? state.critMultiplier : 1;

    const baseKi = state.kiPerClick;
    const kiGained = Math.max(1, Math.floor(baseKi * comboMult * (isCrit ? 1.25 : 1)));
    const dmg = Math.max(1, Math.floor(state.clickDamage * comboMult * critMult));

    set((s) => ({
      ki: s.ki + kiGained,
      totalKiEarned: s.totalKiEarned + kiGained,
      combo: newCombo,
      maxCombo: newMaxCombo,
      lastClickAt: now,
      // Em auto click, evitamos disparar clickNonce a cada tick para não
      // explodir áudio/Pixi. Crítico ainda dispara para manter feedback.
      clickNonce: isAuto ? s.clickNonce : s.clickNonce + 1,
      critNonce: isCrit ? s.critNonce + 1 : s.critNonce,
    }));

    // Floating texts: em auto click, só mostramos no crítico para reduzir poluição.
    if (!isAuto || isCrit) {
      get().addFloatingText(
        `+${kiGained} Ki`,
        clickX + (Math.random() * 30 - 15),
        clickY - 10,
        { color: isCrit ? '#fde047' : '#fbbf24', size: isCrit ? 'lg' : 'md', isCrit }
      );
    }

    const enemyIdBeforeHit = state.currentEnemy.id;
    get().damageEnemy(dmg, { fromClick: !isAuto, isCrit });

    const afterHit = get();
    if (!isAuto && afterHit.currentEnemy.id === enemyIdBeforeHit) {
      const forge = calcForgeModifiers(afterHit.auraForgeUpgrades);
      if (forge.statusEffects.bleed) {
        get().applyEnemyStatus({
          kind: 'bleed',
          durationMs: STATUS_DURATION_MS,
          damagePerSecond: afterHit.elementalDamage,
          stacks: 1,
          maxStacks: BLEED_MAX_STACKS,
        });
      }
      if (forge.statusEffects.burn && Math.random() < BURN_PROC_CHANCE) {
        get().applyEnemyStatus({
          kind: 'burn',
          durationMs: STATUS_DURATION_MS,
          damagePerSecond: Math.floor(afterHit.elementalDamage * BURN_DPS_MULTIPLIER),
          stacks: 1,
          maxStacks: 1,
        });
      }
    }

    if (isCrit) {
      get().triggerShake(0.5);
    } else if (!isAuto && newCombo >= 25 && newCombo % 25 === 0) {
      get().triggerShake(0.3);
    }

    get().checkTransformations();
  },

  damageEnemy: (amount, opts) => {
    const { currentEnemy, defeatEnemy, auraForgeUpgrades } = get();
    // Forja: dano extra contra mini-bosses e ascensionBoss.
    let scaled = amount;
    if (currentEnemy.isBoss && !opts?.ignoreForgeBossMult) {
      const forge = calcForgeModifiers(auraForgeUpgrades);
      if (forge.bossDamageMult > 1) {
        scaled = Math.max(1, Math.floor(amount * forge.bossDamageMult));
      }
    }
    const newHp = currentEnemy.hp - scaled;

    if (opts?.fromClick) {
      const ex = (typeof window !== 'undefined' ? window.innerWidth : 800) * 0.18 + Math.random() * 80;
      const ey = 220 + Math.random() * 40;
      const txt = opts.isCrit ? `CRÍTICO! -${scaled}` : `-${scaled}`;
      get().addFloatingText(txt, ex, ey, {
        color: opts.isCrit ? '#fb7185' : '#f87171',
        size: opts.isCrit ? 'lg' : 'md',
        isCrit: opts.isCrit,
      });
    }

    if (newHp <= 0) {
      defeatEnemy();
    } else {
      set((s) => ({ currentEnemy: { ...s.currentEnemy, hp: newHp } }));
    }
  },

  applyEnemyStatus: (status) => {
    const now = Date.now();
    const expiresAt = now + status.durationMs;
    const existing = get().activeEnemyStatuses.find(
      (item) => item.kind === status.kind && item.expiresAt > now,
    );
    if (status.kind === 'burn' && existing) return;

    set((s) => {
      const others = s.activeEnemyStatuses.filter(
        (item) => item.kind !== status.kind && item.expiresAt > now,
      );

      if (status.kind === 'bleed') {
        const stacks = Math.min(status.maxStacks, (existing?.stacks ?? 0) + status.stacks);
        return {
          activeEnemyStatuses: [
            ...others,
            {
              kind: status.kind,
              expiresAt,
              damagePerSecond: status.damagePerSecond,
              stacks,
              maxStacks: status.maxStacks,
            },
          ],
        };
      }

      return {
        activeEnemyStatuses: [
          ...others,
          {
            kind: status.kind,
            expiresAt,
            damagePerSecond: status.damagePerSecond,
            stacks: 1,
            maxStacks: 1,
          },
        ],
      };
    });

    if (!existing) {
      get().addFloatingText(
        status.kind === 'bleed' ? 'Sangramento' : 'Queimação',
        typeof window !== 'undefined' ? window.innerWidth * 0.18 + 30 : 180,
        status.kind === 'bleed' ? 185 : 165,
        { color: status.kind === 'bleed' ? '#fb7185' : '#fb923c', size: 'sm' },
      );
    }
  },

  defeatEnemy: () => {
    const state = get();
    const { currentEnemy, ki, totalKiEarned, enemiesDefeated, bossesDefeated } = state;

    const wasBoss = currentEnemy.isBoss;
    const wasAscension = currentEnemy.kind === 'ascensionBoss';
    const startedAt = state.bossTimerStartedAt;
    const timerMs = getCurrentBossTimerMs(currentEnemy);
    const inTime = wasBoss && startedAt != null ? Date.now() - startedAt <= timerMs : false;

    let reward = wasBoss ? Math.floor(currentEnemy.kiReward * 1.75) : currentEnemy.kiReward;
    if (wasBoss && inTime) {
      reward = Math.floor(reward * (1 + BOSS_BONUS_KI_FACTOR));
    }

    // Drop de essência: só miniBoss, dentro do tempo. ascensionBoss não dropa.
    let essenceGained = 0;
    if (currentEnemy.kind === 'miniBoss' && inTime) {
      essenceGained = rollAuraEssenceDrop(state, currentEnemy);
    }

    if (wasAscension) {
      // ---------- Vitória contra Chefão de Transformação ----------
      const formId = currentEnemy.unlockFormId!;
      const form = state.forms.find((f) => f.id === formId)!;

      // Restaura o inimigo anterior (se havia) ou spawna o próximo da progressão.
      let restoredEnemyState;
      if (state.previousEnemyBeforeChallenge) {
        const restored = applyForgeToEnemy(
          applyPassiveToEnemy(state.previousEnemyBeforeChallenge, state.activePassives),
          state.auraForgeUpgrades,
        );
        restoredEnemyState = {
          currentEnemy: restored,
          bossTimerStartedAt: restored.isBoss ? Date.now() : null,
        };
      } else {
        restoredEnemyState = spawnNextEnemy(currentEnemy.tier, state.activePassives, state.auraForgeUpgrades);
      }

      // Marca forma como destravada e abre TransformationModal.
      const unlockedForms = state.forms.map((f) =>
        f.id === formId ? { ...f, locked: false } : f
      );

      set((s) => ({
        ki: ki + reward,
        totalKiEarned: totalKiEarned + reward,
        bossesDefeated: bossesDefeated + 1,
        highestEnemyTierReached: Math.max(state.highestEnemyTierReached, restoredEnemyState.currentEnemy.tier),
        forms: unlockedForms,
        ascensionChallengeFormId: null,
        previousEnemyBeforeChallenge: null,
        bossBannerAt: Date.now(),
        showTransformationModal: true,
        pendingTransformFormId: formId,
        ascensionDefeatNonce: s.ascensionDefeatNonce + 1,
        activeEnemyStatuses: [],
        ...restoredEnemyState,
      }));

      const cx = (typeof window !== 'undefined' ? window.innerWidth : 800) * 0.18 + 60;
      const cy = 240;
      get().addFloatingText(`+${reward} Ki`, cx, cy, { color: form.auraGlow, size: 'lg' });
      get().addFloatingText('CHEFÃO DERROTADO', cx - 40, cy - 30, { color: form.auraGlow, size: 'lg' });
      get().triggerShake(1);
      return;
    }

    // ---------- Inimigo normal ou mini-chefão ----------
    const next = spawnNextEnemy(currentEnemy.tier, state.activePassives, state.auraForgeUpgrades);

    set((s) => ({
      ki: ki + reward,
      totalKiEarned: totalKiEarned + reward,
      enemiesDefeated: enemiesDefeated + 1,
      bossesDefeated: bossesDefeated + (wasBoss ? 1 : 0),
      highestEnemyTierReached: Math.max(s.highestEnemyTierReached, next.currentEnemy.tier),
      auraEssence: state.auraEssence + essenceGained,
      bossBannerAt: wasBoss ? Date.now() : state.bossBannerAt,
      activeEnemyStatuses: [],
      miniBossDefeatNonce:
        currentEnemy.kind === 'miniBoss' ? s.miniBossDefeatNonce + 1 : s.miniBossDefeatNonce,
      ...next,
    }));

    const cx = (typeof window !== 'undefined' ? window.innerWidth : 800) * 0.18 + 60;
    const cy = 240;
    get().addFloatingText(`+${reward} Ki`, cx, cy, {
      color: wasBoss ? '#fde047' : '#34d399',
      size: wasBoss ? 'lg' : 'md',
    });
    if (wasBoss) {
      get().addFloatingText('CHEFÃO DERROTADO', cx - 40, cy - 30, {
        color: '#fde047',
        size: 'lg',
      });
      if (inTime) {
        get().addFloatingText('+50% BÔNUS', cx - 20, cy - 60, { color: '#fcd34d', size: 'md' });
      }
      if (essenceGained > 0) {
        get().addFloatingText(`+${essenceGained} Essência`, cx + 10, cy - 90, {
          color: '#a78bfa',
          size: 'lg',
        });
      }
      get().triggerShake(0.8);
    }

    get().checkTransformations();
  },

  buyUpgrade: (upgradeId) => {
    const state = get();
    const upgrade = state.upgrades.find((u) => u.id === upgradeId);
    if (!upgrade) return;
    if (isUpgradeMaxed(upgrade)) return;

    const cost = getUpgradeCost(upgrade);
    if (state.ki < cost) return;

    const updatedUpgrades = state.upgrades.map((u) =>
      u.id === upgradeId ? { ...u, level: u.level + 1 } : u
    );

    const derived = deriveStats({ ...state, upgrades: updatedUpgrades });

    set({
      ki: state.ki - cost,
      upgrades: updatedUpgrades,
      upgradeFlashId: upgradeId,
      upgradeFlashAt: Date.now(),
      ...derived,
    });
  },

  buyUpgradeMax: (upgradeId) => {
    // Compra repetidamente em loop curto. Limita iterações por segurança.
    const HARD_LIMIT = 200;
    let bought = 0;
    while (bought < HARD_LIMIT) {
      const s = get();
      const u = s.upgrades.find((x) => x.id === upgradeId);
      if (!u) break;
      if (isUpgradeMaxed(u)) break;
      const cost = getUpgradeCost(u);
      if (s.ki < cost) break;
      // Reusa buyUpgrade para manter derive consistente.
      get().buyUpgrade(upgradeId);
      bought += 1;
    }
  },

  toggleAutoClick: () => {
    const s = get();
    if (!s.autoClickUnlocked) return;
    set({ autoClickEnabled: !s.autoClickEnabled });
  },

  transform: (formId) => {
    const state = get();
    const form = state.forms.find((f) => f.id === formId);
    if (!form) return;

    const unlockedForms = state.forms.map((f) =>
      f.id === formId ? { ...f, locked: false } : f
    );

    const derived = deriveStats({
      currentFormId: formId,
      forms: unlockedForms,
      upgrades: state.upgrades,
      activePassives: state.activePassives,
      auraFragments: state.auraFragments,
      activeTechniqueBuffs: state.activeTechniqueBuffs,
    });

    const formPassives = getPassivesForForm(formId);
    const alreadyChosen = state.chosenPassivesByForm[formId];
    const shouldPromptPassive = formPassives.length > 0 && !alreadyChosen;
    const cinematic = findFormCinematic(formId);
    const hasCinematic = !!cinematic;

    set((s) => ({
      currentFormId: formId,
      forms: unlockedForms,
      highestFormReached: pickHighestForm(state.highestFormReached, formId),
      showTransformationModal: false,
      pendingTransformFormId: null,
      // Se há cutscene, segura o PassiveChoiceModal até a cutscene encerrar.
      pendingFormCinematicId: hasCinematic ? formId : null,
      showPassiveChoiceModal: !hasCinematic && shouldPromptPassive,
      pendingPassiveFormId: shouldPromptPassive ? formId : null,
      formChangeNonce: s.formChangeNonce + 1,
      ...derived,
    }));

    get().triggerShake(1);
  },

  endFormCinematic: () => {
    const state = get();
    const formId = state.pendingFormCinematicId;
    if (!formId) return;
    const formPassives = getPassivesForForm(formId);
    const needsPassive =
      formPassives.length > 0 && !state.chosenPassivesByForm[formId];
    set({
      pendingFormCinematicId: null,
      showPassiveChoiceModal: needsPassive,
      pendingPassiveFormId: needsPassive ? formId : state.pendingPassiveFormId,
    });
  },

  startAscensionChallenge: (formId) => {
    const state = get();
    if (state.ascensionChallengeFormId) return; // já está em desafio
    if (!isAscensionRequirementMet(state, formId)) return;

    const form = state.forms.find((f) => f.id === formId);
    if (!form?.ascensionBoss) return;

    const boss = generateAscensionBoss(form, state.currentEnemy.tier);

    set({
      previousEnemyBeforeChallenge: state.currentEnemy,
      currentEnemy: boss,
      bossTimerStartedAt: Date.now(),
      ascensionChallengeFormId: formId,
      combo: 0, // reset visual de combo no início do desafio
      activeEnemyStatuses: [],
    });

    get().triggerShake(0.6);
    get().addFloatingText(
      `${form.ascensionBoss.name} apareceu!`,
      typeof window !== 'undefined' ? window.innerWidth / 2 - 100 : 200,
      140,
      { color: form.ascensionBoss.accent, size: 'lg' }
    );
  },

  getTechniqueAvailability: (techniqueId) => {
    const state = get();
    const technique = findTechnique(techniqueId);
    if (!technique) return null;

    const unlocked = isFormAtLeast(state.highestFormReached, technique.unlockFormId);
    const cooldownRemainingMs = Math.max(0, state.techniqueCooldowns[technique.id] ?? 0);
    const kiCost = getTechniqueKiCost(technique.id, state.currentEnemy.tier);
    const auraEssenceCost = technique.auraEssenceCost ?? 0;
    const hasKi = state.ki >= kiCost;
    const hasEssence = state.auraEssence >= auraEssenceCost;
    const hasResources = hasKi && hasEssence;

    const reason = !unlocked
      ? 'locked'
      : cooldownRemainingMs > 0
        ? 'cooldown'
        : !hasKi
          ? 'no_ki'
          : !hasEssence
            ? 'no_essence'
            : 'available';

    return {
      technique,
      unlocked,
      cooldownRemainingMs,
      kiCost,
      auraEssenceCost,
      hasResources,
      available: reason === 'available',
      reason,
    };
  },

  useTechnique: (techniqueId) => {
    const state = get();
    const availability = get().getTechniqueAvailability(techniqueId);
    if (!availability?.available) return;

    const { technique, kiCost, auraEssenceCost } = availability;
    const now = Date.now();
    const forge = calcForgeModifiers(state.auraForgeUpgrades);
    const effectiveCooldown = Math.max(
      500,
      Math.floor(technique.cooldownMs * (1 - forge.cooldownReduce)),
    );
    const setBaseUsage = () => {
      set((s) => ({
        ki: Math.max(0, s.ki - kiCost),
        auraEssence: Math.max(0, s.auraEssence - auraEssenceCost),
        techniqueCooldowns: {
          ...s.techniqueCooldowns,
          [technique.id]: effectiveCooldown,
        },
        lastTechniqueUsed: technique.id,
        lastTechniqueVisualKind: technique.visualKind,
        techniqueEventNonce: s.techniqueEventNonce + 1,
      }));
    };

    if (technique.effect.kind === 'instantDamage') {
      const beforeEnemyId = state.currentEnemy.id;
      const vsMiniBossMult =
        state.currentEnemy.kind === 'miniBoss' && technique.effect.bonusMultiplierVsMiniBoss
          ? technique.effect.bonusMultiplierVsMiniBoss
          : 1;
      const amount = Math.max(
        1,
        Math.floor(state.clickDamage * technique.effect.damageMultiplier * vsMiniBossMult),
      );
      setBaseUsage();
      get().damageEnemy(amount, { fromClick: true, isCrit: technique.id === 'explosao_de_aura' });

      const after = get();
      const defeated = after.currentEnemy.id !== beforeEnemyId;
      if (defeated && technique.effect.bonusKiOnDefeatMultiplier) {
        const bonus = Math.max(1, Math.floor(state.currentEnemy.kiReward * technique.effect.bonusKiOnDefeatMultiplier));
        set((s) => ({
          ki: s.ki + bonus,
          totalKiEarned: s.totalKiEarned + bonus,
        }));
        get().addFloatingText(
          `+${bonus} Ki bônus`,
          typeof window !== 'undefined' ? window.innerWidth / 2 - 40 : 220,
          190,
          { color: '#fde047', size: 'md' }
        );
      }

      get().addFloatingText(
        technique.name,
        typeof window !== 'undefined' ? window.innerWidth / 2 - 60 : 220,
        155,
        { color: technique.visualKind === 'ki_burst' ? '#67e8f9' : '#fde047', size: 'lg' }
      );
      get().triggerShake(technique.id === 'explosao_de_aura' ? 0.75 : 0.35);
      get().checkTransformations();
      return;
    }

    const buff: ActiveTechniqueBuff = {
      id: makeId(),
      techniqueId: technique.id,
      expiresAt: now + technique.effect.durationMs,
      buffs: technique.effect.buffs,
    };

    setBaseUsage();
    set((s) => {
      const nextBuffs = [
        ...s.activeTechniqueBuffs.filter((b) => b.techniqueId !== technique.id),
        buff,
      ];
      return {
        activeTechniqueBuffs: nextBuffs,
        ...deriveWithTechniqueBuffs(s, nextBuffs),
      };
    });

    get().addFloatingText(
      technique.name,
      typeof window !== 'undefined' ? window.innerWidth / 2 - 60 : 220,
      155,
      { color: technique.visualKind === 'limit_break' ? '#67e8f9' : '#a7f3d0', size: 'lg' }
    );
    get().triggerShake(technique.visualKind === 'limit_break' ? 0.8 : 0.25);
  },

  tickTechniqueCooldowns: (deltaMs) => {
    set((s) => {
      const next: Record<string, number> = {};
      for (const [id, remaining] of Object.entries(s.techniqueCooldowns)) {
        const value = Math.max(0, remaining - deltaMs);
        if (value > 0) next[id] = value;
      }
      return { techniqueCooldowns: next };
    });
  },

  expireTechniqueBuffs: () => {
    const state = get();
    const now = Date.now();
    const active = state.activeTechniqueBuffs.filter((b) => b.expiresAt > now);
    if (active.length === state.activeTechniqueBuffs.length) return;
    set({
      activeTechniqueBuffs: active,
      ...deriveWithTechniqueBuffs(state, active),
    });
  },

  choosePassive: (passiveId) => {
    const state = get();
    const passive = findPassive(passiveId);
    if (!passive) return;

    const formId = passive.formId;
    if (state.chosenPassivesByForm[formId]) {
      set({ showPassiveChoiceModal: false, pendingPassiveFormId: null });
      return;
    }

    const newActive = [...state.activePassives, passiveId];
    const newChosen: Partial<Record<FormId, string>> = {
      ...state.chosenPassivesByForm,
      [formId]: passiveId,
    };

    const derived = deriveStats({ ...state, activePassives: newActive });

    // Se o passivo afeta HP de inimigo (Pressão Espiritual), reaplica no atual.
    const updatedEnemy = applyPassiveToEnemy(
      // Importante: aplicar no maxHp original, não no HP atual remanescente.
      // Mas se já está em combate, manter proporção: simplesmente cap o HP atual.
      { ...state.currentEnemy },
      newActive
    );
    // Garante que hp atual não fique acima do novo maxHp
    const safeEnemy: Enemy = {
      ...updatedEnemy,
      hp: Math.min(state.currentEnemy.hp, updatedEnemy.maxHp),
    };

    set({
      activePassives: newActive,
      chosenPassivesByForm: newChosen,
      showPassiveChoiceModal: false,
      pendingPassiveFormId: null,
      currentEnemy: safeEnemy,
      ...derived,
    });

    get().addFloatingText(
      `${passive.icon} ${passive.name} ativado!`,
      typeof window !== 'undefined' ? window.innerWidth / 2 - 80 : 200,
      120,
      { color: passive.accent, size: 'lg' }
    );
  },

  closePassiveChoiceModal: () => {
    set({ showPassiveChoiceModal: false, pendingPassiveFormId: null });
  },

  checkTransformations: () => {
    const state = get();
    if (state.showTransformationModal) return;
    if (state.showPassiveChoiceModal) return;

    for (const form of state.forms) {
      if (!form.locked) continue;
      if (!form.unlockRequirement) continue;
      // Formas com chefão de transformação NÃO disparam modal automaticamente.
      // Elas só destravam ao vencer o ascensionBoss.
      if (form.requiresAscensionChallenge) continue;

      const req = form.unlockRequirement;
      const kiOk = req.totalKiEarned == null || state.totalKiEarned >= req.totalKiEarned;
      const enemyOk = req.enemiesDefeated == null || state.enemiesDefeated >= req.enemiesDefeated;

      const formIndex = state.forms.findIndex((f) => f.id === form.id);
      const prevForm = state.forms[formIndex - 1];
      const prevActive = prevForm && state.currentFormId === prevForm.id;

      if (kiOk && enemyOk && prevActive) {
        set({ showTransformationModal: true, pendingTransformFormId: form.id });
        return;
      }
    }
  },

  tick: () => {
    const now = Date.now();

    get().tickTechniqueCooldowns(1000);
    get().expireTechniqueBuffs();

    const refreshed = get();
    const mods = calcPassiveModifiers(refreshed.activePassives);
    const techniqueMods = calcTechniqueModifiers(refreshed.activeTechniqueBuffs);
    const comboResetMs = calcComboResetMs(BASE_COMBO_RESET_MS, mods, techniqueMods);

    if (refreshed.combo > 0 && now - refreshed.lastClickAt > comboResetMs) {
      set({ combo: 0 });
    }

    if (refreshed.kiPerSecond > 0) {
      set((s) => ({
        ki: s.ki + refreshed.kiPerSecond,
        totalKiEarned: s.totalKiEarned + refreshed.kiPerSecond,
      }));
    }

    if (refreshed.autoDamagePerSecond > 0) {
      get().damageEnemy(refreshed.autoDamagePerSecond);
    }

    const statusState = get();
    const activeStatuses = statusState.activeEnemyStatuses.filter((item) => item.expiresAt > now);
    if (activeStatuses.length !== statusState.activeEnemyStatuses.length) {
      set({ activeEnemyStatuses: activeStatuses });
    }
    const statusDamageEntries = activeStatuses.map((item) => ({
      ...item,
      totalDamage: item.damagePerSecond * item.stacks,
    }));
    const statusDamage = statusDamageEntries.reduce((sum, item) => sum + item.totalDamage, 0);
    if (statusDamage > 0) {
      get().damageEnemy(statusDamage, { ignoreForgeBossMult: true });
      const current = get();
      if (current.currentEnemy.id === statusState.currentEnemy.id) {
        const baseX = typeof window !== 'undefined' ? window.innerWidth * 0.18 + 70 : 220;
        for (const item of statusDamageEntries) {
          const meta = STATUS_DAMAGE_TEXT[item.kind];
          get().addFloatingText(
            `${meta.label} -${item.totalDamage}`,
            baseX,
            meta.y,
            { color: meta.color, size: 'sm' },
          );
        }
      }
    }

    // ---- Boss timer expiration -------------------------------
    const s2 = get();
    if (
      s2.currentEnemy.isBoss &&
      s2.bossTimerStartedAt != null &&
      now - s2.bossTimerStartedAt > getCurrentBossTimerMs(s2.currentEnemy)
    ) {
      const wasAscension = s2.currentEnemy.kind === 'ascensionBoss';

      if (wasAscension) {
        // Ascension boss escapou: restaura inimigo anterior, sem perder essência.
        let restoredEnemyState;
        if (s2.previousEnemyBeforeChallenge) {
          const restored = applyForgeToEnemy(
            applyPassiveToEnemy(s2.previousEnemyBeforeChallenge, s2.activePassives),
            s2.auraForgeUpgrades,
          );
          restoredEnemyState = {
            currentEnemy: restored,
            bossTimerStartedAt: restored.isBoss ? Date.now() : null,
          };
        } else {
          restoredEnemyState = spawnNextEnemy(s2.currentEnemy.tier, s2.activePassives, s2.auraForgeUpgrades);
        }
        set({
          ...restoredEnemyState,
          highestEnemyTierReached: Math.max(s2.highestEnemyTierReached, restoredEnemyState.currentEnemy.tier),
          activeEnemyStatuses: [],
          ascensionChallengeFormId: null,
          previousEnemyBeforeChallenge: null,
          ascensionBossEscapedAt: now,
        });
        get().addFloatingText(
          'O Guardião Azul resistiu à sua aura.',
          typeof window !== 'undefined' ? window.innerWidth / 2 - 140 : 180,
          160,
          { color: '#67e8f9', size: 'lg' }
        );
      } else {
        const next = spawnNextEnemy(s2.currentEnemy.tier, s2.activePassives, s2.auraForgeUpgrades);
        set({
          ...next,
          highestEnemyTierReached: Math.max(s2.highestEnemyTierReached, next.currentEnemy.tier),
          bossEscapedAt: now,
          activeEnemyStatuses: [],
        });
        get().addFloatingText(
          'O mini-chefão escapou…',
          typeof window !== 'undefined' ? window.innerWidth / 2 - 100 : 200,
          160,
          { color: '#94a3b8', size: 'lg' }
        );
      }
    }

    set((s) => ({
      floatingTexts: s.floatingTexts.filter((ft) => now - ft.createdAt < 1500),
    }));

    get().checkTransformations();
    get().saveGame();
  },

  addFloatingText: (text, x, y, opts) => {
    const ft: FloatingText = {
      id: makeId(),
      text,
      x,
      y,
      color: opts?.color ?? '#fbbf24',
      size: opts?.size ?? 'md',
      isCrit: opts?.isCrit,
      createdAt: Date.now(),
    };
    set((s) => {
      const next = [...s.floatingTexts, ft];
      const trimmed = next.length > MAX_FLOATING_TEXTS
        ? next.slice(next.length - MAX_FLOATING_TEXTS)
        : next;
      return { floatingTexts: trimmed };
    });
  },

  removeFloatingText: (id) => {
    set((s) => ({ floatingTexts: s.floatingTexts.filter((ft) => ft.id !== id) }));
  },

  closeTransformationModal: () => {
    set({ showTransformationModal: false, pendingTransformFormId: null });
  },

  triggerShake: (intensity = 0.5) => {
    set((s) => ({ shakeNonce: s.shakeNonce + 1, shakeIntensity: intensity }));
  },

  saveGame: () => {
    const state = get();
    saveToLocalStorage({
      version: 6,
      ki: state.ki,
      totalKiEarned: state.totalKiEarned,
      currentFormId: state.currentFormId,
      enemiesDefeated: state.enemiesDefeated,
      enemyTier: state.previousEnemyBeforeChallenge
        ? state.previousEnemyBeforeChallenge.tier
        : state.currentEnemy.tier,
      highestEnemyTierReached: state.highestEnemyTierReached,
      upgrades: state.upgrades.map((u) => ({ id: u.id, level: u.level })),
      bossesDefeated: state.bossesDefeated,
      maxCombo: state.maxCombo,
      activePassives: state.activePassives,
      chosenPassivesByForm: state.chosenPassivesByForm,
      auraEssence: state.auraEssence,
      highestFormReached: state.highestFormReached,
      auraFragments: state.auraFragments,
      totalPrestiges: state.totalPrestiges,
      lifetimeKiEarned: state.lifetimeKiEarned,
      bestFormReached: state.bestFormReached,
      bestRunKi: state.bestRunKi,
      prestigeHistory: state.prestigeHistory,
      auraForgeUpgrades: state.auraForgeUpgrades,
      autoClickUnlocked: state.autoClickUnlocked,
      autoClickEnabled: state.autoClickEnabled,
    });
  },

  loadGame: () => {
    const saved = loadFromLocalStorage();
    if (!saved) return;

    const upgrades = applyUpgradeLevels(INITIAL_UPGRADES, saved.upgrades);
    const highest = saved.highestFormReached ?? saved.currentFormId;
    const forms = FORMS.map((f) => {
      const highestIdx = FORMS.findIndex((ff) => ff.id === highest);
      const thisIdx = FORMS.findIndex((ff) => ff.id === f.id);
      return thisIdx <= highestIdx ? { ...f, locked: false } : f;
    });

    // Recompõe activePassives a partir do registro por forma (fonte da verdade).
    const recoveredActive: string[] = [];
    for (const formId of Object.keys(saved.chosenPassivesByForm) as FormId[]) {
      const id = saved.chosenPassivesByForm[formId];
      if (id && findPassive(id)) recoveredActive.push(id);
    }
    const activePassives =
      recoveredActive.length > 0 ? recoveredActive : (saved.activePassives ?? []);

    const enemy = applyForgeToEnemy(
      applyPassiveToEnemy(generateEnemy(saved.enemyTier), activePassives),
      saved.auraForgeUpgrades,
    );

    const derived = deriveStats({
      currentFormId: saved.currentFormId,
      forms,
      upgrades,
      activePassives,
      auraFragments: saved.auraFragments,
    });

    const formPassives = getPassivesForForm(saved.currentFormId);
    const needsPassive =
      formPassives.length > 0 && !saved.chosenPassivesByForm[saved.currentFormId];

    set({
      ki: saved.ki,
      totalKiEarned: saved.totalKiEarned,
      currentFormId: saved.currentFormId,
      enemiesDefeated: saved.enemiesDefeated,
      bossesDefeated: saved.bossesDefeated ?? 0,
      maxCombo: saved.maxCombo ?? 0,
      currentEnemy: enemy,
      activeEnemyStatuses: [],
      highestEnemyTierReached: Math.max(saved.highestEnemyTierReached, saved.enemyTier),
      bossTimerStartedAt: enemy.isBoss ? Date.now() : null,
      bossEscapedAt: 0,
      ascensionChallengeFormId: null,
      previousEnemyBeforeChallenge: null,
      ascensionBossEscapedAt: 0,
      highestFormReached: pickHighestForm(highest, saved.currentFormId),
      upgrades,
      forms,
      activePassives,
      chosenPassivesByForm: saved.chosenPassivesByForm ?? {},
      auraEssence: saved.auraEssence ?? 0,
      auraFragments: saved.auraFragments,
      totalPrestiges: saved.totalPrestiges,
      lifetimeKiEarned: saved.lifetimeKiEarned,
      bestFormReached: saved.bestFormReached,
      bestRunKi: saved.bestRunKi,
      prestigeHistory: saved.prestigeHistory,
      auraForgeUpgrades: saved.auraForgeUpgrades ?? {},
      pendingFormCinematicId: null,
      forgeSceneOpen: false,
      gamePauseStartedAt: null,
      autoClickUnlocked: saved.autoClickUnlocked === true,
      // Por segurança, ao recarregar voltamos para OFF (evita surpresa).
      autoClickEnabled: false,
      showPrestigeConfirm: false,
      prestigeCutsceneStage: null,
      pendingPrestigeFragments: 0,
      showPassiveChoiceModal: needsPassive,
      pendingPassiveFormId: needsPassive ? saved.currentFormId : null,
      techniqueCooldowns: {},
      activeTechniqueBuffs: [],
      lastTechniqueUsed: null,
      lastTechniqueVisualKind: null,
      techniqueEventNonce: 0,
      clickNonce: 0,
      critNonce: 0,
      miniBossDefeatNonce: 0,
      ascensionDefeatNonce: 0,
      formChangeNonce: 0,
      ...derived,
    });
  },

  resetGame: () => {
    clearLocalStorage();
    const upgrades = INITIAL_UPGRADES.map((u) => ({ ...u, level: 0 }));
    const forms = FORMS.map((f, i) => ({ ...f, locked: i > 0 }));
    const derived = deriveStats({
      currentFormId: 'mortal',
      forms,
      upgrades,
      activePassives: [],
      auraFragments: 0,
    });
    set({
      ki: 0,
      totalKiEarned: 0,
      currentFormId: 'mortal',
      forms,
      currentEnemy: generateEnemy(0),
      activeEnemyStatuses: [],
      enemiesDefeated: 0,
      bossesDefeated: 0,
      highestEnemyTierReached: 0,
      bossTimerStartedAt: null,
      bossEscapedAt: 0,
      activePassives: [],
      chosenPassivesByForm: {},
      showPassiveChoiceModal: false,
      pendingPassiveFormId: null,
      auraEssence: 0,
      ascensionChallengeFormId: null,
      previousEnemyBeforeChallenge: null,
      ascensionBossEscapedAt: 0,
      highestFormReached: 'mortal',
      auraFragments: 0,
      totalPrestiges: 0,
      lifetimeKiEarned: 0,
      bestFormReached: 'mortal',
      bestRunKi: 0,
      prestigeHistory: [],
      showPrestigeConfirm: false,
      prestigeCutsceneStage: null,
      pendingPrestigeFragments: 0,
      auraForgeUpgrades: {},
      pendingFormCinematicId: null,
      forgeSceneOpen: false,
      gamePauseStartedAt: null,
      autoClickUnlocked: false,
      autoClickEnabled: false,
      upgrades,
      combo: 0,
      maxCombo: 0,
      lastClickAt: 0,
      floatingTexts: [],
      showTransformationModal: false,
      pendingTransformFormId: null,
      shakeNonce: 0,
      shakeIntensity: 0,
      bossBannerAt: 0,
      upgradeFlashId: null,
      upgradeFlashAt: 0,
      techniqueCooldowns: {},
      activeTechniqueBuffs: [],
      lastTechniqueUsed: null,
      lastTechniqueVisualKind: null,
      techniqueEventNonce: 0,
      clickNonce: 0,
      critNonce: 0,
      miniBossDefeatNonce: 0,
      ascensionDefeatNonce: 0,
      formChangeNonce: 0,
      ...derived,
    });
  },

  // ---- Prestige (Phase 1.4) ---------------------------------

  openPrestigeConfirm: () => {
    const state = get();
    const reward = calculatePrestigeReward({
      totalKiEarned: state.totalKiEarned,
      bossesDefeated: state.bossesDefeated,
      auraEssence: state.auraEssence,
      highestFormReached: state.highestFormReached,
      highestEnemyTierReached: state.highestEnemyTierReached,
      totalPrestiges: state.totalPrestiges,
    });
    if (reward <= 0) return; // requisitos não cumpridos
    set({ showPrestigeConfirm: true, pendingPrestigeFragments: reward });
  },

  closePrestigeConfirm: () => {
    set({ showPrestigeConfirm: false });
  },

  // ---- Aura Forge (Phase 2.3.3) -----------------------------

  purchaseForgeUpgrade: (upgradeId: string) => {
    const state = get();
    const upgrade = findForgeUpgrade(upgradeId);
    if (!upgrade) return;

    // Bloqueia experimental sem condição cumprida
    if (upgrade.unlockCondition?.totalPrestiges != null) {
      if (state.totalPrestiges < upgrade.unlockCondition.totalPrestiges) return;
    }

    const currentLevel = state.auraForgeUpgrades[upgradeId] ?? 0;
    if (currentLevel >= upgrade.maxLevel) return;

    const cost = getForgeUpgradeCost(upgrade, currentLevel);
    if (state.auraFragments < cost) return;

    const nextLevels = {
      ...state.auraForgeUpgrades,
      [upgradeId]: currentLevel + 1,
    };

    // Efeito de unlock especial: marca flag no GameState.
    const unlockedAutoClick =
      upgrade.effect.type === 'unlockAutoClick'
        ? { autoClickUnlocked: true, autoClickRate: upgrade.effect.rate }
        : null;

    set({
      auraFragments: state.auraFragments - cost,
      auraForgeUpgrades: nextLevels,
      ...(unlockedAutoClick ?? {}),
    });

    // Persiste imediatamente.
    get().saveGame();
  },

  openForgeScene: () => {
    const state = get();
    if (state.forgeSceneOpen) return;
    set({
      forgeSceneOpen: true,
      gamePauseStartedAt: Date.now(),
    });
  },

  closeForgeScene: () => {
    const state = get();
    if (!state.forgeSceneOpen) return;
    const startedAt = state.gamePauseStartedAt;
    const pausedMs =
      startedAt != null ? Math.max(0, Date.now() - startedAt) : 0;

    const nextBossTimerStartedAt =
      state.bossTimerStartedAt != null
        ? state.bossTimerStartedAt + pausedMs
        : null;
    const nextLastClickAt =
      state.lastClickAt > 0 ? state.lastClickAt + pausedMs : state.lastClickAt;
    const nextBuffs = state.activeTechniqueBuffs.map((b) => ({
      ...b,
      expiresAt: b.expiresAt + pausedMs,
    }));
    const nextStatuses = state.activeEnemyStatuses.map((s) => ({
      ...s,
      expiresAt: s.expiresAt + pausedMs,
    }));

    set({
      forgeSceneOpen: false,
      gamePauseStartedAt: null,
      bossTimerStartedAt: nextBossTimerStartedAt,
      lastClickAt: nextLastClickAt,
      activeTechniqueBuffs: nextBuffs,
      activeEnemyStatuses: nextStatuses,
    });
  },

  startPrestigeCutscene: () => {
    const state = get();
    if (state.prestigeCutsceneStage) return; // já em cutscene
    const reward = calculatePrestigeReward({
      totalKiEarned: state.totalKiEarned,
      bossesDefeated: state.bossesDefeated,
      auraEssence: state.auraEssence,
      highestFormReached: state.highestFormReached,
      highestEnemyTierReached: state.highestEnemyTierReached,
      totalPrestiges: state.totalPrestiges,
    });
    if (reward <= 0) return;
    set({
      showPrestigeConfirm: false,
      prestigeCutsceneStage: 'concentrate',
      pendingPrestigeFragments: reward,
    });
    get().triggerShake(0.4);
  },

  setPrestigeCutsceneStage: (stage) => {
    set({ prestigeCutsceneStage: stage });
    if (stage === null) {
      set({ pendingPrestigeFragments: 0 });
    }
  },

  applyPrestigeReset: () => {
    const state = get();
    const reward = state.pendingPrestigeFragments;
    if (reward <= 0) return;

    const newFragments = state.auraFragments + reward;
    const newTotalPrestiges = state.totalPrestiges + 1;
    const runKi = state.totalKiEarned;
    const newLifetimeKi = state.lifetimeKiEarned + runKi;
    const newBestRunKi = Math.max(state.bestRunKi, runKi);
    const newBestForm = pickHighestForm(state.bestFormReached, state.highestFormReached);

    const entry = {
      at: Date.now(),
      fragmentsEarned: reward,
      totalKiAtPrestige: runKi,
      formReached: state.highestFormReached,
    };
    const history = [...state.prestigeHistory, entry].slice(-PRESTIGE_HISTORY_LIMIT);

    // Reset da run
    const upgrades = INITIAL_UPGRADES.map((u) => ({ ...u, level: 0 }));
    const forms = FORMS.map((f, i) => ({ ...f, locked: i > 0 }));
    const derived = deriveStats({
      currentFormId: 'mortal',
      forms,
      upgrades,
      activePassives: [],
      auraFragments: newFragments,
    });

    // Forja: Ki inicial pós-prestígio + HP reduce no inimigo de t0.
    const forge = calcForgeModifiers(state.auraForgeUpgrades);
    const initialKi = forge.initialKi;
    const initialEnemy = applyForgeToEnemy(generateEnemy(0), state.auraForgeUpgrades);

    set({
      // Run reset
      ki: initialKi,
      totalKiEarned: 0,
      currentFormId: 'mortal',
      forms,
      upgrades,
      currentEnemy: initialEnemy,
      activeEnemyStatuses: [],
      enemiesDefeated: 0,
      bossesDefeated: 0,
      highestEnemyTierReached: 0,
      bossTimerStartedAt: null,
      bossEscapedAt: 0,
      activePassives: [],
      chosenPassivesByForm: {},
      showPassiveChoiceModal: false,
      pendingPassiveFormId: null,
      pendingFormCinematicId: null,
      auraEssence: 0,
      ascensionChallengeFormId: null,
      previousEnemyBeforeChallenge: null,
      ascensionBossEscapedAt: 0,
      highestFormReached: 'mortal',
      combo: 0,
      lastClickAt: 0,
      showTransformationModal: false,
      pendingTransformFormId: null,
      bossBannerAt: 0,
      upgradeFlashId: null,
      upgradeFlashAt: 0,
      techniqueCooldowns: {},
      activeTechniqueBuffs: [],
      lastTechniqueUsed: null,
      lastTechniqueVisualKind: null,
      techniqueEventNonce: 0,
      clickNonce: 0,
      critNonce: 0,
      miniBossDefeatNonce: 0,
      ascensionDefeatNonce: 0,
      formChangeNonce: 0,
      // Permanente (Forja é preservada)
      auraFragments: newFragments,
      totalPrestiges: newTotalPrestiges,
      lifetimeKiEarned: newLifetimeKi,
      bestFormReached: newBestForm,
      bestRunKi: newBestRunKi,
      prestigeHistory: history,
      // maxCombo permanece (recorde)
      ...derived,
    });

    // Persiste imediatamente o estado pós-prestígio.
    get().saveGame();
  },
}));
