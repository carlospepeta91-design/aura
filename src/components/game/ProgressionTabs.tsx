'use client';

// ============================================================
// ProgressionTabs — agrupa Objetivo / Passivos / Ruptura / Forja
// em abas para reduzir a "parede" de cards na coluna lateral.
// Cada aba mostra um pingo destacado quando há algo relevante
// para o jogador olhar (passivo pendente, ruptura disponível,
// fragmentos para gastar etc).
// ============================================================

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import { isPrestigeUnlocked } from '@/lib/gameMath';
import { AURA_FORGE_UPGRADES } from '@/data/auraForge';
import { formatNumber } from '@/lib/formatters';
import ObjectivePanel from './ObjectivePanel';
import ActivePassivesPanel from './ActivePassivesPanel';
import PrestigePanel from './PrestigePanel';

type TabId = 'objective' | 'passives' | 'prestige' | 'forge';

interface TabDef {
  id: TabId;
  label: string;
  short: string;
  color: string;
}

const TABS: TabDef[] = [
  { id: 'objective', label: 'Objetivo', short: 'Obj', color: '#fde047' },
  { id: 'passives', label: 'Passivos', short: 'Pas', color: '#fb7185' },
  { id: 'prestige', label: 'Ruptura', short: 'Rup', color: '#a78bfa' },
  { id: 'forge', label: 'Forja', short: 'For', color: '#f0abfc' },
];

