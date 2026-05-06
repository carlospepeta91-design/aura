'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import { getComboTier, COMBO_TIER_LABEL } from '@/lib/gameMath';
import { useFxQuality } from '@/components/pixi/FxSettingsButton';
import { usePerfFlags } from '@/hooks/usePerfFlags';
import { useRenderCounter } from '@/hooks/useRenderCounter';
import type { TechniqueVisualKind } from '@/types/game';

// Pixi é client-only — evita SSR e quebra de build.
const PixiAuraStage = dynamic(() => import('@/components/pixi/PixiAuraStage'), {
  ssr: false,
});

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const fn = () => setReduced(mq.matches);
    mq.addEventListener?.('change', fn);
    return () => mq.removeEventListener?.('change', fn);
  }, []);
  return reduced;
}

export default function AuraCharacter() {
  useRenderCounter('AuraCharacter');
  const flags = usePerfFlags();
  const {
    currentFormId,
    forms,
    combo,
    critChance,
    clickNonce,
    critNonce,
    miniBossDefeatNonce,
    ascensionDefeatNonce,
    formChangeNonce,
    techniqueEventNonce,
    lastTechniqueVisualKind,
    activeTechniqueBuffs,
  } = useGameStore(
    useShallow((s) => ({
      currentFormId: s.currentFormId,
      forms: s.forms,
      combo: s.combo,
      critChance: s.critChance,
      clickNonce: s.clickNonce,
      critNonce: s.critNonce,
      miniBossDefeatNonce: s.miniBossDefeatNonce,
      ascensionDefeatNonce: s.ascensionDefeatNonce,
      formChangeNonce: s.formChangeNonce,
      techniqueEventNonce: s.techniqueEventNonce,
      lastTechniqueVisualKind: s.lastTechniqueVisualKind,
      activeTechniqueBuffs: s.activeTechniqueBuffs,
    })),
  );
  const clickCharacter = useGameStore((s) => s.clickCharacter);

  const [fxQuality] = useFxQuality();
  const reducedMotion = usePrefersReducedMotion();
  const pixiEnabled = fxQuality !== 'off' && !flags.disableParticles;
  const auraOff = flags.disableAura || flags.disableFramerMotionDuringGameplay;

  const form = forms.find((f) => f.id === currentFormId)!;
  const tier = getComboTier(combo);
  const meditationActive = activeTechniqueBuffs.some((b) => b.techniqueId === 'meditacao_rapida');
  const limitBreakActive = activeTechniqueBuffs.some((b) => b.techniqueId === 'quebra_de_limite');

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    clickCharacter(e.clientX, e.clientY);
  };

  // Visual intensity boost from combo tier
  const intensity = 1 + tier * 0.18;
  const pulseSpeed = Math.max(0.6, 1.6 - tier * 0.2);

  // Sparks (only shown at tier >= 2)
  const sparks = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => ({
        angle: (i / 8) * Math.PI * 2,
        delay: (i / 8) * 0.3,
      })),
    []
  );

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Pixi visual layer (client-only). Posicionada cobrindo a área da aura. */}
      {pixiEnabled && (
        <div
          className="absolute left-1/2 top-1/2 pointer-events-none"
          style={{
            width: 360,
            height: 360,
            transform: 'translate(-50%, -50%)',
            zIndex: 0,
          }}
        >
          <PixiAuraStage
            currentFormId={currentFormId}
            combo={combo}
            comboTier={tier}
            clickNonce={clickNonce}
            critNonce={critNonce}
            miniBossDefeatNonce={miniBossDefeatNonce}
            ascensionDefeatNonce={ascensionDefeatNonce}
            formChangeNonce={formChangeNonce}
            techniqueEventNonce={techniqueEventNonce}
            lastTechniqueVisualKind={lastTechniqueVisualKind}
            meditationActive={meditationActive}
            limitBreakActive={limitBreakActive}
            quality={fxQuality}
            reducedMotion={reducedMotion}
          />
        </div>
      )}

      {!pixiEnabled && lastTechniqueVisualKind && techniqueEventNonce > 0 && (
        <TechniqueFallbackPulse
          key={`${lastTechniqueVisualKind}-${techniqueEventNonce}`}
          visualKind={lastTechniqueVisualKind}
          color={form.auraGlow}
        />
      )}

      {/* Combo badge */}
      <AnimatePresence>
        {combo > 1 && (
          <motion.div
            key={`combo-${tier}`}
            initial={{ scale: 0.5, opacity: 0, y: 10 }}
            animate={{ scale: 1, opacity: 1, y: -8 }}
            exit={{ opacity: 0, y: -24 }}
            transition={{ type: 'spring', stiffness: 320, damping: 18 }}
            className="absolute -top-6 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center gap-1"
          >
            <div
              className="px-3 py-1 rounded-full bg-black/75 border backdrop-blur-sm flex items-center gap-2"
              style={{
                borderColor: tier >= 3 ? '#fb7185' : tier >= 1 ? '#fbbf24' : 'rgba(251,191,36,0.4)',
                boxShadow: `0 0 ${12 + tier * 6}px ${form.auraGlow}aa`,
              }}
            >
              <motion.span
                key={combo}
                initial={{ scale: 1.4 }}
                animate={{ scale: 1 }}
                transition={{ duration: 0.2 }}
                className="font-extrabold tabular-nums"
                style={{
                  color: tier >= 3 ? '#fda4af' : '#fde047',
                  fontSize: `${1.1 + tier * 0.15}rem`,
                  textShadow: `0 0 8px currentColor`,
                }}
              >
                x{combo}
              </motion.span>
              <span className="text-white/70 text-[10px] font-bold tracking-widest">
                COMBO
              </span>
            </div>
            {tier >= 1 && (
              <motion.div
                key={`label-${tier}`}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-[10px] font-black tracking-[0.3em]"
                style={{
                  color: tier >= 3 ? '#fb7185' : '#fbbf24',
                  textShadow: `0 0 6px currentColor`,
                }}
              >
                {COMBO_TIER_LABEL[tier]}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Outer aura (rotating) — CSS keyframe (GPU). */}
      {!auraOff && (
        <div
          className={`absolute w-72 h-72 rounded-full bg-gradient-to-br ${form.auraColor} blur-2xl aura-outer-spin`}
          style={
            {
              '--aura-spin-dur': `${24 / Math.max(0.6, intensity)}s`,
              '--aura-scale': `${1.15 * intensity}`,
            } as React.CSSProperties
          }
          aria-hidden
        />
      )}
      {auraOff && (
        <div
          className={`absolute w-72 h-72 rounded-full bg-gradient-to-br ${form.auraColor} blur-2xl opacity-80`}
          aria-hidden
        />
      )}

      {/* Inner pulsing aura — CSS keyframe (GPU). */}
      {!auraOff && (
        <div
          className="absolute w-56 h-56 rounded-full aura-inner-pulse"
          style={
            {
              background: `radial-gradient(circle, ${form.auraGlow}66 0%, transparent 70%)`,
              boxShadow: `0 0 ${60 + tier * 20}px ${20 + tier * 10}px ${form.auraGlow}33`,
              '--aura-pulse-dur': `${pulseSpeed}s`,
              '--aura-pulse-scale': `${1.08 * intensity}`,
            } as React.CSSProperties
          }
          aria-hidden
        />
      )}
      {auraOff && (
        <div
          className="absolute w-56 h-56 rounded-full"
          style={{
            background: `radial-gradient(circle, ${form.auraGlow}66 0%, transparent 70%)`,
            boxShadow: `0 0 ${60 + tier * 20}px ${20 + tier * 10}px ${form.auraGlow}33`,
          }}
          aria-hidden
        />
      )}

      {/* Sparks (combo tier 2+) — CSS keyframes ao invés de Framer. */}
      {!auraOff && tier >= 2 &&
        sparks.map((spark, i) => (
          <div
            key={i}
            className="absolute w-1.5 h-1.5 rounded-full pointer-events-none aura-spark"
            style={
              {
                background: form.particleColor,
                boxShadow: `0 0 8px ${form.particleColor}`,
                '--ang': `${spark.angle}rad`,
                '--delay': `${spark.delay}s`,
              } as React.CSSProperties
            }
            aria-hidden
          />
        ))}

      {/* Frenzy ring (tier 3+) — CSS keyframe. */}
      {!auraOff && tier >= 3 && (
        <div
          className="absolute w-80 h-80 rounded-full border-2 pointer-events-none aura-frenzy-spin"
          style={{
            borderColor: form.auraGlow,
            boxShadow: `0 0 30px ${form.auraGlow}`,
          }}
          aria-hidden
        />
      )}

      {/* Character button */}
      <motion.button
        onClick={handleClick}
        whileTap={{ scale: 0.9 }}
        whileHover={{ scale: 1.04 }}
        transition={{ type: 'spring', stiffness: 380, damping: 18 }}
        className="relative w-44 h-44 rounded-full focus:outline-none cursor-pointer"
        aria-label="Clicar no personagem"
      >
        <div
          className="w-full h-full rounded-full flex items-center justify-center relative overflow-hidden"
          style={{
            background: `radial-gradient(circle at 30% 30%, ${form.auraGlow}, #0f172a 75%)`,
            boxShadow: `inset 0 0 30px ${form.auraGlow}aa, 0 0 ${40 + tier * 15}px ${form.auraGlow}66`,
          }}
        >
          {auraOff ? (
            <div className="text-white/95 font-black text-7xl drop-shadow-[0_0_12px_rgba(255,255,255,0.6)]">
              気
            </div>
          ) : (
            <div className="text-white/95 font-black text-7xl drop-shadow-[0_0_12px_rgba(255,255,255,0.6)] aura-kanji-wobble">
              気
            </div>
          )}
          <div
            className="absolute top-2 left-2 w-16 h-16 rounded-full bg-white/30 blur-2xl"
            aria-hidden
          />
        </div>

        {/* Click pulse rings (re-keyed on every click via combo or lastClickAt) */}
        <ClickPulse formColor={form.auraGlow} keyStamp={combo} intensity={intensity} />
      </motion.button>

      {/* Form label + crit info */}
      <div className="mt-8 text-center">
        <div className="text-xs uppercase tracking-[0.3em] text-white/50 mb-1">
          Forma
        </div>
        <div
          className="text-2xl font-black tracking-wide"
          style={{
            color: form.auraGlow,
            textShadow: `0 0 12px ${form.auraGlow}88`,
          }}
        >
          {form.name}
        </div>
        <div className="mt-1 text-[10px] uppercase tracking-widest text-white/40">
          Crítico {(critChance * 100).toFixed(0)}%
        </div>
      </div>
    </div>
  );
}

function TechniqueFallbackPulse({
  visualKind,
  color,
}: {
  visualKind: TechniqueVisualKind;
  color: string;
}) {
  const scale = visualKind === 'aura_explosion' ? 2.2 : visualKind === 'limit_break' ? 2.5 : 1.8;
  const borderColor = visualKind === 'limit_break' ? '#22d3ee' : visualKind === 'meditation' ? '#a7f3d0' : color;

  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0.75 }}
      animate={{ scale, opacity: 0 }}
      transition={{ duration: visualKind === 'limit_break' ? 0.9 : 0.6, ease: 'easeOut' }}
      className="absolute w-48 h-48 rounded-full pointer-events-none border-2"
      style={{
        borderColor,
        boxShadow: `0 0 32px ${borderColor}`,
        zIndex: 1,
      }}
    />
  );
}

function ClickPulse({
  formColor,
  keyStamp,
  intensity,
}: {
  formColor: string;
  keyStamp: number;
  intensity: number;
}) {
  return (
    <AnimatePresence>
      <motion.div
        key={keyStamp}
        initial={{ scale: 1, opacity: 0.85 }}
        animate={{ scale: 1.7 * intensity, opacity: 0 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          border: `3px solid ${formColor}`,
          boxShadow: `0 0 24px ${formColor}`,
        }}
      />
    </AnimatePresence>
  );
}
