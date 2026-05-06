import type { FormId, PrestigeHistoryEntry, Upgrade } from '@/types/game';

// v1 → MVP / Fase 1.1
// v2 → Fase 1.2 (passivos, essência)
// v3 → Fase 1.3 (highestFormReached, ascensão)
// v4 → Fase 1.4 (prestígio, fragmentos)
// v5 → Fase 2.3.3 (Forja da Aura)
// v6 → Fase 2.3.4 (Auto Click — Mente Autônoma)
const SAVE_KEY_V1 = 'aura_break_save_v1';
const SAVE_KEY_V2 = 'aura_break_save_v2';
const SAVE_KEY_V3 = 'aura_break_save_v3';
const SAVE_KEY_V4 = 'aura_break_save_v4';
const SAVE_KEY_V5 = 'aura_break_save_v5';
const SAVE_KEY_V6 = 'aura_break_save_v6';

export interface SaveDataV6 {
  version: 6;
  ki: number;
  totalKiEarned: number;
  currentFormId: FormId;
  enemiesDefeated: number;
  enemyTier: number;
  highestEnemyTierReached: number;
  upgrades: Array<{ id: string; level: number }>;
  bossesDefeated: number;
  maxCombo: number;
  activePassives: string[];
  chosenPassivesByForm: Partial<Record<FormId, string>>;
  auraEssence: number;
  highestFormReached: FormId;
  // Phase 1.4
  auraFragments: number;
  totalPrestiges: number;
  lifetimeKiEarned: number;
  bestFormReached: FormId;
  bestRunKi: number;
  prestigeHistory: PrestigeHistoryEntry[];
  // Phase 2.3.3
  auraForgeUpgrades: Record<string, number>;
  // Phase 2.3.4
  autoClickUnlocked: boolean;
  autoClickEnabled: boolean;
}

/** Alias da versão atual usada externamente. */
export type SaveData = SaveDataV6;

/** @deprecated mantido apenas para tipagem das migrações. */
interface SaveDataV5Shape {
  version?: number;
  ki: number;
  totalKiEarned: number;
  currentFormId: FormId;
  enemiesDefeated: number;
  enemyTier: number;
  upgrades: Array<{ id: string; level: number }>;
  bossesDefeated?: number;
  maxCombo?: number;
  activePassives?: string[];
  chosenPassivesByForm?: Partial<Record<FormId, string>>;
  auraEssence?: number;
  highestFormReached?: FormId;
  auraFragments?: number;
  totalPrestiges?: number;
  lifetimeKiEarned?: number;
  bestFormReached?: FormId;
  bestRunKi?: number;
  prestigeHistory?: PrestigeHistoryEntry[];
  auraForgeUpgrades?: Record<string, number>;
}

/** @deprecated mantido apenas para tipagem das migrações. */
interface SaveDataV4Shape {
  version?: number;
  ki: number;
  totalKiEarned: number;
  currentFormId: FormId;
  enemiesDefeated: number;
  enemyTier: number;
  upgrades: Array<{ id: string; level: number }>;
  bossesDefeated?: number;
  maxCombo?: number;
  activePassives?: string[];
  chosenPassivesByForm?: Partial<Record<FormId, string>>;
  auraEssence?: number;
  highestFormReached?: FormId;
  auraFragments?: number;
  totalPrestiges?: number;
  lifetimeKiEarned?: number;
  bestFormReached?: FormId;
  bestRunKi?: number;
  prestigeHistory?: PrestigeHistoryEntry[];
}

interface SaveDataV3Shape {
  version?: number;
  ki: number;
  totalKiEarned: number;
  currentFormId: FormId;
  enemiesDefeated: number;
  enemyTier: number;
  upgrades: Array<{ id: string; level: number }>;
  bossesDefeated?: number;
  maxCombo?: number;
  activePassives?: string[];
  chosenPassivesByForm?: Partial<Record<FormId, string>>;
  auraEssence?: number;
  highestFormReached?: FormId;
}

