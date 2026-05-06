// ============================================================
// AURA BREAK: O Ascendente — Type Definitions
// ============================================================

export type FormId =
  | 'mortal'
  | 'desperto'
  | 'ascendente_azul'
  | 'aura_divina'
  | 'reflexo_prateado';

export interface Form {
  id: FormId;
  name: string;
  description: string;
  auraColor: string;          // Tailwind gradient classes for the outer aura
  auraGlow: string;           // hex color used on glows / shadows
  particleColor: string;      // accent color for sparks/particles
  multiplier: number;
  unlockRequirement?: {
    totalKiEarned?: number;
    enemiesDefeated?: number;
    bossesDefeated?: number;
    auraEssence?: number;
    previousFormId?: FormId;
  };
  /** Se true, requer derrotar o ascensionBoss antes de transformar. */
  requiresAscensionChallenge?: boolean;
  /** Configuração do Chefão de Transformação dessa forma. */
  ascensionBoss?: {
    name: string;
    subtitle: string;
    /** Multiplicador sobre HP base de mini-boss. */
    hpMultiplier: number;
    /** Multiplicador sobre Ki reward base de mini-boss. */
    kiRewardMultiplier: number;
    timerMs: number;
    accent: string;     // hex
    icon: string;       // emoji
  };
  locked: boolean;
}

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  level: number;
  baseCost: number;
  costMultiplier: number;
  effect: UpgradeEffect;
  maxLevel?: number;
}

export type UpgradeEffect =
  | { type: 'kiPerClick';           value: number }
  | { type: 'kiPerSecond';          value: number }
  | { type: 'clickDamage';          value: number }
  | { type: 'autoDamagePerSecond';  value: number }
  | { type: 'elementalDamage';      value: number }
  | { type: 'comboBonusMultiplier'; value: number }
  | { type: 'critChance';           value: number }; // 0..1 added per level

// ---------------------------------------------------------------
// Passives — Phase 1.2
// ---------------------------------------------------------------
export type PassiveFocus = 'ativo' | 'idle' | 'batalha';

export type PassiveEffect =
  | { type: 'kiPerClickMult';        value: number } // multiplicador (0.2 = +20%)
  | { type: 'kiPerSecondMult';       value: number }
  | { type: 'clickDamageMult';       value: number }
  | { type: 'autoDamageMult';        value: number }
  | { type: 'critChanceAdd';         value: number } // soma direta em 0..1
  | { type: 'critMultiplierAdd';     value: number } // soma direta no multiplicador crit
  | { type: 'comboWindowMult';       value: number } // 0.75 = +75% na janela (2s -> 3.5s)
  | { type: 'enemyHpReduce';         value: number };// 0.12 = -12% HP inicial em normais

export interface Passive {
  id: string;
  name: string;
  description: string;
  focus: PassiveFocus;
  formId: FormId;
  icon: string;            // emoji simples
  accent: string;          // hex
  effects: PassiveEffect[];
}

export type EnemyKind = 'normal' | 'miniBoss' | 'ascensionBoss';

export interface Enemy {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  kiReward: number;
  tier: number;
  /** True para miniBoss e ascensionBoss. Mantido por compat. */
  isBoss: boolean;
  /** Tipo do inimigo. Default 'normal'. */
  kind: EnemyKind;
  /** Para ascensionBoss: forma a desbloquear ao vencer. */
  unlockFormId?: FormId;
  /** Override de timer (ms). Se ausente, usa BOSS_TIMER_MS. */
  timerMs?: number;
  /** Subtítulo cinematográfico (ascensionBoss). */
  subtitle?: string;
  /** Cor de destaque para a UI. */
  accent?: string;
  /** Emoji para o avatar. */
  icon?: string;
}

export interface FloatingText {
  id: string;
  text: string;
  x: number;
  y: number;
  color: string;
  createdAt: number;
  size?: 'sm' | 'md' | 'lg';
  isCrit?: boolean;
}

// ---------------------------------------------------------------
// Prestige — Phase 1.4
// ---------------------------------------------------------------
export type PrestigeCutsceneStage =
  | 'concentrate'
  | 'flash'
  | 'rewind'
  | 'banner';

export interface PrestigeHistoryEntry {
  at: number;                  // timestamp
  fragmentsEarned: number;
  totalKiAtPrestige: number;
  formReached: FormId;
}

export type EnemyStatusKind = 'bleed' | 'burn';

// ---------------------------------------------------------------
// Aura Forge — Phase 2.3.3
// Upgrades permanentes comprados com Fragmentos de Aura.
// ---------------------------------------------------------------
export type ForgeCategory =
  | 'combate'
  | 'economia'
  | 'recursos'
  | 'tecnicas'
  | 'experimental';

export type ForgeEffect =
  | { type: 'initialKi';        valuePerLevel: number }
  | { type: 'bossDamageMult';   valuePerLevel: number } // +8% per level
  | { type: 'bossTimerExtend';  miniBossMs: number; ascensionMs: number }
  | { type: 'essenceChanceAdd'; valuePerLevel: number }
  | { type: 'cooldownReduce';   valuePerLevel: number; cap: number } // 0..1
  | { type: 'enemyHpReduce';    valuePerLevel: number; cap: number }
  | { type: 'unlockStatusEffect'; status: EnemyStatusKind }
  | { type: 'unlockAutoClick';  rate: number } // mid-game automation unlock (maxLevel 1)
  | { type: 'noop' };

