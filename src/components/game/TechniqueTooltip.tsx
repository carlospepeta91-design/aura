'use client';

import { motion } from 'framer-motion';
import type { Technique, TechniqueAvailability } from '@/types/game';
import { formatNumber } from '@/lib/formatters';

const FORM_LABEL: Record<string, string> = {
  mortal: 'Mortal',
  desperto: 'Desperto',
  ascendente_azul: 'Ascendente Azul',
  aura_divina: 'Aura Divina',
  reflexo_prateado: 'Reflexo Prateado',
};

export default function TechniqueTooltip({
  technique,
  availability: a,
  accent,
}: {
  technique: Technique;
  availability: TechniqueAvailability;
  accent: string;
}) {
  const reason =
    a.reason === 'available'
      ? 'Pronta para usar.'
      : a.reason === 'cooldown'
        ? `Cooldown: ${Math.ceil(a.cooldownRemainingMs / 1000)}s.`
        : a.reason === 'no_ki'
          ? 'Ki insuficiente.'
          : a.reason === 'no_essence'
            ? 'Essência de Aura insuficiente.'
            : `Bloqueada — desbloqueia em ${FORM_LABEL[technique.unlockFormId] ?? technique.unlockFormId}.`;

  return (
    <motion.div
      role="tooltip"
      initial={{ opacity: 0, y: 6, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.96 }}
      transition={{ duration: 0.18 }}
      className="absolute z-30 left-1/2 -translate-x-1/2 bottom-[calc(100%+8px)] w-56 rounded-lg border bg-black/95 backdrop-blur-md p-2.5 pointer-events-none shadow-2xl"
      style={{
        borderColor: `${accent}66`,
        boxShadow: `0 0 18px ${accent}44, 0 8px 30px rgba(0,0,0,0.6)`,
      }}
    >
      <div className="flex items-center gap-1.5 mb-1">
        <span className="text-lg" style={{ filter: `drop-shadow(0 0 6px ${accent})` }}>
          {technique.icon}
        </span>
        <span className="font-extrabold text-sm" style={{ color: accent }}>
          {technique.name}
        </span>
      </div>
      <p className="text-[11px] text-white/75 leading-snug mb-2">
        {technique.description}
      </p>
      <ul className="space-y-0.5 text-[10px] text-white/65 tabular-nums">
        <li>
          <span className="text-white/45">Cooldown:</span>{' '}
          {(technique.cooldownMs / 1000).toFixed(0)}s
        </li>
        {a.kiCost > 0 && (
          <li>
            <span className="text-white/45">Custo:</span> {formatNumber(a.kiCost)} Ki
          </li>
        )}
        {a.auraEssenceCost > 0 && (
          <li>
            <span className="text-white/45">Custo:</span> {a.auraEssenceCost} Essência
          </li>
        )}
        <li>
          <span className="text-white/45">Forma:</span>{' '}
          {FORM_LABEL[technique.unlockFormId] ?? technique.unlockFormId}
        </li>
      </ul>
      <p
        className="mt-2 text-[10px] font-bold uppercase tracking-widest"
        style={{ color: a.available ? '#86efac' : a.reason === 'locked' ? '#fb7185' : '#fbbf24' }}
      >
        {reason}
      </p>
    </motion.div>
  );
}
