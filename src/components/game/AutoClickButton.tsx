'use client';

// ============================================================
// AURA BREAK — Phase 2.3.4
// AutoClickButton — toggle do Auto Click ("Mente Autônoma").
// Estados:
//   - bloqueado (não comprado na Forja): mostra dica para desbloquear
//   - desbloqueado: toggle ON/OFF + taxa
// ============================================================

import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';

const ACCENT = '#a78bfa';

export default function AutoClickButton() {
  const { unlocked, enabled, rate, toggle, fragments } = useGameStore(
    useShallow((s) => ({
      unlocked: s.autoClickUnlocked,
      enabled: s.autoClickEnabled,
      rate: s.autoClickRate,
      toggle: s.toggleAutoClick,
      fragments: s.auraFragments,
    })),
  );

  if (!unlocked) {
    return (
      <div
        className="rounded-xl border px-3 py-2 flex items-center gap-2 select-none"
        style={{
          borderColor: '#475569',
          background: 'linear-gradient(180deg, rgba(15,23,42,0.55), rgba(2,6,23,0.85))',
        }}
        aria-label="Auto Click bloqueado"
        title="Auto Click bloqueado"
      >
        <span className="text-xl opacity-60">🤖</span>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] uppercase tracking-widest text-white/55 font-bold leading-tight">
            Auto Click
          </div>
          <div className="text-[10px] text-white/45 leading-tight truncate">
            Desbloqueie na Forja por 200 Fragmentos{' '}
            <span className="text-violet-300/70">({fragments}/200)</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={toggle}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      animate={
        enabled
          ? { boxShadow: [`0 0 0 ${ACCENT}00`, `0 0 22px ${ACCENT}cc`, `0 0 0 ${ACCENT}00`] }
          : undefined
      }
      transition={enabled ? { duration: 1.6, repeat: Infinity } : undefined}
      aria-pressed={enabled}
      aria-label={`Auto Click ${enabled ? 'ligado' : 'desligado'}, ${rate} cliques por segundo`}
      className="rounded-xl border px-3 py-2 flex items-center gap-2 select-none focus:outline-none focus:ring-2 focus:ring-white/40 transition"
      style={{
        borderColor: enabled ? ACCENT : '#475569',
        background: enabled
          ? `linear-gradient(180deg, ${ACCENT}30, rgba(2,6,23,0.95))`
          : 'linear-gradient(180deg, rgba(15,23,42,0.7), rgba(2,6,23,0.9))',
      }}
    >
      <span
        className="text-xl"
        style={{ filter: enabled ? `drop-shadow(0 0 8px ${ACCENT})` : undefined }}
      >
        🤖
      </span>
      <div className="flex-1 min-w-0 text-left">
        <div
          className="text-[10px] uppercase tracking-widest font-bold leading-tight"
          style={{ color: enabled ? '#f0abfc' : '#cbd5e1' }}
        >
          Auto Click {enabled ? 'ON' : 'OFF'}
        </div>
        <div className="text-[10px] text-white/55 leading-tight">
          {rate} cliques/s · Mente Autônoma
        </div>
      </div>
      <span
        className="text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded border"
        style={{
          color: enabled ? '#f0abfc' : '#94a3b8',
          borderColor: enabled ? `${ACCENT}aa` : '#475569',
        }}
      >
        {enabled ? 'ON' : 'OFF'}
      </span>
    </motion.button>
  );
}
