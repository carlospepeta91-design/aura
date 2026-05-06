'use client';

import { motion } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import {
  calculatePrestigeMaxFragments,
  calculatePrestigeReward,
  getPrestigeRequirementChecks,
  isPrestigeUnlocked,
  prestigeBonusPercents,
} from '@/lib/gameMath';
import { formatNumber } from '@/lib/formatters';
import GameCard from '@/components/ui/GameCard';
import GameButton from '@/components/ui/GameButton';

const ACCENT = '#a78bfa';
const ACCENT_HOT = '#f0abfc';

export default function PrestigePanel() {
  const totalKiEarned = useGameStore((s) => s.totalKiEarned);
  const bossesDefeated = useGameStore((s) => s.bossesDefeated);
  const auraEssence = useGameStore((s) => s.auraEssence);
  const highestFormReached = useGameStore((s) => s.highestFormReached);
  const auraFragments = useGameStore((s) => s.auraFragments);
  const totalPrestiges = useGameStore((s) => s.totalPrestiges);
  const highestEnemyTierReached = useGameStore((s) => s.highestEnemyTierReached);
  const cutsceneStage = useGameStore((s) => s.prestigeCutsceneStage);
  const openPrestigeConfirm = useGameStore((s) => s.openPrestigeConfirm);

  const progressInput = {
    totalKiEarned,
    bossesDefeated,
    auraEssence,
    highestFormReached,
    highestEnemyTierReached,
    totalPrestiges,
  };

  const checks = getPrestigeRequirementChecks(progressInput);
  const unlocked = isPrestigeUnlocked(progressInput);
  const reward = unlocked ? calculatePrestigeReward(progressInput) : 0;
  const maxFragments = calculatePrestigeMaxFragments(progressInput);
  const { kiPct, damagePct } = prestigeBonusPercents(auraFragments);
  const inCutscene = cutsceneStage !== null;

  return (
    <GameCard className="w-full" glowColor={unlocked ? ACCENT_HOT : ACCENT}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div
          className="text-[10px] uppercase tracking-widest font-bold"
          style={{ color: unlocked ? ACCENT_HOT : ACCENT }}
        >
          ✦ Ruptura da Aura
        </div>
        <div className="text-[10px] text-white/40 tabular-nums">
          {totalPrestiges > 0 ? `Rupturas: ${totalPrestiges}` : 'Mecânica final'}
        </div>
      </div>

      {/* Bloco de status atual de fragmentos */}
      <div className="rounded-md border border-violet-400/20 bg-violet-500/5 px-2 py-1.5 mb-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] text-violet-200/80">Fragmentos de Aura</span>
          <span
            className="text-xl font-black tabular-nums"
            style={{ color: ACCENT_HOT, textShadow: `0 0 12px ${ACCENT}aa` }}
          >
            ✦ {formatNumber(auraFragments)}
          </span>
        </div>
        {auraFragments > 0 && (
          <div className="text-[10px] text-white/60 mt-0.5">
            Bônus permanente:{' '}
            <span className="text-amber-300 font-semibold">+{kiPct}% Ki</span>
            {' · '}
            <span className="text-rose-300 font-semibold">+{damagePct}% Dano</span>
          </div>
        )}
      </div>

      {!unlocked && (
        <>
          <p className="text-[11px] text-white/65 leading-snug mb-2">
            Reúna poder suficiente para romper sua aura e renascer mais forte.
          </p>
          <ul className="space-y-1">
            {checks.map((c, i) => (
              <li
                key={i}
                className={`flex items-center justify-between gap-2 text-[11px] ${
                  c.ok ? 'text-emerald-300' : 'text-white/65'
                }`}
              >
                <span className="flex items-center gap-1.5 truncate">
                  <span>{c.ok ? '✓' : '○'}</span>
                  <span className="truncate">{c.label}</span>
                </span>
                <span className="tabular-nums text-white/55">
                  {c.target > 1
                    ? `${formatNumber(c.current)} / ${formatNumber(c.target)}`
                    : c.ok
                    ? '✓'
                    : '—'}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}

      {unlocked && (
        <>
          <motion.p
            animate={{ opacity: [0.75, 1, 0.75] }}
            transition={{ duration: 2.4, repeat: Infinity }}
            className="text-sm font-bold leading-snug"
            style={{ color: ACCENT_HOT }}
          >
            Sua aura está saturada. Você pode rompê-la.
          </motion.p>
          <p className="text-[11px] text-white/65 leading-snug mt-1">
            Recompensa estimada:{' '}
            <span className="text-violet-200 font-extrabold">
              ✦ {formatNumber(reward)} Fragmento{reward === 1 ? '' : 's'}
            </span>
          </p>
          <p className="text-[10px] text-white/45 leading-snug mt-0.5">
            Limite atual: ✦ {formatNumber(maxFragments)} · tier máximo {formatNumber(highestEnemyTierReached)}
          </p>
          <p className="text-[10px] text-white/45 leading-snug mt-0.5">
            Após a Ruptura: +{(kiPct + reward * 5)}% Ki / +{(damagePct + reward * 3)}% Dano permanentes.
          </p>

          <GameButton
            variant="primary"
            disabled={inCutscene}
            onClick={openPrestigeConfirm}
            className="w-full mt-2 !bg-none"
            style={{
              background: `linear-gradient(180deg, ${ACCENT_HOT}, #6d28d9)`,
              boxShadow: `0 0 28px ${ACCENT}aa`,
            }}
          >
            <span
              className="inline-block px-2"
              style={{ textShadow: `0 0 10px ${ACCENT_HOT}` }}
            >
              ✦ Iniciar Ruptura
            </span>
          </GameButton>
        </>
      )}

      {totalPrestiges > 0 && !unlocked && (
        <p className="text-[10px] text-violet-300/80 mt-2 leading-snug">
          Use seus Fragmentos para acelerar sua próxima ascensão.
        </p>
      )}
    </GameCard>
  );
}
