'use client';

import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import { formatNumber } from '@/lib/formatters';
import { PRESTIGE_CUTSCENE } from '@/data/prestige';

const ACCENT = '#a78bfa';
const ACCENT_HOT = '#f0abfc';

/**
 * Cutscene cinematográfica da Ruptura da Aura.
 * Estágios: concentrate → flash (reset acontece aqui) → rewind → banner.
 * Bloqueia toda interação do jogo enquanto está ativa.
 */
export default function PrestigeCutscene() {
  const showConfirm = useGameStore((s) => s.showPrestigeConfirm);
  const stage = useGameStore((s) => s.prestigeCutsceneStage);
  const pendingFragments = useGameStore((s) => s.pendingPrestigeFragments);
  const startPrestigeCutscene = useGameStore((s) => s.startPrestigeCutscene);
  const closePrestigeConfirm = useGameStore((s) => s.closePrestigeConfirm);
  const setPrestigeCutsceneStage = useGameStore((s) => s.setPrestigeCutsceneStage);
  const applyPrestigeReset = useGameStore((s) => s.applyPrestigeReset);
  const triggerShake = useGameStore((s) => s.triggerShake);

  // Avança automaticamente os estágios da cutscene.
  useEffect(() => {
    if (stage === null) return;

    if (stage === 'concentrate') {
      // Acumula tensão, depois flash branco.
      const t1 = setTimeout(() => triggerShake(0.7), PRESTIGE_CUTSCENE.concentrate - 200);
      const t2 = setTimeout(
        () => setPrestigeCutsceneStage('flash'),
        PRESTIGE_CUTSCENE.concentrate
      );
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }

    if (stage === 'flash') {
      // Reset real acontece no início do flash branco.
      applyPrestigeReset();
      const t = setTimeout(
        () => setPrestigeCutsceneStage('rewind'),
        PRESTIGE_CUTSCENE.flash
      );
      return () => clearTimeout(t);
    }

    if (stage === 'rewind') {
      const t = setTimeout(
        () => setPrestigeCutsceneStage('banner'),
        PRESTIGE_CUTSCENE.rewind
      );
      return () => clearTimeout(t);
    }

    if (stage === 'banner') {
      const t = setTimeout(
        () => setPrestigeCutsceneStage(null),
        PRESTIGE_CUTSCENE.banner
      );
      return () => clearTimeout(t);
    }
  }, [stage, applyPrestigeReset, setPrestigeCutsceneStage, triggerShake]);

  return (
    <>
      {/* ============== Modal de confirmação ============== */}
      <AnimatePresence>
        {showConfirm && stage === null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
            onClick={closePrestigeConfirm}
          >
            <motion.div
              initial={{ scale: 0.92, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 16 }}
              transition={{ type: 'spring', stiffness: 240, damping: 22 }}
              onClick={(e) => e.stopPropagation()}
              className="max-w-md w-full rounded-2xl border-2 p-6 text-center"
              style={{
                borderColor: ACCENT,
                background:
                  'linear-gradient(180deg, rgba(76,29,149,0.55), rgba(2,6,23,0.95))',
                boxShadow: `0 0 60px ${ACCENT}66`,
              }}
            >
              <div
                className="text-[10px] uppercase tracking-[0.4em] mb-2"
                style={{ color: ACCENT_HOT }}
              >
                Ruptura da Aura
              </div>
              <h2
                className="text-2xl font-black mb-3"
                style={{
                  color: ACCENT_HOT,
                  textShadow: `0 0 18px ${ACCENT}`,
                }}
              >
                Confirmar Ruptura?
              </h2>
              <p className="text-sm text-white/80 leading-relaxed mb-3">
                Você está prestes a romper sua aura e reiniciar sua jornada. Seu
                Ki, upgrades, forma e passivos desta run serão resetados, mas
                você receberá Fragmentos de Aura permanentes.
              </p>
              <div className="rounded-lg border border-violet-400/30 bg-violet-500/10 px-4 py-3 mb-4">
                <div className="text-[10px] uppercase tracking-widest text-violet-200/70">
                  Recompensa
                </div>
                <div
                  className="text-3xl font-black tabular-nums"
                  style={{ color: ACCENT_HOT, textShadow: `0 0 16px ${ACCENT}` }}
                >
                  ✦ {formatNumber(pendingFragments)}
                </div>
                <div className="text-[11px] text-white/60 mt-1">
                  +{pendingFragments * 5}% Ki · +{pendingFragments * 3}% Dano
                  (permanentes acumulativos)
                </div>
              </div>

              <div className="flex gap-2 justify-center">
                <button
                  onClick={closePrestigeConfirm}
                  className="px-4 py-2 rounded-lg text-sm font-semibold border border-white/15 bg-white/5 text-white/80 hover:bg-white/10 transition"
                >
                  Cancelar
                </button>
                <button
                  onClick={startPrestigeCutscene}
                  className="px-5 py-2 rounded-lg text-sm font-extrabold text-white transition"
                  style={{
                    background: `linear-gradient(180deg, ${ACCENT_HOT}, #6d28d9)`,
                    boxShadow: `0 0 22px ${ACCENT}aa`,
                    textShadow: `0 0 8px ${ACCENT_HOT}`,
                  }}
                >
                  ✦ Romper Aura
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ============== Cutscene fullscreen ============== */}
      <AnimatePresence>
        {stage !== null && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[90] pointer-events-auto select-none"
            // Bloqueia cliques no jogo enquanto a cutscene roda.
            onClickCapture={(e) => e.stopPropagation()}
          >
            {/* Fundo escurecendo durante concentrate */}
            <motion.div
              className="absolute inset-0 bg-black"
              initial={{ opacity: 0.4 }}
              animate={{ opacity: stage === 'concentrate' ? 0.85 : stage === 'rewind' ? 0.7 : stage === 'banner' ? 0.65 : 0 }}
              transition={{ duration: 0.6 }}
            />

            {/* === ESTÁGIO 1: CONCENTRATE === */}
            {stage === 'concentrate' && <ConcentrateStage />}

            {/* === ESTÁGIO 2: FLASH BRANCO === */}
            {stage === 'flash' && (
              <motion.div
                className="absolute inset-0"
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 1, 1, 0.85] }}
                transition={{ duration: PRESTIGE_CUTSCENE.flash / 1000, ease: 'easeOut' }}
                style={{
                  background:
                    'radial-gradient(circle at 50% 50%, #ffffff 0%, #fce7f3 30%, #ffffff 60%, #ffffff 100%)',
                }}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: [0, 1, 1, 0], scale: [0.9, 1, 1.05, 1.1] }}
                  transition={{ duration: PRESTIGE_CUTSCENE.flash / 1000 }}
                  className="absolute inset-0 flex items-center justify-center"
                >
                  <div
                    className="text-5xl sm:text-7xl font-black tracking-[0.2em]"
                    style={{
                      color: '#6d28d9',
                      textShadow: '0 0 30px #f0abfc, 0 0 60px #a78bfa',
                    }}
                  >
                    A AURA SE ROMPEU
                  </div>
                </motion.div>
              </motion.div>
            )}

            {/* === ESTÁGIO 3: REWIND === */}
            {stage === 'rewind' && <RewindStage />}

            {/* === ESTÁGIO 4: BANNER FRAGMENTOS === */}
            {stage === 'banner' && <BannerStage fragments={pendingFragments} />}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

