'use client';

// ============================================================
// ForgeHammerStrike — animação cinematográfica de martelada.
// Usado tanto na compra de upgrades da Forja quanto na escolha
// de passivos. Bloqueia interação enquanto roda.
// ============================================================

import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  hammerStrike as playHammerStrike,
  forgeComplete as playForgeComplete,
} from '@/lib/forgeAudio';

interface Props {
  /** Cor de destaque (hex). */
  accent?: string;
  /** Título exibido durante a animação. */
  title?: string;
  /** Subtítulo discreto. */
  subtitle?: string;
  /** Liga/desliga a animação. Quando passa de false→true, dispara. */
  active: boolean;
  /** Callback chamado ao final da última batida. */
  onComplete: () => void;
  /** Callback chamado a cada batida (1-indexed). */
  onStrike?: (index: number) => void;
  /** Número de batidas (default 3). */
  strikes?: number;
  /** Cor secundária para faíscas (default = accent). */
  sparkAccent?: string;
  /** Texto exibido no momento da conclusão (default "Forja concluída!"). */
  completionText?: string;
  /** Se true, exibe variante "Obra-prima" (visual mais forte). */
  masterpiece?: boolean;
}

// Intervalo entre o início de cada martelada.
const STRIKE_INTERVAL_MS = 580;
// Duração do flash de impacto.
const STRIKE_FLASH_MS = 260;
// Delay antes do 1º golpe (entrada da overlay).
const ENTER_DELAY_MS = 160;
// Quanto tempo depois de o martelo começar a descer o impacto ocorre.
// Deve coincidir com o ponto mais baixo da animação (times[1] * duration).
const IMPACT_OFFSET_MS = 155;

const STAGE_TEXTS = [
  'Aquecendo núcleo…',
  'Canalizando aura…',
  'Selando golpe final…',
];

