'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import {
  getPassivesForForm,
  FOCUS_LABEL,
  FOCUS_COLOR,
} from '@/data/passives';
import type { Passive } from '@/types/game';

export default function PassiveChoiceModal() {
  const show = useGameStore((s) => s.showPassiveChoiceModal);
  const formId = useGameStore((s) => s.pendingPassiveFormId);
  const forms = useGameStore((s) => s.forms);
  const choosePassive = useGameStore((s) => s.choosePassive);

  const form = formId ? forms.find((f) => f.id === formId) : null;
  const options = formId ? getPassivesForForm(formId) : [];

  return (
    <AnimatePresence>
      {show && form && options.length > 0 && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className="absolute inset-0 pointer-events-none"
            animate={{ opacity: [0.15, 0.45, 0.15] }}
            transition={{ duration: 3, repeat: Infinity }}
            style={{
              background: `radial-gradient(circle at center, ${form.auraGlow}33 0%, transparent 60%)`,
            }}
          />

          <motion.div
            className="relative z-10 max-w-3xl w-full"
            initial={{ scale: 0.7, y: 40, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.7, y: 30, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 220, damping: 22 }}
          >
            <div
              className="rounded-2xl border-2 p-6 sm:p-8 bg-gradient-to-b from-gray-900/95 to-black/95 backdrop-blur-xl"
              style={{
                borderColor: form.auraGlow,
                boxShadow: `0 0 80px ${form.auraGlow}99, inset 0 0 30px ${form.auraGlow}33`,
              }}
            >
              <div className="text-center mb-5">
                <div
                  className="text-[10px] uppercase tracking-[0.4em] mb-1"
                  style={{ color: form.auraGlow }}
                >
                  Despertar concluído
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-wider">
                  Escolha seu Passivo
                </h2>
                <p className="text-xs text-white/60 mt-2 max-w-md mx-auto">
                  Esta decisão define seu estilo de evolução em{' '}
                  <span style={{ color: form.auraGlow }}>{form.name}</span>.
                  O passivo escolhido fica permanente para esta forma.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {options.map((p) => (
                  <PassiveCard
                    key={p.id}
                    passive={p}
                    onChoose={() => choosePassive(p.id)}
                  />
                ))}
              </div>

              <p className="text-center text-[10px] uppercase tracking-widest text-white/30 mt-5">
                A escolha não pode ser desfeita nesta fase.
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function PassiveCard({
  passive,
  onChoose,
}: {
  passive: Passive;
  onChoose: () => void;
}) {
  const focusColor = FOCUS_COLOR[passive.focus];
  return (
    <motion.button
      type="button"
      onClick={onChoose}
      whileHover={{ y: -4, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      className="group relative text-left rounded-xl border bg-black/55 p-4 overflow-hidden focus:outline-none focus:ring-2"
      style={{
        borderColor: `${passive.accent}66`,
        boxShadow: `inset 0 0 18px ${passive.accent}22`,
      }}
    >
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition pointer-events-none"
        style={{
          background: `radial-gradient(circle at 50% 0%, ${passive.accent}33, transparent 70%)`,
        }}
      />

      <div className="flex items-center justify-between mb-2 relative">
        <div
          className="text-2xl"
          style={{ filter: `drop-shadow(0 0 8px ${passive.accent}aa)` }}
        >
          {passive.icon}
        </div>
        <span
          className="text-[9px] uppercase tracking-widest font-bold px-2 py-0.5 rounded border"
          style={{
            color: focusColor,
            borderColor: `${focusColor}66`,
            background: `${focusColor}15`,
          }}
        >
          {FOCUS_LABEL[passive.focus]}
        </span>
      </div>

      <h3
        className="font-extrabold text-base mb-1 relative"
        style={{ color: passive.accent }}
      >
        {passive.name}
      </h3>
      <p className="text-xs text-white/70 leading-snug relative">
        {passive.description}
      </p>

      <div
        className="mt-3 text-[10px] uppercase tracking-widest font-bold relative opacity-70 group-hover:opacity-100 transition"
        style={{ color: passive.accent }}
      >
        ▸ Escolher
      </div>
    </motion.button>
  );
}
