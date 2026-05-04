import type { Form } from '@/types/game';

export const FORMS: Form[] = [
  {
    id: 'mortal',
    name: 'Mortal',
    description: 'Aura adormecida. Poder inicial.',
    auraColor: 'from-emerald-500/30 to-teal-400/10',
    auraGlow: '#10b981',
    particleColor: '#6ee7b7',
    multiplier: 1,
    locked: false,
  },
  {
    id: 'desperto',
    name: 'Desperto',
    description: 'A aura desperta em chamas douradas.',
    auraColor: 'from-yellow-400/60 to-amber-500/30',
    auraGlow: '#f59e0b',
    particleColor: '#fde047',
    multiplier: 5,
    unlockRequirement: {
      totalKiEarned: 500,
      enemiesDefeated: 10,
    },
    locked: true,
  },
  {
    id: 'ascendente_azul',
    name: 'Ascendente Azul',
    description: 'O Ki entra em ressonância azul pulsante.',
    auraColor: 'from-cyan-400/60 to-blue-500/30',
    auraGlow: '#06b6d4',
    particleColor: '#67e8f9',
    multiplier: 50,
    unlockRequirement: {
      totalKiEarned: 5000,
      enemiesDefeated: 25,
      bossesDefeated: 2,
      auraEssence: 1,
      previousFormId: 'desperto',
    },
    requiresAscensionChallenge: true,
    ascensionBoss: {
      name: 'Guardião Azul',
      subtitle: 'Aquele que testa a ressonância da sua aura',
      hpMultiplier: 3.5,       // 3.5x HP do mini-boss equivalente (era 4x)
      kiRewardMultiplier: 6,   // recompensa muito maior
      timerMs: 60000,
      accent: '#22d3ee',
      icon: '👾',
    },
    locked: true,
  },
  {
    id: 'aura_divina',
    name: 'Aura Divina',
    description: 'Energia roxa etérea e pressão esmagadora.',
    auraColor: 'from-violet-500/60 to-purple-600/30',
    auraGlow: '#8b5cf6',
    particleColor: '#c4b5fd',
    multiplier: 500,
    unlockRequirement: {
      totalKiEarned: 5000000,
      enemiesDefeated: 500,
    },
    locked: true,
  },
  {
    id: 'reflexo_prateado',
    name: 'Reflexo Prateado',
    description: 'Reflexos perfeitos e aura prateada.',
    auraColor: 'from-slate-300/60 to-white/20',
    auraGlow: '#e2e8f0',
    particleColor: '#f8fafc',
    multiplier: 9999,
    unlockRequirement: {
      totalKiEarned: 999999999,
      enemiesDefeated: 9999,
    },
    locked: true,
  },
];
