import type { Upgrade } from '@/types/game';

// Rebalanced for Phase 2.3.1 — early progression smoother, ofensivos
// escalam melhor para tornar mini-chefões realmente derrotáveis.
export const INITIAL_UPGRADES: Upgrade[] = [
  {
    id: 'punho_de_ki',
    name: 'Punho de Ki',
    description: '+1 Ki por clique',
    level: 0,
    baseCost: 10,
    costMultiplier: 1.42,
    effect: { type: 'kiPerClick', value: 1 },
  },
  {
    id: 'respiracao_de_aura',
    name: 'Respiração de Aura',
    description: '+1 Ki por segundo (passivo)',
    level: 0,
    baseCost: 30,
    costMultiplier: 1.55,
    effect: { type: 'kiPerSecond', value: 1 },
  },
  {
    id: 'impacto_espiritual',
    name: 'Impacto Espiritual',
    description: '+3 de dano por clique',
    level: 0,
    baseCost: 40,
    costMultiplier: 1.55,
    effect: { type: 'clickDamage', value: 3 },
  },
  {
    id: 'instinto_de_batalha',
    name: 'Instinto de Batalha',
    description: '+2 dano automático por segundo',
    level: 0,
    baseCost: 60,
    costMultiplier: 1.6,
    effect: { type: 'autoDamagePerSecond', value: 2 },
  },
  {
    id: 'dominio_elemental',
    name: 'Domínio Elemental',
    description: '+5 de Dano Elemental para Sangramento, Queimação e efeitos futuros',
    level: 0,
    baseCost: 90,
    costMultiplier: 1.58,
    effect: { type: 'elementalDamage', value: 5 },
  },
  {
    id: 'controle_de_fluxo',
    name: 'Controle de Fluxo',
    description: '+5% chance de crítico e +5% bônus de combo',
    level: 0,
    baseCost: 120,
    costMultiplier: 1.7,
    // Composite effect handled in store: this gives crit; combo bonus is
    // synthesized in deriveStats so we keep one canonical effect type here.
    effect: { type: 'critChance', value: 0.05 },
    maxLevel: 12,
  },
];
