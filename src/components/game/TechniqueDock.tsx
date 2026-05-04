'use client';

// ============================================================
// AURA BREAK — Phase 2.3.4
// TechniqueDock — versão compacta de TechniqueBar.
// Cada técnica vira um botão quadrado/ícone com:
//  - cooldown overlay circular
//  - glow quando disponível
//  - tooltip ao hover/focus com descrição completa
//  - shake quando não pode usar (sem recurso)
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { TECHNIQUES } from '@/data/techniques';
import { useGameStore } from '@/store/gameStore';
import GameCard from '@/components/ui/GameCard';
import TechniqueTooltip from './TechniqueTooltip';
import type { Technique, TechniqueAvailability } from '@/types/game';

const ICON_BY_VISUAL: Record<string, string> = {
  ki_burst: '✦',
  aura_explosion: '◎',
  meditation: '◌',
  limit_break: '◈',
};

const ACCENT_BY_VISUAL: Record<string, string> = {
  ki_burst: '#67e8f9',
  aura_explosion: '#fde047',
  meditation: '#a7f3d0',
  limit_break: '#22d3ee',
};

export default function TechniqueDock() {
  const { activateTechnique, activeTechniqueBuffs, lastTechniqueUsed, techniqueEventNonce } =
    useGameStore(
      useShallow((s) => ({
        activateTechnique: s.useTechnique,
        activeTechniqueBuffs: s.activeTechniqueBuffs,
        lastTechniqueUsed: s.lastTechniqueUsed,
        techniqueEventNonce: s.techniqueEventNonce,
      })),
    );
  const getAvailability = useGameStore((s) => s.getTechniqueAvailability);
  const activeByTechnique = new Set(activeTechniqueBuffs.map((b) => b.techniqueId));

  return (
    <GameCard className="w-full p-3" glowColor="#22d3ee">
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="text-[10px] uppercase tracking-[0.28em] text-cyan-200/70 font-bold">
          Técnicas de Aura
        </div>
        <p className="text-[9px] uppercase tracking-widest text-cyan-200/40">
          Hover para detalhes
        </p>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {TECHNIQUES.map((technique) => {
          const a = getAvailability(technique.id);
          if (!a) return null;
          return (
            <TechniqueTile
              key={technique.id}
              technique={technique}
              availability={a}
              active={activeByTechnique.has(technique.id)}
              justUsed={lastTechniqueUsed === technique.id}
              eventNonce={techniqueEventNonce}
              onUse={() => activateTechnique(technique.id)}
            />
          );
        })}
      </div>
    </GameCard>
  );
}