/** Tag mostrada no AuraForgePanel para indicar quando vale a pena. */
export type ForgeTag = 'Boss' | 'Farm' | 'Técnica' | 'Run inicial' | 'Experimental' | 'Automação';

export interface AuraForgeUpgrade {
  id: string;
  name: string;
  description: string;
  category: ForgeCategory;
  icon: string;
  baseCost: number;
  costGrowth: number;
  maxLevel: number;
  effect: ForgeEffect;
  experimental?: boolean;
  unlockCondition?: {
    totalPrestiges?: number;
    auraFragmentsLifetime?: number;
  };
}

// ---------------------------------------------------------------
// Techniques — Phase 2.1
// ---------------------------------------------------------------
export type TechniqueVisualKind =
  | 'ki_burst'
  | 'aura_explosion'
  | 'meditation'
  | 'limit_break';

export interface TechniqueBuffModifiers {
  kiPerSecondMult?: number;
  clickDamageMult?: number;
  autoDamageMult?: number;
  critChanceAdd?: number;
  critMultiplierAdd?: number;
  comboWindowMult?: number;
  auraIntensityMult?: number;
}

export type TechniqueEffect =
  | {
      kind: 'instantDamage';
      damageMultiplier: number;
      bonusKiOnDefeatMultiplier?: number;
      /** Multiplicador extra aplicado quando o alvo é mini-chefão. */
      bonusMultiplierVsMiniBoss?: number;
    }
  | {
      kind: 'timedBuff';
      durationMs: number;
      buffs: TechniqueBuffModifiers;
    };

export interface Technique {
  id: string;
  name: string;
  description: string;
  unlockFormId: FormId;
  cooldownMs: number;
  kiCost?: number;
  kiCostPerEnemyTier?: number;
  auraEssenceCost?: number;
  effect: TechniqueEffect;
  visualKind: TechniqueVisualKind;
  icon: string;
  level?: number;
}

export interface ActiveTechniqueBuff {
  id: string;
  techniqueId: string;
  expiresAt: number;
  buffs: TechniqueBuffModifiers;
}

export interface ActiveEnemyStatus {
  kind: EnemyStatusKind;
  expiresAt: number;
  damagePerSecond: number;
  stacks: number;
  maxStacks: number;
}

export interface TechniqueAvailability {
  technique: Technique;
  unlocked: boolean;
  cooldownRemainingMs: number;
  kiCost: number;
  auraEssenceCost: number;
  hasResources: boolean;
  available: boolean;
  reason: 'available' | 'locked' | 'cooldown' | 'no_ki' | 'no_essence';
}

// ---------------------------------------------------------------
// Zustand store shape
// ---------------------------------------------------------------
export interface GameState {
  // Resources
  ki: number;
  totalKiEarned: number;

  // Derived stats
  kiPerClick: number;
  kiPerSecond: number;
  clickDamage: number;
  autoDamagePerSecond: number;
  elementalDamage: number;
  critChance: number;     // 0..1
  critMultiplier: number;

  // Forms
  currentFormId: FormId;
  forms: Form[];

  // Enemy
  currentEnemy: Enemy;
  activeEnemyStatuses: ActiveEnemyStatus[];
  enemiesDefeated: number;
  bossesDefeated: number;
  highestEnemyTierReached: number;

  // Boss timer (Phase 1.2). NÃO persistido — ao recarregar reinicia.
  bossTimerStartedAt: number | null;
  bossEscapedAt: number;       // timestamp; UI banner se recente

  // Passives (Phase 1.2)
  activePassives: string[];                       // ids dos passivos atualmente ativos
  chosenPassivesByForm: Partial<Record<FormId, string>>; // forma → passive id escolhido
  showPassiveChoiceModal: boolean;
  pendingPassiveFormId: FormId | null;

  // Recursos especiais
  auraEssence: number;

  // Prestige (Phase 1.4)
  auraFragments: number;
  totalPrestiges: number;
  lifetimeKiEarned: number;
  bestFormReached: FormId;
  bestRunKi: number;
  prestigeHistory: PrestigeHistoryEntry[];
  /** Modal de confirmação aberto. */
  showPrestigeConfirm: boolean;
  /** Estágio atual da cutscene; null = nenhuma em curso. */
  prestigeCutsceneStage: PrestigeCutsceneStage | null;
  /** Recompensa pré-calculada exibida no banner final da cutscene. */
  pendingPrestigeFragments: number;

  // Aura Forge (Phase 2.3.3)
  /** Níveis comprados de cada upgrade da Forja. */
  auraForgeUpgrades: Record<string, number>;
  /** Cinemática de transformação em curso (entre TransformationModal e PassiveChoiceModal). */
  pendingFormCinematicId: FormId | null;

