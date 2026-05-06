// ============================================================
// AURA BREAK — Phase 2.3.3/2.3.4: Forja da Aura
// Upgrades permanentes pagos com Fragmentos de Aura.
// Mantemos a definição estática aqui e o estado (níveis comprados)
// vive em GameState.auraForgeUpgrades (Record<id, level>).
// ============================================================
import type { AuraForgeUpgrade, ForgeTag } from '@/types/game';

/** Custo do próximo nível: baseCost * costGrowth^level. */
export function getForgeUpgradeCost(
  upgrade: AuraForgeUpgrade,
  currentLevel: number,
): number {
  if (currentLevel >= upgrade.maxLevel) return Infinity;
  return Math.max(
    1,
    Math.floor(upgrade.baseCost * Math.pow(upgrade.costGrowth, currentLevel)),
  );
}

/** Lista canônica dos upgrades da Forja. */
export const AURA_FORGE_UPGRADES: AuraForgeUpgrade[] = [
  {
    id: 'pulso_inicial',
    name: 'Pulso Inicial',
    description:
      'Sua aura mantém uma chama mesmo após a Ruptura. Comece cada run com Ki guardado.',
    category: 'economia',
    icon: '✨',
    baseCost: 2,
    costGrowth: 1.45,
    maxLevel: 10,
    effect: { type: 'initialKi', valuePerLevel: 100 },
  },
  {
    id: 'eco_de_combate',
    name: 'Eco de Combate',
    description:
      'O eco da batalha ressoa em você. Aumenta dano contra mini-chefões e Chefões de Transformação.',
    category: 'combate',
    icon: '⚔️',
    baseCost: 3,
    costGrowth: 1.55,
    maxLevel: 10,
    effect: { type: 'bossDamageMult', valuePerLevel: 0.08 },
  },
  {
    id: 'ruptura_temporal',
    name: 'Ruptura Temporal',
    description:
      'A aura desacelera o tempo do oponente. Aumenta o tempo limite contra mini-chefões e ascensão.',
    category: 'combate',
    icon: '⏳',
    baseCost: 4,
    costGrowth: 1.7,
    maxLevel: 5,
    effect: { type: 'bossTimerExtend', miniBossMs: 3000, ascensionMs: 5000 },
  },
  {
    id: 'afinidade_essencial',
    name: 'Afinidade Essencial',
    description:
      'Sua aura atrai os fragmentos de essência. Aumenta a chance de mini-chefões dropararem Essência de Aura.',
    category: 'recursos',
    icon: '🟣',
    baseCost: 3,
    costGrowth: 1.5,
    maxLevel: 5,
    effect: { type: 'essenceChanceAdd', valuePerLevel: 0.05 },
  },
  {
    id: 'dominio_de_tecnicas',
    name: 'Domínio de Técnicas',
    description:
      'Reduz o tempo de recarga de todas as técnicas. Capa em -30%.',
    category: 'tecnicas',
    icon: '🌀',
    baseCost: 4,
    costGrowth: 1.6,
    maxLevel: 7,
    effect: { type: 'cooldownReduce', valuePerLevel: 0.04, cap: 0.30 },
  },
  {
    id: 'memoria_passiva',
    name: 'Memória Passiva',
    description:
      'Experimental — preserva a marca de um passivo da run anterior. Funcionalidade completa virá em uma fase futura.',
    category: 'experimental',
    icon: '🧠',
    baseCost: 12,
    costGrowth: 1.0,
    maxLevel: 1,
    experimental: true,
    unlockCondition: { totalPrestiges: 3 },
    effect: { type: 'noop' },
  },
  {
    id: 'quebra_de_defesa',
    name: 'Quebra de Defesa',
    description:
      'Sua aura corrói a couraça inimiga. Reduz o HP inicial de todos os inimigos. Capa em -15%.',
    category: 'combate',
    icon: '🩸',
    baseCost: 3,
    costGrowth: 1.5,
    maxLevel: 5,
    effect: { type: 'enemyHpReduce', valuePerLevel: 0.03, cap: 0.15 },
  },
  {
    id: 'ruptura_carmesim',
    name: 'Ruptura Carmesim',
    description:
      'Seus golpes abrem fissuras na aura inimiga. Cliques manuais aplicam Sangramento baseado no seu Dano Elemental.',
    category: 'combate',
    icon: '🩸',
    baseCost: 6,
    costGrowth: 1.0,
    maxLevel: 1,
    effect: { type: 'unlockStatusEffect', status: 'bleed' },
  },
  {
    id: 'aura_incandescente',
    name: 'Aura Incandescente',
    description:
      'Sua aura esquenta até virar brasa. Cliques manuais têm chance de aplicar Queimação baseada no seu Dano Elemental.',
    category: 'combate',
    icon: '🔥',
    baseCost: 8,
    costGrowth: 1.0,
    maxLevel: 1,
    effect: { type: 'unlockStatusEffect', status: 'burn' },
  },
  {
    id: 'mente_autonoma',
    name: 'Mente Autônoma',
    description:
      'Sua aura aprende a lutar sozinha. Desbloqueia o Auto Click — 2 cliques por segundo automáticos no personagem.',
    category: 'experimental',
    icon: '🤖',
    baseCost: 200,
    costGrowth: 1.0,
    maxLevel: 1,
    effect: { type: 'unlockAutoClick', rate: 2 },
  },
];