// ============================================================
// Sub-componentes da cutscene (mantidos enxutos: poucos nós)
// ============================================================

function ConcentrateStage() {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="absolute inset-0 flex items-center justify-center"
    >
      {/* Aura comprimindo no centro */}
      <motion.div
        initial={{ scale: 1.6, opacity: 0.9 }}
        animate={{ scale: [1.6, 1.1, 0.5, 0.18], opacity: [0.9, 1, 1, 1] }}
        transition={{ duration: PRESTIGE_CUTSCENE.concentrate / 1000, ease: 'easeIn' }}
        className="absolute w-[420px] h-[420px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, #f0abfc 0%, #a78bfa 35%, #6d28d9 65%, transparent 80%)',
          filter: 'blur(8px)',
          boxShadow: '0 0 120px #a78bfa, 0 0 240px #6d28d9',
        }}
      />
      {/* Núcleo branco */}
      <motion.div
        initial={{ scale: 0.4, opacity: 0.4 }}
        animate={{ scale: [0.4, 0.8, 1.2], opacity: [0.4, 0.9, 1] }}
        transition={{ duration: PRESTIGE_CUTSCENE.concentrate / 1000, ease: 'easeIn' }}
        className="absolute w-24 h-24 rounded-full bg-white"
        style={{ boxShadow: '0 0 80px #ffffff, 0 0 160px #f0abfc' }}
      />
      {/* Shockwaves (3 anéis, leves) */}
      {[0, 0.3, 0.6].map((d, i) => (
        <motion.div
          key={i}
          initial={{ scale: 0.2, opacity: 0 }}
          animate={{ scale: [0.2, 2.4], opacity: [0, 0.7, 0] }}
          transition={{
            duration: 1.4,
            delay: d,
            repeat: Infinity,
            repeatDelay: 0.2,
            ease: 'easeOut',
          }}
          className="absolute w-64 h-64 rounded-full border-2"
          style={{ borderColor: '#a78bfa', filter: 'blur(1px)' }}
        />
      ))}
      {/* Texto sutil */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: [0, 1, 1], y: 0 }}
        transition={{ duration: 1.2 }}
        className="absolute bottom-[18%] text-[11px] uppercase tracking-[0.5em] text-violet-200/80"
      >
        concentrando aura…
      </motion.div>
    </motion.div>
  );
}

