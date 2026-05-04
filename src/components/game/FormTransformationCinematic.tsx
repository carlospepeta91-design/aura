'use client';

// ============================================================
// FormTransformationCinematic — Cutscene única por forma.
// Renderiza efeitos visuais por algumas centenas de ms a alguns
// segundos antes do PassiveChoiceModal aparecer.
//
// Fluxo:
//   transform() => set pendingFormCinematicId
//   este componente renderiza animação correspondente
//   ao final, chama endFormCinematic() que abre PassiveChoiceModal
// ============================================================

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import { findFormCinematic } from '@/data/formCinematics';
import type { FormCinematic } from '@/data/formCinematics';

export default function FormTransformationCinematic() {
  const formId = useGameStore((s) => s.pendingFormCinematicId);
  const endCinematic = useGameStore((s) => s.endFormCinematic);

  const cinematic = formId ? findFormCinematic(formId) : null;

  // Fallback de segurança: se há um pendingFormCinematicId mas a cinemática
  // não foi encontrada (id antigo/inválido após migração de save), encerra
  // imediatamente para liberar PassiveChoiceModal e a UI.
  useEffect(() => {
    if (formId && !cinematic) {
      endCinematic();
    }
  }, [formId, cinematic, endCinematic]);

  useEffect(() => {
    if (!cinematic) return;
    const t = setTimeout(() => endCinematic(), cinematic.durationMs);
    return () => clearTimeout(t);
  }, [cinematic, endCinematic]);

  return (
    <AnimatePresence>
      {cinematic && (
        <motion.div
          key={cinematic.formId}
          className="fixed inset-0 z-[55] pointer-events-none overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4 }}
        >
          {/* Tela escurece */}
          <motion.div
            className="absolute inset-0 bg-black"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.85 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5 }}
          />
          {cinematic.theme === 'awakening_gold' && <AwakeningGold c={cinematic} />}
          {cinematic.theme === 'spacetime_break' && <SpacetimeBreak c={cinematic} />}
          {cinematic.theme === 'reality_curve' && <RealityCurve c={cinematic} />}
          {cinematic.theme === 'silver_silence' && <SilverSilence c={cinematic} />}

          {/* Texto principal sempre por cima */}
          <CinematicTitle c={cinematic} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function CinematicTitle({ c }: { c: FormCinematic }) {
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center text-center px-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: c.durationMs / 1000 / 2 - 0.5, duration: 0.6 }}
    >
      <motion.div
        className="text-[10px] uppercase tracking-[0.5em] mb-2"
        style={{ color: c.secondary }}
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ duration: 2, repeat: Infinity }}
      >
        ✦ Transformação ✦
      </motion.div>
      <h1
        className="text-3xl sm:text-5xl font-black tracking-[0.18em]"
        style={{
          color: c.primary,
          textShadow: `0 0 24px ${c.primary}, 0 0 60px ${c.primary}99`,
        }}
      >
        {c.title}
      </h1>
      {c.subtitle && (
        <p
          className="mt-3 text-sm sm:text-base italic"
          style={{ color: `${c.secondary}cc` }}
        >
          {c.subtitle}
        </p>
      )}
    </motion.div>
  );
}

