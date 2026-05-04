'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { TECHNIQUES } from '@/data/techniques';
import { useGameStore } from '@/store/gameStore';
import { formatNumber } from '@/lib/formatters';
import GameCard from '@/components/ui/GameCard';

function formatCooldown(ms: number): string {
  if (ms <= 0) return '';
  return `${Math.ceil(ms / 1000)}s`;
}

export default function TechniqueBar() {
  const activateTechnique = useGameStore((s) => s.useTechnique);
  const getAvailability = useGameStore((s) => s.getTechniqueAvailability);
  const activeTechniqueBuffs = useGameStore((s) => s.activeTechniqueBuffs);
  const lastTechniqueUsed = useGameStore((s) => s.lastTechniqueUsed);
  const techniqueEventNonce = useGameStore((s) => s.techniqueEventNonce);

  const activeByTechnique = new Set(activeTechniqueBuffs.map((b) => b.techniqueId));

  return (
    <GameCard className="w-full p-3" glowColor="#22d3ee">
      <div className="flex items-center justify-between gap-3 mb-2">
        <div>
          <div className="text-[10px] uppercase tracking-[0.28em] text-cyan-200/70 font-bold">
            Técnicas de Aura
          </div>
          <div className="text-[11px] text-white/45">
            Habilidades ativas com cooldown — sem afetar o save.
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {TECHNIQUES.map((technique) => {
          const a = getAvailability(technique.id);
          if (!a) return null;

          const cooldownText = formatCooldown(a.cooldownRemainingMs);
          const active = activeByTechnique.has(technique.id);
          const justUsed = lastTechniqueUsed === technique.id;
          const locked = !a.unlocked;

          const reasonLabel =
            a.reason === 'locked'
              ? 'Bloqueada'
              : a.reason === 'cooldown'
                ? cooldownText
                : a.reason === 'no_ki'
                  ? 'Sem Ki'
                  : a.reason === 'no_essence'
                    ? 'Sem Essência'
                    : active
                      ? 'Ativa'
                      : 'Pronta';

          const costParts = [
            a.kiCost > 0 ? `${formatNumber(a.kiCost)} Ki` : null,
            a.auraEssenceCost > 0 ? `${a.auraEssenceCost} Essência` : null,
          ].filter(Boolean);

          return (
            <motion.button
              key={technique.id}
              onClick={() => activateTechnique(technique.id)}
              disabled={!a.available}
              title={`${technique.name}: ${technique.description}`}
              aria-label={`Usar técnica ${technique.name}`}
              whileHover={a.available ? { scale: 1.03 } : undefined}
              whileTap={a.available ? { scale: 0.96 } : undefined}
              animate={justUsed ? { boxShadow: ['0 0 0px rgba(34,211,238,0)', '0 0 22px rgba(34,211,238,0.8)', '0 0 0px rgba(34,211,238,0)'] } : undefined}
              transition={{ duration: 0.55 }}
              className={`relative overflow-hidden rounded-xl border px-2.5 py-2 text-left min-h-[92px] transition ${
                a.available
                  ? 'bg-cyan-500/15 border-cyan-300/35 hover:bg-cyan-400/20 text-white'
                  : locked
                    ? 'bg-slate-950/50 border-white/5 text-white/35'
                    : 'bg-slate-900/70 border-white/10 text-white/65'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-2xl leading-none drop-shadow-[0_0_10px_rgba(255,255,255,0.45)]">
                  {technique.icon}
                </span>
                <span
                  className={`text-[10px] uppercase tracking-widest font-bold ${
                    a.available ? 'text-cyan-200' : active ? 'text-emerald-200' : 'text-white/45'
                  }`}
                >
                  {reasonLabel}
                </span>
              </div>

              <div className="mt-2 font-black text-xs sm:text-[13px] leading-tight">
                {technique.name}
              </div>
              <div className="mt-1 text-[10px] leading-snug text-white/50 line-clamp-2">
                {locked ? `Desbloqueia em ${technique.unlockFormId.replace('_', ' ')}` : technique.description}
              </div>
              <div className="mt-2 text-[10px] text-white/45">
                {costParts.length > 0 ? costParts.join(' • ') : 'Sem custo'}
              </div>

              {a.cooldownRemainingMs > 0 && (
                <div
                  className="absolute bottom-0 left-0 h-1 bg-cyan-300/60"
                  style={{ width: `${Math.max(4, (a.cooldownRemainingMs / technique.cooldownMs) * 100)}%` }}
                />
              )}

              <AnimatePresence>
                {active && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0.35, 0.75, 0.35] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 1.2, repeat: Infinity }}
                    className="absolute inset-0 pointer-events-none bg-emerald-300/10"
                  />
                )}
              </AnimatePresence>

              {justUsed && (
                <motion.span
                  key={`${technique.id}-${techniqueEventNonce}`}
                  initial={{ scale: 0.4, opacity: 0.8 }}
                  animate={{ scale: 1.7, opacity: 0 }}
                  transition={{ duration: 0.45 }}
                  className="absolute inset-0 rounded-xl border border-cyan-200/70 pointer-events-none"
                />
              )}
            </motion.button>
          );
        })}
      </div>
    </GameCard>
  );
}