function RewindStage() {
  // Linhas verticais "rebobinando" — limitadas a 12 elementos (perf).
  const lines = Array.from({ length: 12 });
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="absolute inset-0 overflow-hidden"
    >
      {/* Background suave roxo */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(76,29,149,0.4), rgba(2,6,23,0.9))',
        }}
      />
      {lines.map((_, i) => (
        <motion.div
          key={i}
          initial={{ x: '110%', opacity: 0 }}
          animate={{ x: '-110%', opacity: [0, 0.8, 0] }}
          transition={{
            duration: 0.7 + (i % 3) * 0.15,
            delay: (i * 0.06) % 0.6,
            repeat: Infinity,
            ease: 'linear',
          }}
          className="absolute h-px"
          style={{
            top: `${(i * 7 + 8) % 95}%`,
            left: 0,
            right: 0,
            background:
              'linear-gradient(90deg, transparent, #f0abfc, #a78bfa, transparent)',
            filter: 'blur(0.5px)',
            boxShadow: '0 0 8px #a78bfa',
          }}
        />
      ))}
      {/* Números rebobinando */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 1, 0.5, 0] }}
        transition={{ duration: PRESTIGE_CUTSCENE.rewind / 1000 }}
        className="absolute inset-0 flex items-center justify-center"
      >
        <motion.div
          animate={{ scale: [1, 1.05, 1] }}
          transition={{ duration: 0.6, repeat: Infinity }}
          className="text-3xl sm:text-5xl font-black tracking-widest text-violet-200"
          style={{ textShadow: '0 0 20px #a78bfa' }}
        >
          ◀◀ REBOBINANDO ◀◀
        </motion.div>
      </motion.div>
    </motion.div>
  );
}

function BannerStage({ fragments }: { fragments: number }) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="absolute inset-0 flex items-center justify-center"
    >
      <motion.div
        initial={{ scale: 0.7, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ type: 'spring', stiffness: 240, damping: 22 }}
        className="px-10 py-6 rounded-2xl border-2 text-center"
        style={{
          borderColor: ACCENT_HOT,
          background:
            'linear-gradient(180deg, rgba(76,29,149,0.7), rgba(2,6,23,0.9))',
          boxShadow: `0 0 80px ${ACCENT}cc`,
        }}
      >
        <div
          className="text-[10px] uppercase tracking-[0.5em] mb-1"
          style={{ color: ACCENT_HOT }}
        >
          Renascimento
        </div>
        <div
          className="text-5xl sm:text-6xl font-black tabular-nums"
          style={{
            color: ACCENT_HOT,
            textShadow: `0 0 24px ${ACCENT}, 0 0 48px ${ACCENT}`,
          }}
        >
          +{formatNumber(fragments)}
        </div>
        <div className="text-base font-bold text-violet-100 mt-1">
          Fragmento{fragments === 1 ? '' : 's'} de Aura
        </div>
        <div className="text-[11px] text-white/70 mt-2">
          Você renasce mais forte. Sua aura agora carrega ecos de quem você foi.
        </div>
      </motion.div>
    </motion.div>
  );
}
