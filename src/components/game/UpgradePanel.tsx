'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import { getUpgradeCost, isUpgradeMaxed } from '@/lib/gameMath';
import { formatNumber } from '@/lib/formatters';
import GameCard from '@/components/ui/GameCard';
import type { Upgrade } from '@/types/game';
import { useHoldToRepeat } from '@/hooks/useHoldToRepeat';

export default function UpgradePanel() {
  const upgrades = useGameStore((s) => s.upgrades);
  const ki = useGameStore((s) => s.ki);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const buyUpgradeMax = useGameStore((s) => s.buyUpgradeMax);
  const upgradeFlashId = useGameStore((s) => s.upgradeFlashId);
  const upgradeFlashAt = useGameStore((s) => s.upgradeFlashAt);

  return (
    <GameCard className="w-full" glowColor="#22d3ee">
      <div className="flex items-center justify-between mb-3 gap-2">
        <h3 className="text-sm uppercase tracking-[0.3em] text-cyan-300/80 font-bold">
          Upgrades
        </h3>
        <p className="text-[9px] uppercase tracking-widest text-cyan-200/45">
          Segure para auto-comprar
        </p>
      </div>

      <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1 custom-scrollbar">
        {upgrades.map((u) => (
          <UpgradeRow
            key={u.id}
            upgrade={u}
            ki={ki}
            onBuy={() => buyUpgrade(u.id)}
            onMax={() => buyUpgradeMax(u.id)}
            flashing={upgradeFlashId === u.id}
            flashKey={upgradeFlashAt}
          />
        ))}
      </div>
    </GameCard>
  );
}

function UpgradeRow({
  upgrade,
  ki,
  onBuy,
  onMax,
  flashing,
  flashKey,
}: {
  upgrade: Upgrade;
  ki: number;
  onBuy: () => void;
  onMax: () => void;
  flashing: boolean;
  flashKey: number;
}) {
  const cost = getUpgradeCost(upgrade);
  const maxed = isUpgradeMaxed(upgrade);
  const canAfford = !maxed && ki >= cost;

  const { isRepeating, bindings } = useHoldToRepeat({
    onTrigger: onBuy,
    onMax,
    canRepeat: () => {
      // Lê estado mais recente direto da store (evita ciclo de render).
      const s = useGameStore.getState();
      const u = s.upgrades.find((x) => x.id === upgrade.id);
      if (!u) return false;
      if (isUpgradeMaxed(u)) return false;
      return s.ki >= getUpgradeCost(u);
    },
    enabled: !maxed,
  });

  return (
    <motion.div
      layout
      animate={
        flashing
          ? { boxShadow: ['0 0 0 0 #22d3ee00', '0 0 18px 3px #22d3ee99', '0 0 0 0 #22d3ee00'] }
          : isRepeating
            ? { boxShadow: '0 0 18px 2px #22d3ee99' }
            : { boxShadow: '0 0 0 0 transparent' }
      }
      transition={{ duration: 0.6 }}
      className="relative rounded-lg bg-black/40 border border-white/10 p-3 hover:border-cyan-400/40 transition overflow-hidden"
    >
      <AnimatePresence>
        {flashing && (
          <motion.div
            key={flashKey}
            initial={{ opacity: 0.7 }}
            animate={{ opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
            className="absolute inset-0 pointer-events-none bg-cyan-300/20"
          />
        )}
      </AnimatePresence>

      <div className="flex items-start justify-between gap-3 relative">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="font-bold text-white text-sm truncate">
              {upgrade.name}
            </h4>
            <LevelBadge level={upgrade.level} maxLevel={upgrade.maxLevel} />
          </div>
          <p className="text-xs text-white/60 mt-0.5">{upgrade.description}</p>
        </div>

        {maxed ? (
          <span className="text-[10px] uppercase font-black tracking-widest text-amber-300 px-3 py-1.5 rounded bg-amber-400/10 border border-amber-300/30 self-center">
            MAX
          </span>
        ) : (
          <div className="flex flex-col items-end gap-1 shrink-0">
            <motion.button
              type="button"
              {...bindings}
              disabled={!canAfford}
              whileHover={canAfford ? { scale: 1.03 } : undefined}
              whileTap={canAfford ? { scale: 0.97 } : undefined}
              animate={isRepeating ? { scale: [1, 1.04, 1] } : undefined}
              transition={isRepeating ? { duration: 0.4, repeat: Infinity } : undefined}
              aria-label={`Comprar ${upgrade.name}. Segure para auto-comprar.`}
              className={`
                px-3 py-1.5 rounded-lg font-semibold text-sm shadow-lg transition-all duration-150
                disabled:opacity-40 disabled:cursor-not-allowed disabled:saturate-50
                focus:outline-none focus:ring-2 focus:ring-white/30 select-none whitespace-nowrap
                ${canAfford
                  ? 'bg-gradient-to-br from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white shadow-amber-500/30'
                  : 'bg-gradient-to-br from-slate-700 to-slate-800 text-slate-300 shadow-slate-700/30'}
                ${isRepeating ? 'ring-2 ring-cyan-300/70' : ''}
              `}
              style={{ touchAction: 'manipulation' }}
            >
              <span className="text-xs flex items-center gap-1">
                <span className={canAfford ? 'text-white' : 'text-white/70'}>
                  {formatNumber(cost)}
                </span>
                <span className="text-[10px] opacity-80">Ki</span>
              </span>
            </motion.button>
            <button
              type="button"
              onClick={onMax}
              disabled={!canAfford}
              className="text-[9px] uppercase tracking-widest font-bold text-cyan-300/80 hover:text-cyan-200 disabled:text-white/25 disabled:cursor-not-allowed transition"
              aria-label={`Comprar máximo de ${upgrade.name}`}
            >
              ✦ Max
            </button>
          </div>
        )}
      </div>

      {isRepeating && (
        <div className="mt-1 text-[9px] uppercase tracking-widest text-cyan-300/80">
          Auto-compra ativa…
        </div>
      )}
    </motion.div>
  );
}

function LevelBadge({ level, maxLevel }: { level: number; maxLevel?: number }) {
  return (
    <span
      className="text-[10px] px-2 py-0.5 rounded-full font-extrabold tabular-nums border"
      style={{
        background: 'linear-gradient(135deg, rgba(34,211,238,0.2), rgba(34,211,238,0.05))',
        borderColor: 'rgba(34,211,238,0.4)',
        color: '#a5f3fc',
        textShadow: '0 0 6px rgba(34,211,238,0.6)',
      }}
    >
      Lv {level}
      {maxLevel != null ? `/${maxLevel}` : ''}
    </span>
  );
}
