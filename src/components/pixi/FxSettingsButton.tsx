'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  type FxQuality,
  type FxEffectiveQuality,
  loadFxQuality,
  saveFxQuality,
} from '@/data/auraVisuals';
import { getFxRuntime, subscribeFxRuntime } from '@/lib/fxRuntime';

const STORAGE_EVENT = 'aura:fxQualityChanged';

export function useFxQuality(): [FxQuality, (q: FxQuality) => void] {
  const [q, setQ] = useState<FxQuality>('auto');

  useEffect(() => {
    setQ(loadFxQuality());
    const onChange = (e: Event) => {
      const detail = (e as CustomEvent<FxQuality>).detail;
      if (detail) setQ(detail);
    };
    window.addEventListener(STORAGE_EVENT, onChange);
    return () => window.removeEventListener(STORAGE_EVENT, onChange);
  }, []);

  const update = (next: FxQuality) => {
    saveFxQuality(next);
    setQ(next);
    window.dispatchEvent(new CustomEvent<FxQuality>(STORAGE_EVENT, { detail: next }));
  };

  return [q, update];
}

/** Lê a qualidade efetiva (resolvida pelo PixiAuraStage). Útil para CSS/UI. */
export function useFxEffective(): FxEffectiveQuality {
  return useSyncExternalStore(
    subscribeFxRuntime,
    () => getFxRuntime().effective,
    () => 'high',
  );
}

const ORDER: FxQuality[] = ['auto', 'high', 'balanced', 'reduced', 'off'];

const LABEL: Record<FxQuality, string> = {
  auto: 'Auto',
  high: 'Alto',
  balanced: 'Balanceado',
  reduced: 'Reduzido',
  off: 'Desligado',
};

const HINT: Record<FxQuality, string> = {
  auto: 'adapta sozinho',
  high: 'visual completo',
  balanced: 'menos partículas',
  reduced: 'mínimo Pixi',
  off: 'só CSS',
};

export default function FxSettingsButton() {
  const [q, setQ] = useFxQuality();
  const effective = useFxEffective();
  const [open, setOpen] = useState(false);

  const idx = ORDER.indexOf(q);
  const cycle: FxQuality = ORDER[(idx + 1) % ORDER.length];

  const showAutoSuffix = q === 'auto' && effective !== 'off';

  return (
    <div className="fixed bottom-3 right-3 z-50">
      {open && (
        <div className="mb-2 rounded-xl border border-white/15 bg-black/85 backdrop-blur-md p-3 shadow-2xl text-xs text-white/90 w-60">
          <div className="font-bold uppercase tracking-widest text-[10px] text-white/60 mb-2">
            Efeitos avançados
          </div>
          <div className="flex flex-col gap-1">
            {ORDER.map((opt) => (
              <button
                key={opt}
                onClick={() => setQ(opt)}
                className={`text-left px-2 py-1.5 rounded-md transition flex items-center justify-between gap-2 ${
                  q === opt
                    ? 'bg-cyan-500/30 text-cyan-100 border border-cyan-300/40'
                    : 'hover:bg-white/10 border border-transparent'
                }`}
              >
                <span>{LABEL[opt]}</span>
                <span className="text-white/40 text-[10px]">{HINT[opt]}</span>
              </button>
            ))}
          </div>
          {q === 'auto' && (
            <div className="mt-2 text-[10px] text-white/50">
              Atual efetivo:{' '}
              <span className="text-cyan-200 font-bold uppercase">
                {effective === 'off' ? 'Desligado' : LABEL[effective as FxQuality]}
              </span>
            </div>
          )}
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        onContextMenu={(e) => {
          e.preventDefault();
          setQ(cycle);
        }}
        title="Efeitos avançados (clique direito alterna rápido)"
        className="rounded-full border border-white/20 bg-black/70 backdrop-blur-md px-3 py-2 text-xs text-white/85 hover:bg-black/90 hover:border-white/40 transition shadow-xl"
      >
        ✨ FX: {LABEL[q]}
        {showAutoSuffix && (
          <span className="ml-1 text-cyan-300/80 text-[10px]">
            ({LABEL[effective as FxQuality]})
          </span>
        )}
      </button>
    </div>
  );
}
