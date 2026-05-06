'use client';

import { memo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import { formatNumber } from '@/lib/formatters';
import { prestigeBonusPercents } from '@/lib/gameMath';
import { useRenderCounter } from '@/hooks/useRenderCounter';

// ============================================================
// GameHud — barra superior compacta com os principais stats.
// Foi reduzida em altura/padding e o Ki ganhou destaque visual.
// Bloco "Forma" ganha glow da forma atual; combo badge só
// aparece quando o jogador está numa sequência (>= 2x).
// ============================================================

function GameHudInner() {
  useRenderCounter('GameHud');
  const {
    ki,
    kiPerClick,
    kiPerSecond,
    elementalDamage,
    enemiesDefeated,
    currentFormId,
    forms,
    auraEssence,
    auraFragments,
    combo,
  } = useGameStore(
    useShallow((s) => ({
      ki: s.ki,
      kiPerClick: s.kiPerClick,
      kiPerSecond: s.kiPerSecond,
      elementalDamage: s.elementalDamage,
      enemiesDefeated: s.enemiesDefeated,
      currentFormId: s.currentFormId,
      forms: s.forms,
      auraEssence: s.auraEssence,
      auraFragments: s.auraFragments,
      combo: s.combo,
    })),
  );

  const currentForm = forms.find((f) => f.id === currentFormId);
  const { kiPct, damagePct } = prestigeBonusPercents(auraFragments);
  const showFragments = auraFragments > 0;
  const glow = currentForm?.auraGlow;

  return (
    <div
      className="w-full rounded-xl border border-white/10 bg-gray-900/70 backdrop-blur-md px-3 py-2 sm:px-4 sm:py-2.5 shadow-lg"
      style={glow ? { boxShadow: `0 0 18px 1px ${glow}33` } : undefined}
    >
      <div className="flex flex-wrap items-end gap-x-4 gap-y-1.5">
        {/* Bloco principal: Ki */}
        <div className="flex flex-col min-w-[110px]">
          <span className="text-[9px] uppercase tracking-[0.25em] text-white/45">
            Ki
          </span>
          <span className="text-amber-300 font-black tabular-nums text-2xl sm:text-3xl leading-none drop-shadow-[0_0_6px_rgba(251,191,36,0.35)]">
            {formatNumber(ki)}
          </span>
        </div>

        <Mini label="Ki/clique" value={formatNumber(kiPerClick)} />
        <Mini label="Ki/s" value={formatNumber(kiPerSecond)} />
        <Mini label="Dano Elem." value={formatNumber(elementalDamage)} accent="text-orange-300" />
        <Mini
          label="Forma"
          value={currentForm?.name ?? '—'}
          accent="text-cyan-300"
          truncate
        />
        <Mini
          label="Inimigos"
          value={formatNumber(enemiesDefeated)}
          accent="text-rose-300"
        />
        <Mini
          label="Essência"
          value={`✦ ${formatNumber(auraEssence)}`}
          accent="text-violet-300"
        />
        {showFragments && (
          <Mini
            label={`Frag. +${kiPct}%/+${damagePct}%`}
            value={`✦ ${formatNumber(auraFragments)}`}
            accent="text-fuchsia-300"
          />
        )}

        {/* Combo badge — só aparece quando ativo */}
        {combo > 1 && (
          <div
            className="ml-auto px-2 py-1 rounded-md border border-amber-300/40 bg-amber-500/15 text-amber-200 text-[11px] font-bold tabular-nums uppercase tracking-wider animate-pulse"
            aria-label={`Combo ${combo}`}
          >
            ⚡ {combo}x
          </div>
        )}
      </div>
    </div>
  );
}

function Mini({
  label,
  value,
  accent = 'text-white/95',
  truncate = false,
}: {
  label: string;
  value: string;
  accent?: string;
  truncate?: boolean;
}) {
  return (
    <div className="flex flex-col min-w-0">
      <span className="text-[9px] uppercase tracking-[0.2em] text-white/40 whitespace-nowrap">
        {label}
      </span>
      <span
        className={`${accent} font-bold tabular-nums text-sm sm:text-base leading-tight ${
          truncate ? 'truncate max-w-[120px]' : ''
        }`}
      >
        {value}
      </span>
    </div>
  );
}

const GameHud = memo(GameHudInner);
export default GameHud;
