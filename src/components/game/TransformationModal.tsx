'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import GameButton from '@/components/ui/GameButton';
import type { FormId } from '@/types/game';

const AWAKEN_COPY: Partial<Record<FormId, string>> = {
  desperto: 'A AURA DESPERTOU',
  ascendente_azul: 'A RESSONÂNCIA AZUL DESPERTOU',
};

export default function TransformationModal() {
  const show = useGameStore((s) => s.showTransformationModal);
  const pendingId = useGameStore((s) => s.pendingTransformFormId);
  const forms = useGameStore((s) => s.forms);
  const transform = useGameStore((s) => s.transform);
  const closeModal = useGameStore((s) => s.closeTransformationModal);

  const form = pendingId ? forms.find((f) => f.id === pendingId) : null;

  return (
    <AnimatePresence>
      {show && form && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* White flash on entry */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            initial={{ opacity: 0.95, backgroundColor: form.auraGlow }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}
          />

          {/* Multiple shockwaves */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            {[0, 0.25, 0.5].map((delay, i) => (
              <motion.div
                key={i}
                className="absolute rounded-full"
                initial={{ width: 0, height: 0, opacity: 0.85 }}
                animate={{ width: 1500, height: 1500, opacity: 0 }}
                transition={{ duration: 1.6, ease: 'easeOut', delay }}
                style={{
                  border: `${4 - i}px solid ${form.auraGlow}`,
                  boxShadow: `0 0 80px ${form.auraGlow}`,
                }}
              />
            ))}
          </div>

          {/* Radial pulses */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            animate={{ opacity: [0.2, 0.6, 0.2] }}
            transition={{ duration: 1.6, repeat: Infinity }}
            style={{
              background: `radial-gradient(circle at center, ${form.auraGlow}55 0%, transparent 60%)`,
            }}
          />

          {/* Beams of light */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            {Array.from({ length: 12 }).map((_, i) => (
              <motion.div
                key={i}
                className="absolute top-1/2 left-1/2 origin-left"
                style={{
                  width: '60vw',
                  height: 2,
                  background: `linear-gradient(90deg, ${form.auraGlow}, transparent)`,
                  rotate: `${(i / 12) * 360}deg`,
                  boxShadow: `0 0 12px ${form.auraGlow}`,
                }}
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: [0, 1, 0.7], opacity: [0, 0.9, 0.4] }}
                transition={{
                  duration: 2,
                  repeat: Infinity,
                  repeatType: 'reverse',
                  delay: (i / 12) * 0.4,
                }}
              />
            ))}
          </div>

          {/* Modal content */}
          <motion.div
            className="relative z-10 max-w-md w-full"
            initial={{ scale: 0.5, y: 60, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.6, y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 20, delay: 0.2 }}
          >
            <div
              className="rounded-2xl border-2 p-6 text-center bg-gradient-to-b from-gray-900/95 to-black/95 backdrop-blur-xl"
              style={{
                borderColor: form.auraGlow,
                boxShadow: `0 0 100px ${form.auraGlow}cc, inset 0 0 40px ${form.auraGlow}44`,
              }}
            >
              <motion.div
                className="text-[10px] uppercase tracking-[0.4em] mb-2"
                style={{ color: form.auraGlow }}
                animate={{ opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 1.4, repeat: Infinity }}
              >
                ⚡ Ascensão Desbloqueada ⚡
              </motion.div>

              <motion.h2
                className="text-2xl font-black mb-1 tracking-[0.2em]"
                style={{ color: '#fff' }}
                initial={{ letterSpacing: '0em', opacity: 0 }}
                animate={{ letterSpacing: '0.2em', opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.3 }}
              >
                {AWAKEN_COPY[form.id] ?? 'UMA NOVA FORMA EMERGE'}
              </motion.h2>

              <motion.h1
                className="text-5xl font-black mb-3 mt-2"
                style={{
                  color: form.auraGlow,
                  textShadow: `0 0 22px ${form.auraGlow}, 0 0 50px ${form.auraGlow}88`,
                }}
                initial={{ scale: 0.4 }}
                animate={{ scale: [0.4, 1.25, 1] }}
                transition={{ duration: 0.9, delay: 0.4 }}
              >
                {form.name}
              </motion.h1>

              <p className="text-white/80 italic mb-4 text-sm">
                {form.description}
              </p>

              <div className="grid grid-cols-2 gap-2 mb-5">
                <StatBlock label="Multiplicador" value={`×${form.multiplier}`} accent="#fbbf24" />
                <StatBlock label="Aura" value="Ativa" accent={form.auraGlow} />
              </div>

              <div className="flex flex-col gap-2">
                <GameButton
                  variant="primary"
                  onClick={() => transform(form.id)}
                  className="w-full !py-3 !text-base"
                >
                  Transformar Agora
                </GameButton>
                <button
                  onClick={closeModal}
                  className="text-xs text-white/40 hover:text-white/70 transition"
                >
                  Mais tarde
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StatBlock({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div
      className="rounded-lg border bg-black/40 px-3 py-2"
      style={{ borderColor: `${accent}55`, boxShadow: `inset 0 0 12px ${accent}22` }}
    >
      <div className="text-[9px] uppercase tracking-widest text-white/50">
        {label}
      </div>
      <div className="font-black text-lg tabular-nums" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}
