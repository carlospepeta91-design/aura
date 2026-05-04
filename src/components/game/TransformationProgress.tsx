'use client';

import { motion } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import { formatNumber } from '@/lib/formatters';
import GameCard from '@/components/ui/GameCard';

export default function TransformationProgress() {
  const totalKiEarned = useGameStore((s) => s.totalKiEarned);
  const enemiesDefeated = useGameStore((s) => s.enemiesDefeated);
  const currentFormId = useGameStore((s) => s.currentFormId);
  const forms = useGameStore((s) => s.forms);

  const currentIndex = forms.findIndex((f) => f.id === currentFormId);
  const nextForm = forms[currentIndex + 1];

  if (!nextForm) {
    return (
      <GameCard className="w-full" glowColor="#a78bfa">
        <div className="text-center py-2">
          <div className="text-[10px] uppercase tracking-widest text-white/50">
            Transformação
          </div>
          <div className="text-violet-300 font-bold">Forma máxima</div>
        </div>
      </GameCard>
    );
  }

  const req = nextForm.unlockRequirement ?? {};
  const kiReq = req.totalKiEarned ?? 0;
  const enemyReq = req.enemiesDefeated ?? 0;

  const kiPct = kiReq > 0 ? Math.min(100, (totalKiEarned / kiReq) * 100) : 100;
  const enemyPct = enemyReq > 0 ? Math.min(100, (enemiesDefeated / enemyReq) * 100) : 100;
  const overallPct = Math.min(kiPct, enemyPct);

  return (
    <GameCard className="w-full" glowColor={nextForm.auraGlow}>
      <div className="flex items-center justify-between mb-2">
        <div>
          <div className="text-[10px] uppercase tracking-widest text-white/50">
            Próxima Transformação
          </div>
          <div
            className="text-base font-extrabold"
            style={{
              color: nextForm.auraGlow,
              textShadow: `0 0 8px ${nextForm.auraGlow}88`,
            }}
          >
            {nextForm.name}
          </div>
        </div>
        <div className="text-xs text-white/60 tabular-nums">
          {overallPct.toFixed(0)}%
        </div>
      </div>

      <p className="text-xs text-white/60 italic mb-3">
        “{nextForm.description}”
      </p>

      <div className="space-y-2">
        <ProgressBar
          label="Ki acumulado"
          current={totalKiEarned}
          max={kiReq}
          color={nextForm.auraGlow}
        />
        <ProgressBar
          label="Inimigos derrotados"
          current={enemiesDefeated}
          max={enemyReq}
          color={nextForm.auraGlow}
        />
      </div>
    </GameCard>
  );
}

function ProgressBar({
  label,
  current,
  max,
  color,
}: {
  label: string;
  current: number;
  max: number;
  color: string;
}) {
  const pct = max > 0 ? Math.min(100, (current / max) * 100) : 100;
  return (
    <div>
      <div className="flex justify-between text-[10px] text-white/60 tabular-nums mb-0.5">
        <span>{label}</span>
        <span>
          {formatNumber(current)} / {formatNumber(max)}
        </span>
      </div>
      <div className="h-1.5 w-full bg-black/60 rounded-full overflow-hidden border border-white/10">
        <motion.div
          className="h-full rounded-full"
          initial={false}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.4 }}
          style={{
            background: `linear-gradient(90deg, ${color}88, ${color})`,
            boxShadow: `0 0 8px ${color}aa`,
          }}
        />
      </div>
    </div>
  );
}