// ---------------------------------------------------------------
// Tema: Desperto (chama dourada / aura acordando)
// ---------------------------------------------------------------
function AwakeningGold({ c }: { c: FormCinematic }) {
  return (
    <>
      {/* Aura dourada pulsante */}
      <motion.div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 55%, ${c.primary}66 0%, transparent 55%)`,
        }}
        animate={{ opacity: [0.3, 0.8, 0.4, 0.9, 0.3] }}
        transition={{ duration: c.durationMs / 1000, ease: 'easeOut' }}
      />

      {/* Rachaduras douradas (linhas radiais) */}
      <div className="absolute inset-0 flex items-center justify-center">
        {Array.from({ length: 8 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute origin-left"
            style={{
              width: '60vw',
              height: 2,
              top: '50%',
              left: '50%',
              background: `linear-gradient(90deg, ${c.primary}, transparent)`,
              boxShadow: `0 0 20px ${c.primary}`,
              rotate: `${(i / 8) * 360}deg`,
            }}
            initial={{ scaleX: 0, opacity: 0 }}
            animate={{ scaleX: [0, 1, 0.85], opacity: [0, 1, 0.7] }}
            transition={{
              duration: c.durationMs / 1000,
              delay: 0.2 + i * 0.05,
              ease: 'easeOut',
            }}
          />
        ))}
      </div>

      {/* Shockwave dourada */}
      {[0.4, 0.9, 1.6].map((delay, i) => (
        <motion.div
          key={i}
          className="absolute top-1/2 left-1/2 rounded-full -translate-x-1/2 -translate-y-1/2"
          style={{
            border: `${4 - i}px solid ${c.primary}`,
            boxShadow: `0 0 60px ${c.primary}`,
          }}
          initial={{ width: 0, height: 0, opacity: 0.9 }}
          animate={{ width: 1800, height: 1800, opacity: 0 }}
          transition={{ duration: 1.6, ease: 'easeOut', delay }}
        />
      ))}

      {/* Flash dourado breve */}
      <motion.div
        className="absolute inset-0"
        style={{ background: c.secondary }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.6, 0] }}
        transition={{ duration: 0.6, delay: 0.5 }}
      />

      {/* Brasas/partículas */}
      <div className="absolute inset-0 overflow-hidden">
        {Array.from({ length: 18 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full"
            style={{
              width: 4 + Math.random() * 4,
              height: 4 + Math.random() * 4,
              background: c.secondary,
              boxShadow: `0 0 12px ${c.primary}`,
              left: `${20 + Math.random() * 60}%`,
              top: `${100}%`,
            }}
            animate={{
              y: [-Math.random() * 800 - 200],
              opacity: [0, 1, 0],
              x: [0, (Math.random() - 0.5) * 80],
            }}
            transition={{
              duration: 2 + Math.random() * 1.5,
              delay: Math.random() * 1.5,
              ease: 'easeOut',
            }}
          />
        ))}
      </div>
    </>
  );
}

// ---------------------------------------------------------------
// Tema: Ascendente Azul (quebra do espaço-tempo)
// ---------------------------------------------------------------
function SpacetimeBreak({ c }: { c: FormCinematic }) {
  return (
    <>
      {/* Tempo desacelera: distorção sutil em scale + skew */}
      <motion.div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${c.primary}55 0%, transparent 60%)`,
          filter: 'blur(2px)',
        }}
        animate={{
          scale: [1, 1.05, 0.98, 1.03, 1],
          skewX: [0, 1, -1, 0.5, 0],
        }}
        transition={{ duration: c.durationMs / 1000, ease: 'easeInOut' }}
      />

      {/* Anéis ciano expandindo lentamente, quase travados */}
      {[0, 0.5, 1.1, 1.7, 2.3].map((delay, i) => (
        <motion.div
          key={i}
          className="absolute top-1/2 left-1/2 rounded-full -translate-x-1/2 -translate-y-1/2"
          style={{
            border: `${3 - (i % 3)}px solid ${c.primary}`,
            boxShadow: `0 0 50px ${c.primary}, inset 0 0 30px ${c.secondary}66`,
          }}
          initial={{ width: 100, height: 100, opacity: 0 }}
          animate={{ width: 1500, height: 1500, opacity: [0, 0.9, 0] }}
          transition={{ duration: 2.4, delay, ease: 'easeOut' }}
        />
      ))}

      {/* Linhas quebrando o espaço (rachaduras com gradiente) */}
      <div className="absolute inset-0 flex items-center justify-center">
        {Array.from({ length: 10 }).map((_, i) => {
          const angle = (i / 10) * 360 + Math.random() * 18;
          return (
            <motion.div
              key={i}
              className="absolute origin-left"
              style={{
                width: '70vw',
                height: 1.5,
                top: '50%',
                left: '50%',
                background: `linear-gradient(90deg, ${c.primary}ff, ${c.secondary}66, transparent)`,
                boxShadow: `0 0 24px ${c.primary}, 0 0 6px ${c.secondary}`,
                rotate: `${angle}deg`,
              }}
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{
                scaleX: [0, 1, 1, 0.9],
                opacity: [0, 1, 0.6, 0.3],
              }}
              transition={{
                duration: c.durationMs / 1000,
                delay: 0.4 + i * 0.08,
                ease: 'easeOut',
              }}
            />
          );
        })}
      </div>

      {/* Partículas "congeladas" no ar */}
      <div className="absolute inset-0 overflow-hidden">
        {Array.from({ length: 24 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full"
            style={{
              width: 3 + Math.random() * 4,
              height: 3 + Math.random() * 4,
              background: c.secondary,
              boxShadow: `0 0 10px ${c.primary}`,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
            }}
            animate={{
              opacity: [0, 1, 1, 1, 0],
              scale: [0.5, 1, 1, 1, 0.6],
            }}
            transition={{
              duration: c.durationMs / 1000,
              delay: 0.4 + Math.random() * 1.4,
              ease: 'linear',
            }}
          />
        ))}
      </div>

      {/* Flash ciano final */}
      <motion.div
        className="absolute inset-0"
        style={{ background: c.primary }}
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0, 0.7, 0] }}
        transition={{ duration: c.durationMs / 1000, times: [0, 0.55, 0.65, 1] }}
      />
    </>
  );
}

