'use client';

import { useEffect, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import { formatNumber } from '@/lib/formatters';
import GameCard from '@/components/ui/GameCard';
import { BOSS_INTERVAL } from '@/data/enemies';
import { BOSS_TIMER_MS } from '@/store/gameStore';
import { estimatePlayerDps, estimateBossPreparedness } from '@/lib/gameMath';
import { useRenderCounter } from '@/hooks/useRenderCounter';
import type { EnemyStatusKind } from '@/types/game';

const STATUS_UI: Record<
  EnemyStatusKind,
  { label: string; icon: string; color: string; background: string; tooltipRule: string }
> = {
  bleed: {
    label: 'Sangramento',
    icon: '🩸',
    color: '#fb7185',
    background: 'linear-gradient(135deg, rgba(127,29,29,0.72), rgba(15,23,42,0.72))',
    tooltipRule: 'Ruptura Carmesim: clique manual aplica dano elemental por segundo durante 5s. Acumula até 3 vezes e reaplicar renova a duração.',
  },
  burn: {
    label: 'Queimação',
    icon: '🔥',
    color: '#fb923c',
    background: 'linear-gradient(135deg, rgba(154,52,18,0.72), rgba(30,27,75,0.62))',
    tooltipRule: 'Aura Incandescente: 20% ao clicar, causa 1.5x Dano Elemental por segundo durante 5s. Não acumula nem renova enquanto ativa.',
  },
};

export default function EnemyPanel() {
  useRenderCounter('EnemyPanel');
  const enemy = useGameStore((s) => s.currentEnemy);
  const enemiesDefeated = useGameStore((s) => s.enemiesDefeated);
  const bossTimerStartedAt = useGameStore((s) => s.bossTimerStartedAt);
  const forgeSceneOpen = useGameStore((s) => s.forgeSceneOpen);
  const gamePauseStartedAt = useGameStore((s) => s.gamePauseStartedAt);
  const stats = useGameStore(
    useShallow((s) => ({
      clickDamage: s.clickDamage,
      autoDamagePerSecond: s.autoDamagePerSecond,
      critChance: s.critChance,
      critMultiplier: s.critMultiplier,
    })),
  );
  const activeEnemyStatuses = useGameStore((s) => s.activeEnemyStatuses);
  const hpPct = Math.max(0, (enemy.hp / enemy.maxHp) * 100);

  const isBoss = enemy.isBoss;
  const isAscension = enemy.kind === 'ascensionBoss';
  const accent = isAscension
    ? (enemy.accent ?? '#22d3ee')
    : isBoss
      ? '#fde047'
      : '#f43f5e';

  const tillBoss = (BOSS_INTERVAL - (enemiesDefeated % BOSS_INTERVAL)) % BOSS_INTERVAL;
  const timerMs = enemy.timerMs ?? BOSS_TIMER_MS;

  // Timer 1Hz: só re-renderiza quando o segundo exibido muda.
  // A animação visual da barra é feita por CSS transition (1s linear).
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const needsTimer = (isBoss && bossTimerStartedAt != null) || activeEnemyStatuses.length > 0;
    if (!needsTimer) return;
    setNow(Date.now());
    let raf = 0;
    let lastSec = Math.floor(Date.now() / 1000);
    const tick = () => {
      const t = Date.now();
      const sec = Math.floor(t / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        setNow(t);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isBoss, bossTimerStartedAt, activeEnemyStatuses.length]);

  const remainingMs =
    isBoss && bossTimerStartedAt != null
      ? Math.max(
          0,
          timerMs -
            ((forgeSceneOpen && gamePauseStartedAt != null
              ? gamePauseStartedAt
              : now) -
              bossTimerStartedAt),
        )
      : 0;
  const remainingSec = Math.ceil(remainingMs / 1000);
  const timerPct =
    isBoss && bossTimerStartedAt != null
      ? Math.max(0, Math.min(1, remainingMs / timerMs))
      : 1;
  const timerCritical = remainingSec <= 10 && remainingSec > 0;

  const badgeLabel = isAscension
    ? '⚡ Chefão de Transformação'
    : isBoss
      ? '⚔ Mini-Chefão'
      : null;
  const nameColor = isAscension ? '#a5f3fc' : isBoss ? '#fde047' : '#fecdd3';
  const avatarIcon = enemy.icon ?? (isBoss ? '👺' : '👹');

  // Phase 2.3.1 — Indicador de preparo (somente para bosses)
  const preparedness = useMemo(() => {
    if (!isBoss) return null;
    const dps = estimatePlayerDps(stats);
    return estimateBossPreparedness(enemy.maxHp, timerMs, dps);
  }, [isBoss, enemy.maxHp, timerMs, stats]);

  const statusBadges = activeEnemyStatuses
    .filter((status) => status.expiresAt > now)
    .map((status) => {
      const meta = STATUS_UI[status.kind];
      const remainingSec = Math.max(1, Math.ceil((status.expiresAt - now) / 1000));
      return {
        ...status,
        ...meta,
        remainingSec,
        totalDps: status.damagePerSecond * status.stacks,
      };
    });

  return (
    <GameCard
      className={`w-full ${isAscension ? 'ring-2' : ''}`}
      glowColor={accent}
    >
      {/* Cinematic top accent for ascension */}
      {isAscension && (
        <div
          className="absolute inset-x-0 top-0 h-1 rounded-t-2xl"
          style={{
            background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
            boxShadow: `0 0 14px ${accent}`,
          }}
        />
      )}

      <div className="flex items-start justify-between mb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {badgeLabel && (
              <span
                className="enemy-badge-pulse text-[9px] uppercase tracking-[0.25em] font-black px-2 py-0.5 rounded-md border"
                style={{
                  color: accent,
                  borderColor: `${accent}66`,
                  background: `${accent}1a`,
                  boxShadow: `0 0 12px ${accent}66`,
                }}
              >
                {badgeLabel}
              </span>
            )}
            <span className="text-[10px] uppercase tracking-widest text-white/50">
              {isAscension ? 'Desafio' : `Inimigo · Tier ${enemy.tier + 1}`}
            </span>
          </div>
          <h3
            className={`${isAscension ? 'text-2xl' : 'text-xl'} font-extrabold mt-0.5 truncate`}
            style={{
              color: nameColor,
              textShadow: `0 0 10px ${accent}88`,
            }}
          >
            {enemy.name}
          </h3>
          {isAscension && enemy.subtitle && (
            <div className="text-[11px] italic text-cyan-200/70 mt-0.5">
              {enemy.subtitle}
            </div>
          )}
        </div>
        <div className="text-right shrink-0 ml-2">
          <div className="text-[10px] uppercase tracking-widest text-white/50">
            Recompensa
          </div>
          <div className="text-amber-300 font-bold tabular-nums">
            +{formatNumber(isBoss ? Math.floor(enemy.kiReward * 1.75) : enemy.kiReward)} Ki
          </div>
        </div>
      </div>

      {/* Boss timer */}
      {isBoss && bossTimerStartedAt != null && (
        <div className="mb-2">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-widest mb-1">
            <span style={{ color: timerCritical ? '#fb7185' : accent }}>
              ⏱ Tempo restante
            </span>
            <span
              className="font-black tabular-nums"
              style={{ color: timerCritical ? '#fb7185' : accent }}
            >
              {remainingSec}s
            </span>
          </div>
          <div className="h-1.5 w-full bg-black/60 rounded-full overflow-hidden border border-white/10">
            <div
              className="h-full"
              style={{
                width: `${timerPct * 100}%`,
                transition: 'width 1s linear',
                background: timerCritical
                  ? 'linear-gradient(90deg, #f43f5e, #fb7185)'
                  : isAscension
                    ? `linear-gradient(90deg, ${accent}, #67e8f9)`
                    : 'linear-gradient(90deg, #f59e0b, #fde047)',
                boxShadow: timerCritical
                  ? '0 0 10px rgba(244,63,94,0.7)'
                  : `0 0 10px ${accent}99`,
              }}
            />
          </div>
        </div>
      )}

      {/* Indicador de preparo (Phase 2.3.1) */}
      {preparedness && (
        <div className="mb-2 flex items-center justify-between gap-2 text-[10px]">
          <span className="uppercase tracking-widest text-white/50">Preparo</span>
          <span
            className="font-bold px-2 py-0.5 rounded-md border tabular-nums"
            style={{
              color: preparedness.color,
              borderColor: `${preparedness.color}55`,
              background: `${preparedness.color}14`,
            }}
            title={preparedness.label}
          >
            {preparedness.short}
          </span>
        </div>
      )}

      {statusBadges.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {statusBadges.map((status) => (
            <span
              key={status.kind}
              className="enemy-status-glow inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border tabular-nums"
              style={{
                color: status.color,
                borderColor: `${status.color}55`,
                background: status.background,
                ['--glow-color' as string]: `${status.color}55`,
                ['--glow-dur' as string]: status.kind === 'burn' ? '1.2s' : '1.6s',
              }}
              title={`${status.label}: ${formatNumber(status.totalDps)} dano/s. ${status.tooltipRule}`}
            >
              <span aria-hidden>{status.icon}</span>
              <span>{status.label}</span>
              {status.maxStacks > 1 ? ` x${status.stacks}` : ''} · {status.remainingSec}s
            </span>
          ))}
        </div>
      )}

      {/* Avatar — spawn via CSS keyframe (key força remount). */}
      <div
        key={enemy.id}
        className={`enemy-spawn relative ${isAscension ? 'h-36' : 'h-28'} flex items-center justify-center mb-3`}
      >
        {isBoss && (
          <div
            className={`enemy-boss-aura absolute rounded-full ${isAscension ? 'w-32 h-32' : 'w-24 h-24'}`}
            style={{
              background: `conic-gradient(from 0deg, ${accent}, transparent 70%)`,
              filter: 'blur(8px)',
              ['--boss-aura-dur' as string]: isAscension ? '1.8s' : '1.4s',
              ['--boss-aura-scale' as string]: isAscension ? '1.35' : '1.25',
            }}
          />
        )}
        {isAscension && (
          <div
            className="enemy-ascension-glow absolute inset-0 pointer-events-none"
            style={{
              background: `radial-gradient(circle at center, ${accent}55 0%, transparent 70%)`,
            }}
          />
        )}
        <div
          className={`${isBoss ? 'enemy-boss-bob ' : ''}${
            isAscension
              ? 'w-32 h-32 text-6xl'
              : isBoss
                ? 'w-24 h-24 text-5xl'
                : 'w-20 h-20 text-4xl'
          } rounded-full flex items-center justify-center relative z-10`}
          style={{
            background: isAscension
              ? `radial-gradient(circle, #155e75, #0f172a)`
              : isBoss
                ? `radial-gradient(circle, #b45309, #1c1917)`
                : `radial-gradient(circle, #be123c, #1e1b4b)`,
            boxShadow: `0 0 30px ${accent}aa, inset 0 0 16px ${accent}55`,
          }}
        >
          {avatarIcon}
        </div>
      </div>

      {/* HP bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs text-white/70 tabular-nums">
          <span>HP</span>
          <span>
            {formatNumber(enemy.hp)} / {formatNumber(enemy.maxHp)}
          </span>
        </div>
        <div
          className={`${isAscension ? 'h-4' : 'h-3'} w-full bg-black/60 rounded-full overflow-hidden border`}
          style={{
            borderColor: isAscension
              ? `${accent}66`
              : isBoss
                ? 'rgba(253,224,71,0.3)'
                : 'rgba(255,255,255,0.1)',
          }}
        >
          <div
            className="h-full"
            style={{
              width: `${hpPct}%`,
              transition: 'width 80ms linear',
              background: isAscension
                ? `linear-gradient(90deg, #0891b2, #22d3ee, #67e8f9)`
                : isBoss
                  ? 'linear-gradient(90deg, #f59e0b, #fde047, #fcd34d)'
                  : 'linear-gradient(90deg, #be123c, #ef4444, #fbbf24)',
              boxShadow: `0 0 12px ${accent}99`,
            }}
          />
        </div>
        {!isBoss && tillBoss > 0 && (
          <div className="text-[10px] text-white/40 text-center pt-1">
            Próximo mini-chefão em {tillBoss} {tillBoss === 1 ? 'inimigo' : 'inimigos'}
          </div>
        )}
      </div>
    </GameCard>
  );
}
