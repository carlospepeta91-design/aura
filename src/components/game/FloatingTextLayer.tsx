'use client';

import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import { useFxEffective } from '@/components/pixi/FxSettingsButton';
import type { FloatingText } from '@/types/game';
import { capsForQuality, isMobileEnv } from '@/data/auraVisuals';

const SIZE_CLASS = {
  sm: 'text-lg',
  md: 'text-2xl',
  lg: 'text-4xl',
};

// Componente memoizado por item — evita rerender de todos os textos
// quando apenas um novo é adicionado.
const FloatingItem = memo(function FloatingItem({ ft }: { ft: FloatingText }) {
  const sizeClass = SIZE_CLASS[ft.size ?? 'md'];
  return (
    <motion.div
      className={`absolute font-black tabular-nums select-none ${sizeClass}`}
      style={{
        left: ft.x,
        top: ft.y,
        color: ft.color,
        textShadow: ft.isCrit
          ? `0 0 16px ${ft.color}, 0 0 24px ${ft.color}, 0 2px 4px rgba(0,0,0,0.9)`
          : `0 0 8px ${ft.color}, 0 2px 4px rgba(0,0,0,0.8)`,
        letterSpacing: ft.isCrit ? '0.05em' : 'normal',
        willChange: 'transform, opacity',
      }}
      initial={{ opacity: 1, y: 0, scale: ft.isCrit ? 0.6 : 0.8 }}
      animate={{
        opacity: 0,
        y: ft.isCrit ? -110 : -80,
        scale: ft.isCrit ? 1.4 : 1.2,
        rotate: ft.isCrit ? [-3, 3, -1, 0] : 0,
      }}
      exit={{ opacity: 0 }}
      transition={{
        duration: 1.2,
        ease: 'easeOut',
        rotate: { duration: 0.4 },
      }}
    >
      {ft.text}
    </motion.div>
  );
});

export default function FloatingTextLayer() {
  const floatingTexts = useGameStore((s) => s.floatingTexts);
  const effective = useFxEffective();

  // Caps adaptativos. Em qualidade reduzida/desligada cortamos
  // a quantidade de textos para diminuir o custo de DOM/Framer.
  const caps = capsForQuality(effective, isMobileEnv());
  const items =
    floatingTexts.length > caps.maxFloatingTexts
      ? floatingTexts.slice(floatingTexts.length - caps.maxFloatingTexts)
      : floatingTexts;

  return (
    <div className="pointer-events-none fixed inset-0 z-40">
      <AnimatePresence>
        {items.map((ft) => (
          <FloatingItem key={ft.id} ft={ft} />
        ))}
      </AnimatePresence>
    </div>
  );
}
