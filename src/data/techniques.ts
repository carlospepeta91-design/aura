import type { FormId, Technique } from '@/types/game';

export const TECHNIQUES: Technique[] = [
  {
    id: 'rajada_de_ki',
    name: 'Rajada de Ki',
    description: 'Dispara uma rajada frontal que causa dano instantâneo baseado no seu dano de clique.',
    unlockFormId: 'mortal',
    cooldownMs: 8000,
    effect: {
      kind: 'instantDamage',
      damageMultiplier: 12,
    },
    visualKind: 'ki_burst',
    icon: '💥',
  },
  {
    id: 'explosao_de_aura',
    name: 'Explosão de Aura',
    description: 'Libera uma onda de choque devastadora — especialmente forte contra mini-chefões.',
    unlockFormId: 'desperto',
    cooldownMs: 18000,
    kiCost: 100,
    kiCostPerEnemyTier: 8,
    effect: {
      kind: 'instantDamage',
      damageMultiplier: 25,
      bonusKiOnDefeatMultiplier: 0.15,
      bonusMultiplierVsMiniBoss: 1.6,
    },
    visualKind: 'aura_explosion',
    icon: '🌕',
  },
  {
    id: 'meditacao_rapida',
    name: 'Meditação Rápida',
    description: 'Concentra sua aura por 10s e dobra o Ki por segundo.',
    unlockFormId: 'desperto',
    cooldownMs: 30000,
    effect: {
      kind: 'timedBuff',
      durationMs: 10000,
      buffs: {
        kiPerSecondMult: 1,
        auraIntensityMult: 0.25,
      },
    },
    visualKind: 'meditation',
    icon: '🧘',
  },
  {
    id: 'quebra_de_limite',
    name: 'Quebra de Limite',
    description: 'Rompe o fluxo normal da aura por 12s: mais crítico, combo mais longo e aura intensa.',
    unlockFormId: 'ascendente_azul',
    cooldownMs: 60000,
    auraEssenceCost: 1,
    effect: {
      kind: 'timedBuff',
      durationMs: 12000,
      buffs: {
        critChanceAdd: 0.25,
        critMultiplierAdd: 0.5,
        comboWindowMult: 1,
        auraIntensityMult: 0.65,
      },
    },
    visualKind: 'limit_break',
    icon: '⚡',
  },
];

const FORM_ORDER: FormId[] = [
  'mortal',
  'desperto',
  'ascendente_azul',
  'aura_divina',
  'reflexo_prateado',
];

export function isFormAtLeast(current: FormId, required: FormId): boolean {
  return FORM_ORDER.indexOf(current) >= FORM_ORDER.indexOf(required);
}

export function findTechnique(id: string): Technique | undefined {
  return TECHNIQUES.find((t) => t.id === id);
}