interface SaveDataV2Shape {
  ki: number;
  totalKiEarned: number;
  currentFormId: FormId;
  enemiesDefeated: number;
  enemyTier: number;
  upgrades: Array<{ id: string; level: number }>;
  bossesDefeated?: number;
  maxCombo?: number;
  activePassives?: string[];
  chosenPassivesByForm?: Partial<Record<FormId, string>>;
  auraEssence?: number;
  version?: number;
}

interface SaveDataV1Shape {
  ki: number;
  totalKiEarned: number;
  currentFormId: FormId;
  enemiesDefeated: number;
  enemyTier: number;
  upgrades: Array<{ id: string; level: number }>;
  bossesDefeated?: number;
  maxCombo?: number;
}

const FORM_ORDER: FormId[] = [
  'mortal',
  'desperto',
  'ascendente_azul',
  'aura_divina',
  'reflexo_prateado',
];

function pickHighest(a: FormId, b: FormId): FormId {
  return FORM_ORDER.indexOf(a) >= FORM_ORDER.indexOf(b) ? a : b;
}

export function saveToLocalStorage(data: SaveDataV6): void {
  try {
    localStorage.setItem(SAVE_KEY_V6, JSON.stringify(data));
  } catch {
    // ignore
  }
}

function isValidBase(p: {
  ki?: unknown;
  totalKiEarned?: unknown;
  currentFormId?: unknown;
  upgrades?: unknown;
}): boolean {
  return (
    typeof p.ki === 'number' &&
    typeof p.totalKiEarned === 'number' &&
    typeof p.currentFormId === 'string' &&
    Array.isArray(p.upgrades)
  );
}

function migrateV3ToV4(v3: SaveDataV3Shape): SaveDataV4Shape {
  const currentFormId = v3.currentFormId;
  const highest = v3.highestFormReached ?? currentFormId;
  return {
    version: 4,
    ki: v3.ki,
    totalKiEarned: v3.totalKiEarned,
    currentFormId,
    enemiesDefeated: v3.enemiesDefeated ?? 0,
    enemyTier: v3.enemyTier ?? 0,
    upgrades: v3.upgrades,
    bossesDefeated: v3.bossesDefeated ?? 0,
    maxCombo: v3.maxCombo ?? 0,
    activePassives: Array.isArray(v3.activePassives) ? v3.activePassives : [],
    chosenPassivesByForm:
      v3.chosenPassivesByForm && typeof v3.chosenPassivesByForm === 'object'
        ? v3.chosenPassivesByForm
        : {},
    auraEssence: typeof v3.auraEssence === 'number' ? v3.auraEssence : 0,
    highestFormReached: pickHighest(currentFormId, highest),
    auraFragments: 0,
    totalPrestiges: 0,
    lifetimeKiEarned: v3.totalKiEarned,
    bestFormReached: pickHighest(currentFormId, highest),
    bestRunKi: v3.totalKiEarned,
    prestigeHistory: [],
  };
}

function sanitizeForgeUpgrades(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.floor(v);
    }
  }
  return out;
}