export default function ProgressionTabs() {
  const [active, setActive] = useState<TabId>('objective');

  const {
    totalKiEarned,
    bossesDefeated,
    auraEssence,
    highestFormReached,
    auraFragments,
    auraForgeUpgrades,
  } = useGameStore(
    useShallow((s) => ({
      totalKiEarned: s.totalKiEarned,
      bossesDefeated: s.bossesDefeated,
      auraEssence: s.auraEssence,
      highestFormReached: s.highestFormReached,
      auraFragments: s.auraFragments,
      auraForgeUpgrades: s.auraForgeUpgrades,
    })),
  );

  const totalPrestiges = useGameStore((s) => s.totalPrestiges);

  const highlights = useMemo(() => {
    const prestigeReady = isPrestigeUnlocked({
      totalKiEarned,
      bossesDefeated,
      auraEssence,
      highestFormReached,
    });

    // Forja: marcar se há fragmentos suficientes pra comprar pelo menos
    // 1 nível de qualquer upgrade não-locked não-maxado.
    let forgeHasAffordable = false;
    if (auraFragments > 0) {
      for (const u of AURA_FORGE_UPGRADES) {
        const requiredPrestiges = u.unlockCondition?.totalPrestiges ?? 0;
        if (requiredPrestiges > 0 && totalPrestiges < requiredPrestiges) continue;
        const lvl = auraForgeUpgrades?.[u.id] ?? 0;
        if (lvl >= u.maxLevel) continue;
        const cost = u.baseCost * Math.pow(u.costGrowth, lvl);
        if (auraFragments >= cost) {
          forgeHasAffordable = true;
          break;
        }
      }
    }

    return {
      objective: false,
      passives: false,
      prestige: prestigeReady,
      forge: forgeHasAffordable,
    };
  }, [
    totalKiEarned,
    bossesDefeated,
    auraEssence,
    highestFormReached,
    auraFragments,
    auraForgeUpgrades,
    totalPrestiges,
  ]);

  return (
    <div className="w-full">
      {/* Header de abas */}
      <div
        role="tablist"
        aria-label="Painéis de progressão"
        className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/40 border border-white/10 backdrop-blur-sm mb-2"
      >
        {TABS.map((t) => {
          const isActive = active === t.id;
          const dot = highlights[t.id];
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={isActive}
              onClick={() => setActive(t.id)}
              className={`relative px-2 py-1.5 rounded-lg text-[10px] sm:text-[11px] uppercase tracking-widest font-bold transition ${
                isActive
                  ? 'bg-white/10 text-white shadow-inner'
                  : 'text-white/55 hover:text-white/85 hover:bg-white/5'
              }`}
              style={
                isActive
                  ? {
                      borderBottom: `2px solid ${t.color}`,
                      color: t.color,
                    }
                  : undefined
              }
            >
              <span className="hidden sm:inline">{t.label}</span>
              <span className="sm:hidden">{t.short}</span>
              {dot && (
                <span
                  className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full animate-pulse"
                  style={{
                    background: t.color,
                    boxShadow: `0 0 6px ${t.color}`,
                  }}
                  aria-label="atenção"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Conteúdo da aba ativa */}
      <AnimatePresence mode="wait">
        <motion.div
          key={active}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
        >
          {active === 'objective' && <ObjectivePanel />}
          {active === 'passives' && <ActivePassivesPanel />}
          {active === 'prestige' && <PrestigePanel />}
          {active === 'forge' && <ForgeTabCTA />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function ForgeTabCTA() {
  const openForgeScene = useGameStore((s) => s.openForgeScene);
  const auraFragments = useGameStore((s) => s.auraFragments);
  const auraForgeUpgrades = useGameStore((s) => s.auraForgeUpgrades);

  const totalLevels = Object.values(auraForgeUpgrades ?? {}).reduce(
    (a, b) => a + (b ?? 0),
    0,
  );

  return (
    <motion.button
      type="button"
      onClick={openForgeScene}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.985 }}
      className="relative w-full text-left rounded-2xl border-2 overflow-hidden p-4 group"
      style={{
        borderColor: '#f0abfc55',
        background:
          'linear-gradient(135deg, rgba(124,45,18,0.55) 0%, rgba(76,29,149,0.55) 60%, rgba(15,23,42,0.85) 100%)',
        boxShadow: 'inset 0 0 28px #f0abfc22, 0 0 24px #f0abfc22',
      }}
    >
      <motion.div
        className="absolute inset-0 pointer-events-none opacity-50"
        animate={{ opacity: [0.3, 0.6, 0.3] }}
        transition={{ duration: 2.6, repeat: Infinity }}
        style={{
          background:
            'radial-gradient(ellipse at 30% 110%, rgba(251,146,60,0.4), transparent 60%)',
        }}
      />
      <div className="relative flex items-start gap-3">
        <div
          className="text-4xl shrink-0"
          style={{ filter: 'drop-shadow(0 0 12px #f0abfcaa)' }}
        >
          ⚒
        </div>
        <div className="min-w-0 flex-1">
          <div
            className="text-[10px] uppercase tracking-[0.4em] font-bold"
            style={{ color: '#f0abfc' }}
          >
            Forja da Aura
          </div>
          <h3 className="text-lg font-black text-white mt-0.5">
            Entrar na Câmara da Forja
          </h3>
          <p className="text-[11px] text-white/65 leading-snug mt-1">
            O tempo será suspenso. Forje aprimoramentos permanentes com
            fragmentos enquanto o mundo aguarda.
          </p>

          <div className="flex items-center gap-3 mt-2 flex-wrap">
            <span
              className="text-[10px] uppercase tracking-widest font-bold px-2 py-0.5 rounded border"
              style={{
                color: '#f0abfc',
                borderColor: '#f0abfc55',
                background: '#f0abfc10',
              }}
            >
              ✦ {formatNumber(auraFragments)}
            </span>
            <span className="text-[10px] text-white/55 tabular-nums">
              Forjas: {totalLevels}
            </span>
          </div>

          <div
            className="mt-3 inline-flex items-center gap-1 text-[11px] uppercase tracking-widest font-bold px-3 py-1.5 rounded-md border"
            style={{
              color: '#fff',
              borderColor: '#f0abfc',
              background:
                'linear-gradient(180deg, #a21caf, #1e1b4b)',
              boxShadow: '0 0 14px #f0abfc66',
            }}
          >
            ▶ Entrar na Forja
          </div>
        </div>
      </div>
    </motion.button>
  );
}


