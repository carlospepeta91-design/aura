import type { FormId, Passive } from '@/types/game';

// ============================================================
// PASSIVOS — Fase 1.2
// Cada forma desbloqueia uma lista própria. O jogador escolhe 1
// na primeira vez que assume aquela forma.
// ============================================================

export const PASSIVES: Passive[] = [
  // ---- Desperto ---------------------------------------------
  {
    id: 'chama_interior',
    name: 'Chama Interior',
    description: '+25% de Ki por segundo. A aura arde em silêncio mesmo quando você descansa.',
    focus: 'idle',
    formId: 'desperto',
    icon: '🔥',
    accent: '#fb923c',
    effects: [{ type: 'kiPerSecondMult', value: 0.25 }],
  },
  {
    id: 'golpe_flamejante',
    name: 'Golpe Flamejante',
    description: '+20% de dano por clique. Cada toque ferve com energia ardente.',
    focus: 'ativo',
    formId: 'desperto',
    icon: '👊',
    accent: '#f59e0b',
    effects: [{ type: 'clickDamageMult', value: 0.20 }],
  },
  {
    id: 'espirito_de_combate',
    name: 'Espírito de Combate',
    description: '+35% de dano automático. O corpo continua lutando mesmo enquanto você pensa.',
    focus: 'batalha',
    formId: 'desperto',
    icon: '⚔️',
    accent: '#fde047',
    effects: [{ type: 'autoDamageMult', value: 0.35 }],
  },

  // ---- Ascendente Azul (preparado, não desbloqueado nesta fase) ----
  {
    id: 'ressonancia_azul',
    name: 'Ressonância Azul',
    description: '+10% chance crítica e +0.25 no multiplicador crítico. Sua aura pulsa em frequência letal.',
    focus: 'ativo',
    formId: 'ascendente_azul',
    icon: '💎',
    accent: '#67e8f9',
    effects: [
      { type: 'critChanceAdd', value: 0.10 },
      { type: 'critMultiplierAdd', value: 0.25 },
    ],
  },
  {
    id: 'fluxo_perfeito',
    name: 'Fluxo Perfeito',
    description: '+75% no tempo de janela do combo. O combo demora muito mais para cair.',
    focus: 'ativo',
    formId: 'ascendente_azul',
    icon: '🌊',
    accent: '#38bdf8',
    effects: [{ type: 'comboWindowMult', value: 0.75 }],
  },
  {
    id: 'pressao_espiritual',
    name: 'Pressão Espiritual',
    description: '−12% HP inicial em inimigos comuns. Não afeta chefões. A pressão da sua aura fere antes do toque.',
    focus: 'batalha',
    formId: 'ascendente_azul',
    icon: '🌀',
    accent: '#0ea5e9',
    effects: [{ type: 'enemyHpReduce', value: 0.12 }],
  },
];

export function getPassivesForForm(formId: FormId): Passive[] {
  return PASSIVES.filter((p) => p.formId === formId);
}

export function findPassive(id: string): Passive | undefined {
  return PASSIVES.find((p) => p.id === id);
}

export const FOCUS_LABEL: Record<Passive['focus'], string> = {
  ativo: 'Ativo',
  idle: 'Idle',
  batalha: 'Batalha',
};

export const FOCUS_COLOR: Record<Passive['focus'], string> = {
  ativo: '#f59e0b',
  idle: '#22d3ee',
  batalha: '#a78bfa',
};