function migrateV4ToV5(v4: SaveDataV4Shape): SaveDataV5Shape {
  const currentFormId = v4.currentFormId;
  const highest = v4.highestFormReached ?? currentFormId;
  const best = v4.bestFormReached ?? highest;
  return {
    version: 5,
    ki: v4.ki,
    totalKiEarned: v4.totalKiEarned,
    currentFormId,
    enemiesDefeated: v4.enemiesDefeated ?? 0,
    enemyTier: v4.enemyTier ?? 0,
    upgrades: v4.upgrades,
    bossesDefeated: v4.bossesDefeated ?? 0,
    maxCombo: v4.maxCombo ?? 0,
    activePassives: Array.isArray(v4.activePassives) ? v4.activePassives : [],
    chosenPassivesByForm:
      v4.chosenPassivesByForm && typeof v4.chosenPassivesByForm === 'object'
        ? v4.chosenPassivesByForm
        : {},
    auraEssence: typeof v4.auraEssence === 'number' ? v4.auraEssence : 0,
    highestFormReached: pickHighest(currentFormId, highest),
    auraFragments:
      typeof v4.auraFragments === 'number' && v4.auraFragments >= 0
        ? Math.floor(v4.auraFragments)
        : 0,
    totalPrestiges:
      typeof v4.totalPrestiges === 'number' && v4.totalPrestiges >= 0
        ? Math.floor(v4.totalPrestiges)
        : 0,
    lifetimeKiEarned:
      typeof v4.lifetimeKiEarned === 'number' ? v4.lifetimeKiEarned : v4.totalKiEarned,
    bestFormReached: pickHighest(highest, best),
    bestRunKi:
      typeof v4.bestRunKi === 'number' ? v4.bestRunKi : v4.totalKiEarned,
    prestigeHistory: Array.isArray(v4.prestigeHistory) ? v4.prestigeHistory : [],
    auraForgeUpgrades: {},
  };
}

function migrateV5ToV6(v5: SaveDataV5Shape): SaveDataV6 {
  const currentFormId = v5.currentFormId;
  const highest = (v5.highestFormReached as FormId | undefined) ?? currentFormId;
  const best = (v5.bestFormReached as FormId | undefined) ?? highest;
  return {
    version: 6,
    ki: v5.ki,
    totalKiEarned: v5.totalKiEarned,
    currentFormId,
    enemiesDefeated: v5.enemiesDefeated ?? 0,
    enemyTier: v5.enemyTier ?? 0,
    highestEnemyTierReached: v5.enemyTier ?? 0,
    upgrades: v5.upgrades,
    bossesDefeated: v5.bossesDefeated ?? 0,
    maxCombo: v5.maxCombo ?? 0,
    activePassives: Array.isArray(v5.activePassives) ? v5.activePassives : [],
    chosenPassivesByForm:
      v5.chosenPassivesByForm && typeof v5.chosenPassivesByForm === 'object'
        ? v5.chosenPassivesByForm
        : {},
    auraEssence: typeof v5.auraEssence === 'number' ? v5.auraEssence : 0,
    highestFormReached: pickHighest(currentFormId, highest),
    auraFragments:
      typeof v5.auraFragments === 'number' && v5.auraFragments >= 0
        ? Math.floor(v5.auraFragments)
        : 0,
    totalPrestiges:
      typeof v5.totalPrestiges === 'number' && v5.totalPrestiges >= 0
        ? Math.floor(v5.totalPrestiges)
        : 0,
    lifetimeKiEarned:
      typeof v5.lifetimeKiEarned === 'number' ? v5.lifetimeKiEarned : v5.totalKiEarned,
    bestFormReached: pickHighest(highest, best),
    bestRunKi: typeof v5.bestRunKi === 'number' ? v5.bestRunKi : v5.totalKiEarned,
    prestigeHistory: Array.isArray(v5.prestigeHistory) ? v5.prestigeHistory : [],
    auraForgeUpgrades: sanitizeForgeUpgrades(v5.auraForgeUpgrades),
    // Defaults seguros — auto click só acontece após compra explícita.
    autoClickUnlocked: false,
    autoClickEnabled: false,
  };
}

function migrateV2ToV3(v2: SaveDataV2Shape): SaveDataV3Shape {
  return {
    version: 3,
    ki: v2.ki,
    totalKiEarned: v2.totalKiEarned,
    currentFormId: v2.currentFormId,
    enemiesDefeated: v2.enemiesDefeated ?? 0,
    enemyTier: v2.enemyTier ?? 0,
    upgrades: v2.upgrades,
    bossesDefeated: v2.bossesDefeated ?? 0,
    maxCombo: v2.maxCombo ?? 0,
    activePassives: Array.isArray(v2.activePassives) ? v2.activePassives : [],
    chosenPassivesByForm:
      v2.chosenPassivesByForm && typeof v2.chosenPassivesByForm === 'object'
        ? v2.chosenPassivesByForm
        : {},
    auraEssence: typeof v2.auraEssence === 'number' ? v2.auraEssence : 0,
    highestFormReached: v2.currentFormId,
  };
}