export function findForgeUpgrade(id: string): AuraForgeUpgrade | undefined {
  return AURA_FORGE_UPGRADES.find((u) => u.id === id);
}

export const FORGE_CATEGORY_LABEL: Record<
  AuraForgeUpgrade['category'],
  string
> = {
  combate: 'Combate',
  economia: 'Economia',
  recursos: 'Recursos',
  tecnicas: 'Técnicas',
  experimental: 'Experimental',
};

export const FORGE_CATEGORY_COLOR: Record<
  AuraForgeUpgrade['category'],
  string
> = {
  combate: '#fb7185',
  economia: '#fbbf24',
  recursos: '#a78bfa',
  tecnicas: '#67e8f9',
  experimental: '#94a3b8',
};

// ---------------------------------------------------------------
// Tags visuais (Phase 2.3.4)
// Indicam quando vale a pena comprar este upgrade.
// ---------------------------------------------------------------
export const FORGE_TAGS: Record<string, ForgeTag[]> = {
  pulso_inicial: ['Run inicial', 'Farm'],
  eco_de_combate: ['Boss'],
  ruptura_temporal: ['Boss'],
  afinidade_essencial: ['Farm'],
  dominio_de_tecnicas: ['Técnica'],
  quebra_de_defesa: ['Farm', 'Boss'],
  ruptura_carmesim: ['Boss', 'Farm'],
  aura_incandescente: ['Boss', 'Farm'],
  memoria_passiva: ['Experimental'],
  mente_autonoma: ['Run inicial', 'Farm'],
};

export const FORGE_TAG_COLOR: Record<ForgeTag, string> = {
  Boss: '#fb7185',
  Farm: '#fbbf24',
  Técnica: '#67e8f9',
  'Run inicial': '#86efac',
  Experimental: '#c4b5fd',
  Automação: '#a78bfa',
};

/** Retorna ids de upgrades recomendados a partir de sinais do estado. */
export interface ForgeRecommendationSignals {
  /** Perdeu boss recentemente (boss escapou ou está com baixa preparação). */
  losingBoss?: boolean;
  /** Está sem Essência ou tem dificuldade em obtê-la. */
  needsEssence?: boolean;
  /** Run nova/inicial está lenta (ex.: pós-prestígio com poucas conquistas). */
  newRunSlow?: boolean;
  /** Joga ativamente com técnicas. */
  usesTechniques?: boolean;
}

export function getForgeRecommendations(
  signals: ForgeRecommendationSignals,
): string[] {
  const out: string[] = [];
  if (signals.losingBoss) {
    out.push('eco_de_combate', 'ruptura_temporal');
  }
  if (signals.needsEssence) {
    out.push('afinidade_essencial');
  }
  if (signals.newRunSlow) {
    out.push('pulso_inicial');
  }
  if (signals.usesTechniques) {
    out.push('dominio_de_tecnicas');
  }
  return Array.from(new Set(out));
}
