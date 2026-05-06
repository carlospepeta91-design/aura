'use client';

import { memo, useEffect } from 'react';
import { useGameStore } from '@/store/gameStore';
import { useFxEffective } from '@/components/pixi/FxSettingsButton';
import { usePerfFlags } from '@/hooks/usePerfFlags';
import { useRenderCounter } from '@/hooks/useRenderCounter';
import { reportCounts } from '@/lib/perfRuntime';
import type { FloatingText } from '@/types/game';
import { capsForQuality, isMobileEnv } from '@/data/auraVisuals';

const SIZE_CLASS = {
  sm: 'text-lg',
  md: 'text-2xl',
  lg: 'text-4xl',
};

// Item via CSS animation (sem framer-motion). O elemento é
// montado uma vez e a animação é GPU-acelerada, sem custo no
// JS thread por frame. O cleanup do array no store remove o
// item depois de 1.5s.
const FloatingItem = memo(function FloatingItem({ ft }: { ft: FloatingText }) {
  const sizeClass = SIZE_CLASS[ft.size ?? 'md'];
  const animClass = ft.isCrit ? 'aura-float-text-crit' : 'aura-float-text';
  return (
    <div
      className={`absolute font-black tabular-nums select-none pointer-events-none ${sizeClass} ${animClass}`}
      style={{
        left: ft.x,
        top: ft.y,
        color: ft.color,
        textShadow: ft.isCrit
          ? `0 0 16px ${ft.color}, 0 0 24px ${ft.color}, 0 2px 4px rgba(0,0,0,0.9)`
          : `0 0 8px ${ft.color}, 0 2px 4px rgba(0,0,0,0.8)`,
        letterSpacing: ft.isCrit ? '0.05em' : 'normal',
      }}
    >
      {ft.text}
    </div>
  );
});

export default function FloatingTextLayer() {
  useRenderCounter('FloatingTextLayer');
  const floatingTexts = useGameStore((s) => s.floatingTexts);
  const effective = useFxEffective();
  const flags = usePerfFlags();

  // Caps adaptativos. Em qualidade reduzida/desligada cortamos
  // a quantidade de textos para diminuir o custo de DOM/Framer.
  const caps = capsForQuality(effective, isMobileEnv());
  const items = flags.disableDamageText
    ? []
    : floatingTexts.length > caps.maxFloatingTexts
      ? floatingTexts.slice(floatingTexts.length - caps.maxFloatingTexts)
      : floatingTexts;

  useEffect(() => {
    reportCounts({ damageTexts: items.length });
  }, [items.length]);

  if (flags.disableDamageText) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      {items.map((ft) => (
        <FloatingItem key={ft.id} ft={ft} />
      ))}
    </div>
  );
}