export default function ForgeHammerStrike({
  accent = '#f0abfc',
  title = 'Forjando…',
  subtitle,
  active,
  onComplete,
  onStrike,
  strikes = 3,
  sparkAccent,
  completionText = 'Forja concluída!',
  masterpiece = false,
}: Props) {
  const [strike, setStrike] = useState(0);
  const [flashAt, setFlashAt] = useState(0);
  // Guardamos se o último impacto foi o strike final (para o flash grande).
  const [flashIsFinal, setFlashIsFinal] = useState(false);
  const [done, setDone] = useState(false);

  const sparkColor = sparkAccent ?? accent;

  useEffect(() => {
    if (!active) {
      setStrike(0);
      setFlashAt(0);
      setFlashIsFinal(false);
      setDone(false);
      return;
    }
    setStrike(0);
    setFlashAt(0);
    setFlashIsFinal(false);
    setDone(false);
    let cancelled = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const enterT = setTimeout(() => {
      for (let i = 0; i < strikes; i += 1) {
        // Cada batida: inicia a descida do martelo imediatamente,
        // dispara flash+áudio quando o martelo chega ao ponto de impacto.
        const t = setTimeout(() => {
          if (cancelled) return;
          const idx = i + 1;
          setStrike(idx);        // martelo começa a descer
          if (onStrike) onStrike(idx);

          // Flash + áudio no momento do IMPACTO visual (não na partida).
          const impactT = setTimeout(() => {
            if (cancelled) return;
            setFlashAt(Date.now());
            setFlashIsFinal(idx === strikes);
            const intensity =
              idx === strikes ? 1.4 : 0.7 + (idx / strikes) * 0.4;
            playHammerStrike(intensity * (masterpiece ? 1.25 : 1));
          }, IMPACT_OFFSET_MS);
          timeouts.push(impactT);
        }, i * STRIKE_INTERVAL_MS);
        timeouts.push(t);
      }

      // Finalização: após o último impacto + tempo para o martelo subir.
      const finalT = setTimeout(
        () => {
          if (cancelled) return;
          setDone(true);
          playForgeComplete(masterpiece);
          const tail = setTimeout(() => {
            if (cancelled) return;
            onComplete();
          }, 320);
          timeouts.push(tail);
        },
        // last strike start + impact offset + hammer return + settle
        (strikes - 1) * STRIKE_INTERVAL_MS + IMPACT_OFFSET_MS + 520,
      );
      timeouts.push(finalT);
    }, ENTER_DELAY_MS);
    timeouts.push(enterT);

    return () => {
      cancelled = true;
      timeouts.forEach((t) => clearTimeout(t));
    };
    // active dispara o ciclo; demais não devem reiniciar no meio.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  const sparkSeeds = useMemo(
    () =>
      Array.from({ length: 18 }).map((_, i) => ({
        id: i,
        angle: (i / 18) * Math.PI * 2 + Math.random() * 0.6,
        dist: 60 + Math.random() * 90,
        delay: Math.random() * 0.05,
        size: 3 + Math.random() * 3.5,
      })),
    // Regeneramos as sementes a cada flash para variar o padrão de faíscas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [flashAt],
  );

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="forge-hammer-strike"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[120] flex items-center justify-center pointer-events-auto"
          style={{ background: 'radial-gradient(circle at center, rgba(0,0,0,0.55), rgba(0,0,0,0.85))' }}
          aria-live="polite"
        >
          {/* Vinheta quente */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at center, ${accent}22 0%, transparent 60%)`,
            }}
          />

          {/* Texto */}
          <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
            <div
              className="text-[10px] uppercase tracking-[0.5em] mb-1"
              style={{ color: `${accent}cc` }}
            >
              ⚒ Forja
            </div>
            <h3
              className="text-3xl sm:text-4xl font-black tracking-wider"
              style={{
                color: '#fff',
                textShadow: `0 0 18px ${accent}aa, 0 0 36px ${accent}66`,
              }}
            >
              {title}
            </h3>
            {subtitle && (
              <div className="text-xs text-white/60 mt-1">{subtitle}</div>
            )}

            {/* Texto de etapa */}
            <div
              key={`stage-${done ? 'done' : strike}`}
              className="mt-2 text-[11px] uppercase tracking-[0.35em] font-bold h-4"
              style={{ color: done ? accent : `${accent}cc` }}
            >
              {done
                ? masterpiece
                  ? 'OBRA-PRIMA CONCLUÍDA'
                  : completionText
                : strike > 0
                  ? STAGE_TEXTS[Math.min(strike - 1, STAGE_TEXTS.length - 1)]
                  : 'Preparando…'}
            </div>

            <div className="mt-2 flex justify-center gap-1.5">
              {Array.from({ length: strikes }).map((_, i) => (
                <span
                  key={i}
                  className="w-2 h-2 rounded-full"
                  style={{
                    background: i < strike ? accent : 'rgba(255,255,255,0.15)',
                    boxShadow: i < strike ? `0 0 10px ${accent}` : undefined,
                    transition: 'all 120ms ease-out',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Cena: bigorna + martelo — shake dispara no impacto (flashAt), não no início do strike */}
          <motion.div
            className="relative"
            animate={
              flashAt
                ? flashIsFinal
                  ? { x: [0, -10, 10, -6, 6, 0], y: [0, 8, -4, 2, 0] }
                  : { x: [0, -5, 5, -3, 3, 0], y: [0, 3, -2, 1, 0] }
                : { x: 0, y: 0 }
            }
            transition={{ duration: 0.30, ease: 'easeOut' }}
            key={`shake-${flashAt}`}
          >
            {/* Anvil */}
            <div className="relative w-64 h-44 sm:w-80 sm:h-52 flex items-end justify-center">
              {/* Glow base */}
              <div
                className="absolute bottom-2 left-1/2 -translate-x-1/2 w-56 h-10 rounded-full"
                style={{
                  background: `radial-gradient(ellipse at center, ${accent}66, transparent 70%)`,
                  filter: 'blur(8px)',
                }}
              />
              {/* Anvil body */}
              <div
                className="relative w-44 sm:w-56 h-24 rounded-md"
                style={{
                  background:
                    'linear-gradient(180deg, #4b5563 0%, #1f2937 60%, #0b1220 100%)',
                  boxShadow:
                    'inset 0 -8px 14px rgba(0,0,0,0.7), 0 6px 24px rgba(0,0,0,0.7)',
                }}
              >
                {/* Top plate */}
                <div
                  className="absolute -top-3 left-1/2 -translate-x-1/2 w-52 sm:w-64 h-6 rounded"
                  style={{
                    background:
                      'linear-gradient(180deg, #6b7280, #374151 60%, #111827)',
                    boxShadow: '0 4px 10px rgba(0,0,0,0.6)',
                  }}
                />
                {/* Hot metal */}
                <motion.div
                  className="absolute -top-5 left-1/2 -translate-x-1/2 w-20 sm:w-24 h-3 rounded-full"
                  style={{
                    background: `linear-gradient(90deg, #fef08a, ${accent}, #f97316)`,
                    boxShadow: `0 0 22px ${accent}, 0 0 40px #f97316aa`,
                  }}
                  animate={{ opacity: [0.7, 1, 0.7] }}
                  transition={{ duration: 0.9, repeat: Infinity }}
                />
              </div>
            </div>

            {/* Hammer — desce/sobe a cada strike. */}
            {/* Curva: descida rápida (easeIn) → impacto → subida suave (easeOut). */}
            {/* IMPACT_Y calibrado para a cabeça do martelo alcançar a superfície da bigorna. */}
            <motion.div
              className="absolute left-1/2 -translate-x-1/2 -top-24 sm:-top-28 origin-bottom"
              style={{ width: 92, height: 130, zIndex: 10 }}
              initial={{ y: 0, rotate: -16 }}
              animate={{
                y: strike > 0 ? [0, 132, 8, 0] : 0,
                rotate: strike > 0 ? [-16, 14, -12, -16] : -16,
              }}
              transition={{
                duration: strike === strikes ? 0.54 : 0.48,
                times: [0, 0.29, 0.60, 1],
                ease: ['easeIn', 'easeOut', 'easeInOut'],
              }}
              key={`hammer-${strike}`}
            >
              {/* Cabo */}
              <div
                className="absolute left-1/2 -translate-x-1/2 bottom-0 w-2 h-28 rounded-sm"
                style={{
                  background:
                    'linear-gradient(180deg, #92400e, #78350f 60%, #451a03)',
                  boxShadow: 'inset -1px 0 0 rgba(0,0,0,0.5)',
                }}
              />
              {/* Cabeça */}
              <div
                className="absolute left-1/2 -translate-x-1/2 top-0 w-20 h-10 rounded-md"
                style={{
                  background:
                    'linear-gradient(180deg, #9ca3af, #4b5563 60%, #111827)',
                  boxShadow:
                    '0 4px 12px rgba(0,0,0,0.7), inset 0 -3px 8px rgba(0,0,0,0.6)',
                }}
              />
            </motion.div>

            {/* Flash + faíscas */}
            <AnimatePresence>
              {flashAt > 0 && (
                <motion.div
                  key={`flash-${flashAt}`}
                  className="absolute left-1/2 -translate-x-1/2 -top-2 sm:-top-3 pointer-events-none"
                  initial={{
                    opacity: flashIsFinal ? 1 : 0.95,
                    scale: 0.3,
                  }}
                  animate={{
                    opacity: 0,
                    scale: flashIsFinal ? 2.4 : 1.7,
                  }}
                  transition={{
                    duration:
                      (flashIsFinal ? STRIKE_FLASH_MS * 1.7 : STRIKE_FLASH_MS) /
                      1000,
                  }}
                >
                  <div
                    className={
                      flashIsFinal
                        ? 'w-44 h-44 sm:w-56 sm:h-56 rounded-full -translate-x-1/2 -translate-y-1/2'
                        : 'w-28 h-28 sm:w-36 sm:h-36 rounded-full -translate-x-1/2 -translate-y-1/2'
                    }
                    style={{
                      background: `radial-gradient(circle, #fff 0%, ${accent} 35%, transparent 70%)`,
                      filter: 'blur(2px)',
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {/* Onda de choque na batida final */}
            <AnimatePresence>
              {flashAt > 0 && flashIsFinal && (
                <motion.div
                  key={`ring-${flashAt}`}
                  className="absolute left-1/2 -translate-x-1/2 -top-2 sm:-top-3 pointer-events-none"
                  initial={{ opacity: 0.85, scale: 0.2 }}
                  animate={{ opacity: 0, scale: masterpiece ? 3.6 : 2.4 }}
                  transition={{ duration: 0.7, ease: 'easeOut' }}
                  style={{ originX: 0.5, originY: 0.5 }}
                >
                  <div
                    className="w-40 h-40 sm:w-52 sm:h-52 rounded-full border-2 -translate-x-1/2 -translate-y-1/2"
                    style={{
                      borderColor: accent,
                      boxShadow: `0 0 28px ${accent}, inset 0 0 18px ${accent}aa`,
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            {flashAt > 0 && (
              <div
                key={`sparks-${flashAt}`}
                className="absolute left-1/2 top-2 -translate-x-1/2 pointer-events-none"
              >
                {sparkSeeds.map((s) => {
                  const dx = Math.cos(s.angle) * s.dist;
                  const dy = Math.sin(s.angle) * s.dist * 0.7 - 30;
                  return (
                    <motion.span
                      key={s.id}
                      className="absolute block rounded-full"
                      style={{
                        width: s.size,
                        height: s.size,
                        background: `radial-gradient(circle, #fff, ${sparkColor})`,
                        boxShadow: `0 0 8px ${sparkColor}`,
                      }}
                      initial={{ x: 0, y: 0, opacity: 1 }}
                      animate={{ x: dx, y: dy, opacity: 0 }}
                      transition={{ duration: 0.55, delay: s.delay, ease: 'easeOut' }}
                    />
                  );
                })}
              </div>
            )}
          </motion.div>

          {/* Pulso final ao concluir */}
          <AnimatePresence>
            {done && (
              <motion.div
                key="done-pulse"
                className="absolute inset-0 pointer-events-none"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.55, 0] }}
                transition={{ duration: 0.5 }}
                style={{
                  background: `radial-gradient(circle at center, ${accent}55, transparent 70%)`,
                }}
              />
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