  // Forge Scene (cinemática full-screen). NÃO persistidos.
  /** Se true, a cena cinematográfica da Forja está aberta. */
  forgeSceneOpen: boolean;
  /** Timestamp do início da pausa do jogo (quando a Forja abriu). null = não pausado. */
  gamePauseStartedAt: number | null;

  // Auto Click (Phase 2.3.4) — desbloqueado pela Forja
  /** Se o jogador comprou "Mente Autônoma" na Forja. Persistido. */
  autoClickUnlocked: boolean;
  /** Toggle ON/OFF do auto click. Persistido como OFF inicialmente após reload. */
  autoClickEnabled: boolean;
  /** Cliques por segundo do auto click. */
  autoClickRate: number;

  // Ascension challenge (Phase 1.3)
  /** Se há um ascensionBoss em curso (currentEnemy.kind === 'ascensionBoss'). */
  ascensionChallengeFormId: FormId | null;
  /** Inimigo que estava sendo enfrentado antes do desafio (para restauração). */
  previousEnemyBeforeChallenge: Enemy | null;
  /** timestamp do último escape de ascensionBoss para banner. */
  ascensionBossEscapedAt: number;
  /** Forma mais alta já alcançada (não a atual). */
  highestFormReached: FormId;

  // Upgrades
  upgrades: Upgrade[];

  // Combo
  combo: number;
  maxCombo: number;
  lastClickAt: number;

  // UI / FX
  floatingTexts: FloatingText[];
  showTransformationModal: boolean;
  pendingTransformFormId: FormId | null;
  shakeNonce: number;          // bumps to trigger screen shake
  shakeIntensity: number;      // 0..1
  bossBannerAt: number;        // timestamp; UI shows banner if recent
  upgradeFlashId: string | null;
  upgradeFlashAt: number;

  // Techniques (Phase 2.1). Cooldowns/buffs são temporários e não persistidos.
  techniqueCooldowns: Record<string, number>;
  activeTechniqueBuffs: ActiveTechniqueBuff[];
  lastTechniqueUsed: string | null;
  lastTechniqueVisualKind: TechniqueVisualKind | null;
  techniqueEventNonce: number;

  // Visual FX nonces (Phase 2 — PixiJS layer). NÃO persistidos.
  /** Bump em todo clique no personagem. */
  clickNonce: number;
  /** Bump quando o último clique foi crítico. */
  critNonce: number;
  /** Bump quando um mini-chefão é derrotado. */
  miniBossDefeatNonce: number;
  /** Bump quando o ascensionBoss (Guardião Azul, etc) é derrotado. */
  ascensionDefeatNonce: number;
  /** Bump quando a forma muda. */
  formChangeNonce: number;

  // Actions
  clickCharacter: (clickX: number, clickY: number, opts?: { source?: 'manual' | 'auto' }) => void;
  damageEnemy: (amount: number, opts?: { fromClick?: boolean; isCrit?: boolean; sourceX?: number; sourceY?: number; ignoreForgeBossMult?: boolean }) => void;
  applyEnemyStatus: (status: Omit<ActiveEnemyStatus, 'expiresAt'> & { durationMs: number }) => void;
  defeatEnemy: () => void;
  buyUpgrade: (upgradeId: string) => void;
  transform: (formId: FormId) => void;
  checkTransformations: () => void;
  tick: () => void;
  addFloatingText: (
    text: string,
    x: number,
    y: number,
    opts?: { color?: string; size?: 'sm' | 'md' | 'lg'; isCrit?: boolean }
  ) => void;
  removeFloatingText: (id: string) => void;
  closeTransformationModal: () => void;
  triggerShake: (intensity?: number) => void;
  choosePassive: (passiveId: string) => void;
  closePassiveChoiceModal: () => void;
  startAscensionChallenge: (formId: FormId) => void;
  useTechnique: (techniqueId: string) => void;
  tickTechniqueCooldowns: (deltaMs: number) => void;
  expireTechniqueBuffs: () => void;
  getTechniqueAvailability: (techniqueId: string) => TechniqueAvailability | null;
  saveGame: () => void;
  loadGame: () => void;
  resetGame: () => void;

  // Aura Forge actions (Phase 2.3.3)
  purchaseForgeUpgrade: (upgradeId: string) => void;
  /** Encerra a cinemática de forma e abre PassiveChoiceModal se necessário. */
  endFormCinematic: () => void;

  // Forge Scene actions
  openForgeScene: () => void;
  closeForgeScene: () => void;

  // Auto Click actions (Phase 2.3.4)
  toggleAutoClick: () => void;
  /** Compra repetidamente o upgrade enquanto houver Ki disponível. */
  buyUpgradeMax: (upgradeId: string) => void;

  // Prestige actions (Phase 1.4)
  openPrestigeConfirm: () => void;
  closePrestigeConfirm: () => void;
  /** Inicia a cutscene; aplicação real do reset acontece em applyPrestigeReset. */
  startPrestigeCutscene: () => void;
  /** Avança o estágio da cutscene; passar null encerra. */
  setPrestigeCutsceneStage: (stage: PrestigeCutsceneStage | null) => void;
  /** Executa o reset e concede fragmentos. Chamado durante o flash. */
  applyPrestigeReset: () => void;
}