function TechniqueTile({
  technique,
  availability: a,
  active,
  justUsed,
  eventNonce,
  onUse,
}: {
  technique: Technique;
  availability: TechniqueAvailability;
  active: boolean;
  justUsed: boolean;
  eventNonce: number;
  onUse: () => void;
}) {
  const [tipOpen, setTipOpen] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const tipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tileRef = useRef<HTMLButtonElement | null>(null);

  const accent = ACCENT_BY_VISUAL[technique.visualKind] ?? '#22d3ee';
  const fallbackIcon = ICON_BY_VISUAL[technique.visualKind] ?? '✦';
  const locked = !a.unlocked;

  const cooldownPct =
    a.cooldownRemainingMs > 0
      ? Math.min(1, a.cooldownRemainingMs / technique.cooldownMs)
      : 0;

  const handleClick = () => {
    if (a.available) {
      onUse();
    } else {
      // Sem recurso ou em cooldown: pequeno feedback de shake + abre tooltip.
      setShakeKey((k) => k + 1);
      openTipTemporarily();
    }
  };

  const openTipTemporarily = () => {
    setTipOpen(true);
    if (tipTimer.current) clearTimeout(tipTimer.current);
    tipTimer.current = setTimeout(() => setTipOpen(false), 2200);
  };

  useEffect(() => {
    return () => {
      if (tipTimer.current) clearTimeout(tipTimer.current);
    };
  }, []);

  const handleHover = (open: boolean) => {
    if (open) {
      setTipOpen(true);
    } else {
      setTipOpen(false);
    }
  };

  const reasonLabel =
    a.reason === 'locked'
      ? 'Bloqueada'
      : a.reason === 'cooldown'
        ? `${Math.ceil(a.cooldownRemainingMs / 1000)}s`
        : a.reason === 'no_ki'
          ? 'Sem Ki'
          : a.reason === 'no_essence'
            ? 'Sem Essência'
            : active
              ? 'Ativa'
              : 'Pronta';

  return (
    <div className="relative">
      <motion.button
        ref={tileRef}
        type="button"
        onClick={handleClick}
        onMouseEnter={() => handleHover(true)}
        onMouseLeave={() => handleHover(false)}
        onFocus={() => handleHover(true)}
        onBlur={() => handleHover(false)}
        onTouchStart={() => openTipTemporarily()}
        whileHover={a.available ? { scale: 1.05 } : undefined}
        whileTap={a.available ? { scale: 0.95 } : undefined}
        animate={
          shakeKey > 0
            ? { x: [0, -4, 4, -2, 2, 0] }
            : justUsed
              ? { boxShadow: [`0 0 0px ${accent}00`, `0 0 22px ${accent}cc`, `0 0 0px ${accent}00`] }
              : undefined
        }
        transition={{ duration: shakeKey > 0 ? 0.3 : 0.55 }}
        aria-label={`${technique.name}. ${technique.description}. Estado: ${reasonLabel}.`}
        className={`relative aspect-square rounded-xl border overflow-hidden text-center select-none focus:outline-none focus:ring-2 focus:ring-white/40 ${
          a.available
            ? 'bg-cyan-500/15 border-cyan-300/40 hover:bg-cyan-400/25'
            : locked
              ? 'bg-slate-950/60 border-white/5 opacity-70'
              : 'bg-slate-900/70 border-white/10'
        }`}
        style={{
          boxShadow: a.available ? `0 0 18px ${accent}44, inset 0 0 12px ${accent}22` : undefined,
        }}
      >
        {/* Ícone grande */}
        <span
          className="absolute inset-0 flex items-center justify-center text-3xl drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]"
          style={{ color: a.available ? '#fff' : locked ? '#475569' : '#cbd5e1' }}
        >
          {technique.icon || fallbackIcon}
        </span>

        {/* Cooldown overlay (clip-path radial) */}
        {a.cooldownRemainingMs > 0 && (
          <div className="absolute inset-0 pointer-events-none">
            <div
              className="absolute inset-0 bg-black/65"
              style={{
                clipPath: `polygon(50% 50%, 50% 0%, ${
                  cooldownPct > 0.875 ? '0% 0%' : ''
                } ${cooldownPct > 0.625 ? '0% 100%' : ''} ${
                  cooldownPct > 0.375 ? '100% 100%' : ''
                } ${cooldownPct > 0.125 ? '100% 0%' : ''} 50% 0%)`,
              }}
            />
            <div className="absolute inset-0 flex items-center justify-center text-[11px] font-extrabold text-white/85 tabular-nums">
              {Math.ceil(a.cooldownRemainingMs / 1000)}s
            </div>
          </div>
        )}

        {/* Glow quando disponível */}
        {a.available && (
          <motion.div
            aria-hidden
            initial={{ opacity: 0.5 }}
            animate={{ opacity: [0.4, 0.8, 0.4] }}
            transition={{ duration: 2.4, repeat: Infinity }}
            className="absolute inset-0 pointer-events-none rounded-xl"
            style={{
              boxShadow: `inset 0 0 14px ${accent}77`,
            }}
          />
        )}

        {/* Indicador de estado */}
        <span
          className={`absolute bottom-0 left-0 right-0 text-[8.5px] uppercase tracking-widest font-bold py-0.5 ${
            active
              ? 'text-emerald-200 bg-emerald-900/50'
              : a.available
                ? 'text-cyan-100 bg-black/50'
                : 'text-white/55 bg-black/55'
          }`}
        >
          {reasonLabel}
        </span>

        {/* Active buff pulse */}
        <AnimatePresence>
          {active && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.15, 0.5, 0.15] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.2, repeat: Infinity }}
              className="absolute inset-0 pointer-events-none rounded-xl bg-emerald-300/15"
            />
          )}
        </AnimatePresence>

        {/* Just used pulse ring */}
        {justUsed && (
          <motion.span
            key={`pulse-${technique.id}-${eventNonce}`}
            initial={{ scale: 0.5, opacity: 0.85 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="absolute inset-0 rounded-xl border pointer-events-none"
            style={{ borderColor: accent }}
          />
        )}
      </motion.button>

      <AnimatePresence>
        {tipOpen && (
          <TechniqueTooltip technique={technique} availability={a} accent={accent} />
        )}
      </AnimatePresence>
    </div>
  );
}