function migrateV1ToV2(v1: SaveDataV1Shape): SaveDataV2Shape {
  return {
    ki: v1.ki,
    totalKiEarned: v1.totalKiEarned,
    currentFormId: v1.currentFormId,
    enemiesDefeated: v1.enemiesDefeated ?? 0,
    enemyTier: v1.enemyTier ?? 0,
    upgrades: v1.upgrades,
    bossesDefeated: v1.bossesDefeated ?? 0,
    maxCombo: v1.maxCombo ?? 0,
    activePassives: [],
    chosenPassivesByForm: {},
    auraEssence: 0,
    version: 2,
  };
}

function sanitizePrestigeHistory(raw: unknown): PrestigeHistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: PrestigeHistoryEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Partial<PrestigeHistoryEntry>;
    if (
      typeof e.at === 'number' &&
      typeof e.fragmentsEarned === 'number' &&
      typeof e.totalKiAtPrestige === 'number' &&
      typeof e.formReached === 'string'
    ) {
      out.push({
        at: e.at,
        fragmentsEarned: e.fragmentsEarned,
        totalKiAtPrestige: e.totalKiAtPrestige,
        formReached: e.formReached as FormId,
      });
    }
  }
  return out.slice(-10);
}

export function loadFromLocalStorage(): SaveDataV6 | null {
  try {
    // ---- v6 ----
    const rawV6 = localStorage.getItem(SAVE_KEY_V6);
    if (rawV6) {
      const parsed = JSON.parse(rawV6) as Partial<SaveDataV6>;
      if (!isValidBase(parsed)) return null;
      const currentFormId = parsed.currentFormId!;
      const highest = (parsed.highestFormReached as FormId | undefined) ?? currentFormId;
      const best = (parsed.bestFormReached as FormId | undefined) ?? highest;
      return {
        version: 6,
        ki: parsed.ki!,
        totalKiEarned: parsed.totalKiEarned!,
        currentFormId,
        enemiesDefeated: parsed.enemiesDefeated ?? 0,
        enemyTier: parsed.enemyTier ?? 0,
        highestEnemyTierReached:
          typeof parsed.highestEnemyTierReached === 'number'
            ? Math.max(0, Math.floor(parsed.highestEnemyTierReached))
            : parsed.enemyTier ?? 0,
        upgrades: parsed.upgrades!,
        bossesDefeated: parsed.bossesDefeated ?? 0,
        maxCombo: parsed.maxCombo ?? 0,
        activePassives: Array.isArray(parsed.activePassives) ? parsed.activePassives : [],
        chosenPassivesByForm:
          parsed.chosenPassivesByForm && typeof parsed.chosenPassivesByForm === 'object'
            ? parsed.chosenPassivesByForm
            : {},
        auraEssence: typeof parsed.auraEssence === 'number' ? parsed.auraEssence : 0,
        highestFormReached: pickHighest(currentFormId, highest),
        auraFragments:
          typeof parsed.auraFragments === 'number' && parsed.auraFragments >= 0
            ? Math.floor(parsed.auraFragments)
            : 0,
        totalPrestiges:
          typeof parsed.totalPrestiges === 'number' && parsed.totalPrestiges >= 0
            ? Math.floor(parsed.totalPrestiges)
            : 0,
        lifetimeKiEarned:
          typeof parsed.lifetimeKiEarned === 'number'
            ? parsed.lifetimeKiEarned
            : parsed.totalKiEarned!,
        bestFormReached: pickHighest(highest, best),
        bestRunKi:
          typeof parsed.bestRunKi === 'number' ? parsed.bestRunKi : parsed.totalKiEarned!,
        prestigeHistory: sanitizePrestigeHistory(parsed.prestigeHistory),
        auraForgeUpgrades: sanitizeForgeUpgrades(parsed.auraForgeUpgrades),
        autoClickUnlocked: parsed.autoClickUnlocked === true,
        // Por segurança, voltamos OFF ao recarregar para evitar surpresa após hard-refresh.
        autoClickEnabled: false,
      };
    }

    // ---- v5 → v6 ----
    const rawV5 = localStorage.getItem(SAVE_KEY_V5);
    if (rawV5) {
      const parsed = JSON.parse(rawV5) as Partial<SaveDataV5Shape>;
      if (!isValidBase(parsed)) return null;
      const v6 = migrateV5ToV6(parsed as SaveDataV5Shape);
      saveToLocalStorage(v6);
      return v6;
    }

    // ---- v4 → v6 ----
    const rawV4 = localStorage.getItem(SAVE_KEY_V4);
    if (rawV4) {
      const parsed = JSON.parse(rawV4) as Partial<SaveDataV4Shape>;
      if (!isValidBase(parsed)) return null;
      const v5 = migrateV4ToV5(parsed as SaveDataV4Shape);
      const v6 = migrateV5ToV6(v5);
      saveToLocalStorage(v6);
      return v6;
    }

    // ---- v3 → v6 ----
    const rawV3 = localStorage.getItem(SAVE_KEY_V3);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<SaveDataV3Shape>;
      if (!isValidBase(parsed)) return null;
      const v4 = migrateV3ToV4(parsed as SaveDataV3Shape);
      const v5 = migrateV4ToV5(v4);
      const v6 = migrateV5ToV6(v5);
      saveToLocalStorage(v6);
      return v6;
    }

    // ---- v2 → v6 ----
    const rawV2 = localStorage.getItem(SAVE_KEY_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<SaveDataV2Shape>;
      if (!isValidBase(parsed)) return null;
      const v3 = migrateV2ToV3(parsed as SaveDataV2Shape);
      const v4 = migrateV3ToV4(v3);
      const v5 = migrateV4ToV5(v4);
      const v6 = migrateV5ToV6(v5);
      saveToLocalStorage(v6);
      return v6;
    }

    // ---- v1 → v6 ----
    const rawV1 = localStorage.getItem(SAVE_KEY_V1);
    if (!rawV1) return null;
    const parsedV1 = JSON.parse(rawV1) as Partial<SaveDataV1Shape>;
    if (!isValidBase(parsedV1)) return null;
    const v2 = migrateV1ToV2(parsedV1 as SaveDataV1Shape);
    const v3 = migrateV2ToV3(v2);
    const v4 = migrateV3ToV4(v3);
    const v5 = migrateV4ToV5(v4);
    const v6 = migrateV5ToV6(v5);
    saveToLocalStorage(v6);
    return v6;
  } catch {
    return null;
  }
}

export function clearLocalStorage(): void {
  try {
    localStorage.removeItem(SAVE_KEY_V1);
    localStorage.removeItem(SAVE_KEY_V2);
    localStorage.removeItem(SAVE_KEY_V3);
    localStorage.removeItem(SAVE_KEY_V4);
    localStorage.removeItem(SAVE_KEY_V5);
    localStorage.removeItem(SAVE_KEY_V6);
  } catch {
    // ignore
  }
}

export function applyUpgradeLevels(
  upgrades: Upgrade[],
  saved: Array<{ id: string; level: number }>
): Upgrade[] {
  return upgrades.map((u) => {
    const s = saved.find((s) => s.id === u.id);
    return s ? { ...u, level: s.level } : u;
  });
}

export { pickHighest as pickHighestForm };