// ---------------------------------------------------------------
// Tema: Aura Divina (curvatura da realidade) — preparado
// ---------------------------------------------------------------
function RealityCurve({ c }: { c: FormCinematic }) {
  return (
    <>
      <motion.div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 60%, ${c.primary}55 0%, transparent 60%)`,
        }}
        animate={{ scale: [1, 1.1, 0.95, 1.05, 1], rotate: [0, 4, -3, 2, 0] }}
        transition={{ duration: c.durationMs / 1000 }}
      />
      {Array.from({ length: 6 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            width: 200 + i * 200,
            height: 200 + i * 200,
            border: `1.5px solid ${c.secondary}88`,
            boxShadow: `0 0 30px ${c.primary}66`,
          }}
          animate={{ rotate: i % 2 ? 360 : -360, opacity: [0, 0.8, 0.3] }}
          transition={{ duration: c.durationMs / 1000, ease: 'linear' }}
        />
      ))}
    </>
  );
}

// ---------------------------------------------------------------
// Tema: Reflexo Prateado (silêncio, preto e branco) — preparado
// ---------------------------------------------------------------
function SilverSilence({ c }: { c: FormCinematic }) {
  return (
    <>
      <motion.div
        className="absolute inset-0"
        style={{ background: '#000' }}
        animate={{ opacity: [0.4, 0.95, 0.7] }}
        transition={{ duration: c.durationMs / 1000 }}
      />
      <motion.div
        className="absolute inset-0"
        style={{ filter: 'grayscale(1) contrast(1.4)' }}
      />
      {Array.from({ length: 14 }).map((_, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{
            width: 60 + Math.random() * 80,
            height: 1,
            background: `linear-gradient(90deg, transparent, ${c.primary}, transparent)`,
            top: `${Math.random() * 100}%`,
            left: `${Math.random() * 100}%`,
            rotate: `${Math.random() * 360}deg`,
            boxShadow: `0 0 12px ${c.primary}`,
          }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 1, 0.4, 0], scale: [0, 1, 1.1, 0.9] }}
          transition={{ duration: c.durationMs / 1000, delay: Math.random() * 1.5 }}
        />
      ))}
    </>
  );
}
