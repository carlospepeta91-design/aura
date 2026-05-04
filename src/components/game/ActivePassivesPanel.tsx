'use client';

import { useGameStore } from '@/store/gameStore';
import GameCard from '@/components/ui/GameCard';
import { findPassive, FOCUS_LABEL, FOCUS_COLOR } from '@/data/passives';
import { FORMS } from '@/data/forms';

export default function ActivePassivesPanel() {
  const activePassives = useGameStore((s) => s.activePassives);

  const passives = activePassives
    .map((id) => findPassive(id))
    .filter((p): p is NonNullable<ReturnType<typeof findPassive>> => Boolean(p));

  return (
    <GameCard className="w-full" glowColor="#a78bfa">
      <div className="flex items-center justify-between mb-2">
        <div className="text-[10px] uppercase tracking-widest text-violet-300/80 font-bold">
          ✦ Passivos ativos
        </div>
        <div className="text-[10px] tabular-nums text-white/40">
          {passives.length} ativo{passives.length === 1 ? '' : 's'}
        </div>
      </div>

      {passives.length === 0 && (
        <div className="rounded-lg border border-white/10 bg-black/40 px-3 py-3">
          <p className="text-xs text-white/60 leading-snug">
            Transforme-se para despertar seu primeiro passivo.
          </p>
          <p className="text-[10px] text-white/35 mt-1 italic">
            Cada forma desbloqueia uma escolha única.
          </p>
        </div>
      )}

      <div className="space-y-2">
        {passives.map((p) => {
          const form = FORMS.find((f) => f.id === p.formId);
          return (
            <div
              key={p.id}
              className="rounded-lg border bg-black/40 px-3 py-2"
              style={{
                borderColor: `${p.accent}55`,
                boxShadow: `inset 0 0 10px ${p.accent}22`,
              }}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="text-lg shrink-0"
                    style={{ filter: `drop-shadow(0 0 6px ${p.accent}aa)` }}
                  >
                    {p.icon}
                  </span>
                  <div className="min-w-0">
                    <div
                      className="font-bold text-sm truncate"
                      style={{ color: p.accent }}
                    >
                      {p.name}
                    </div>
                    <div className="text-[10px] text-white/50 truncate">
                      {form?.name ?? p.formId}
                    </div>
                  </div>
                </div>
                <span
                  className="text-[9px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded border shrink-0"
                  style={{
                    color: FOCUS_COLOR[p.focus],
                    borderColor: `${FOCUS_COLOR[p.focus]}55`,
                  }}
                >
                  {FOCUS_LABEL[p.focus]}
                </span>
              </div>
              <p className="text-[11px] text-white/65 mt-1.5 leading-snug">
                {summarizeEffects(p)}
              </p>
            </div>
          );
        })}
      </div>
    </GameCard>
  );
}

function summarizeEffects(p: NonNullable<ReturnType<typeof findPassive>>): string {
  return p.effects
    .map((e) => {
      const pct = Math.round(e.value * 100);
      switch (e.type) {
        case 'kiPerClickMult':    return `+${pct}% Ki por clique`;
        case 'kiPerSecondMult':   return `+${pct}% Ki por segundo`;
        case 'clickDamageMult':   return `+${pct}% dano por clique`;
        case 'autoDamageMult':    return `+${pct}% dano automático`;
        case 'critChanceAdd':     return `+${pct}% chance crítica`;
        case 'critMultiplierAdd': return `+${e.value.toFixed(2)} multiplicador crítico`;
        case 'comboWindowMult':   return `+${pct}% janela de combo`;
        case 'enemyHpReduce':     return `−${pct}% HP em inimigos normais`;
      }
    })
    .join(' · ');
}
