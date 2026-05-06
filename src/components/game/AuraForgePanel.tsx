'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import {
  AURA_FORGE_UPGRADES,
  FORGE_CATEGORY_LABEL,
  FORGE_CATEGORY_COLOR,
  FORGE_TAGS,
  FORGE_TAG_COLOR,
  getForgeUpgradeCost,
  getForgeRecommendations,
} from '@/data/auraForge';
import { calcForgeModifiers } from '@/lib/gameMath';
import { formatNumber } from '@/lib/formatters';
import { forgeError as playForgeError } from '@/lib/forgeAudio';
import GameCard from '@/components/ui/GameCard';
import GameButton from '@/components/ui/GameButton';
import type { AuraForgeUpgrade, ForgeEffect } from '@/types/game';

const FORGE_ACCENT = '#a78bfa';

// ---------------------------------------------------------------
// Helpers de exibição de efeito — retornam dados estruturados
// para chips visuais no card.
// ---------------------------------------------------------------
interface EffectChip {
  icon: string;
  label: string;
  current: string | null;   // valor atual (null se level=0)
  next: string | null;      // "+X nível seguinte" (null se maxed)
  progress: number | null;  // 0..1 relativo ao cap (null se sem cap)
  color: string;
}

function getEffectChips(
  effect: ForgeEffect,
  level: number,
  maxLevel: number,
  accent: string,
): EffectChip[] {
  const isMaxed = level >= maxLevel;
  const nextLevel = level + 1;

  switch (effect.type) {
    case 'initialKi': {
      const cur = effect.valuePerLevel * level;
      const inc = effect.valuePerLevel;
      return [{
        icon: '✨',
        label: 'Ki inicial',
        current: level > 0 ? `+${formatNumber(cur)}` : null,
        next: !isMaxed ? `+${formatNumber(inc)}/nível` : null,
        progress: null,
        color: '#fbbf24',
      }];
    }
    case 'bossDamageMult': {
      const curPct = Math.round(effect.valuePerLevel * level * 100);
      const incPct = Math.round(effect.valuePerLevel * 100);
      return [{
        icon: '⚔️',
        label: 'Dano vs Bosses',
        current: level > 0 ? `+${curPct}%` : null,
        next: !isMaxed ? `+${incPct}% nível ${nextLevel}` : null,
        progress: null,
        color: '#fb7185',
      }];
    }
    case 'bossTimerExtend': {
      const curMs = (effect.miniBossMs / 1000) * level;
      const curAs = (effect.ascensionMs / 1000) * level;
      const incMs = effect.miniBossMs / 1000;
      const incAs = effect.ascensionMs / 1000;
      return [
        {
          icon: '⏱',
          label: 'Tempo Mini-Boss',
          current: level > 0 ? `+${curMs}s` : null,
          next: !isMaxed ? `+${incMs}s/nível` : null,
          progress: null,
          color: '#fb7185',
        },
        {
          icon: '⏳',
          label: 'Tempo Ascensão',
          current: level > 0 ? `+${curAs}s` : null,
          next: !isMaxed ? `+${incAs}s/nível` : null,
          progress: null,
          color: '#f97316',
        },
      ];
    }
    case 'essenceChanceAdd': {
      const curPct = Math.round(effect.valuePerLevel * level * 100);
      const incPct = Math.round(effect.valuePerLevel * 100);
      return [{
        icon: '🟣',
        label: 'Chance Essência',
        current: level > 0 ? `+${curPct}%` : null,
        next: !isMaxed ? `+${incPct}%/nível` : null,
        progress: null,
        color: '#a78bfa',
      }];
    }
    case 'cooldownReduce': {
      const raw = effect.valuePerLevel * level;
      const cur = Math.min(effect.cap, raw);
      const curPct = Math.round(cur * 100);
      const nextRaw = effect.valuePerLevel * nextLevel;
      const nextCur = Math.min(effect.cap, nextRaw);
      const nextPct = Math.round(nextCur * 100);
      return [{
        icon: '🌀',
        label: 'Cooldown Técnicas',
        current: level > 0 ? `-${curPct}%` : null,
        next: !isMaxed && cur < effect.cap
          ? `-${nextPct}% nível ${nextLevel}`
          : !isMaxed ? `Cap atingido` : null,
        progress: cur / effect.cap,
        color: '#67e8f9',
      }];
    }
    case 'enemyHpReduce': {
      const raw = effect.valuePerLevel * level;
      const cur = Math.min(effect.cap, raw);
      const curPct = Math.round(cur * 100);
      const nextRaw = effect.valuePerLevel * nextLevel;
      const nextCur = Math.min(effect.cap, nextRaw);
      const nextPct = Math.round(nextCur * 100);
      return [{
        icon: '🩸',
        label: 'HP Inimigos',
        current: level > 0 ? `-${curPct}%` : null,
        next: !isMaxed && cur < effect.cap
          ? `-${nextPct}% nível ${nextLevel}`
          : !isMaxed ? `Cap atingido` : null,
        progress: cur / effect.cap,
        color: '#fb7185',
      }];
    }
    case 'unlockStatusEffect':
      return [{
        icon: effect.status === 'bleed' ? '🩸' : '🔥',
        label: effect.status === 'bleed' ? 'Sangramento' : 'Queimação',
        current: level > 0 ? 'Ativo' : null,
        next: level === 0 ? 'Desbloqueia' : null,
        progress: null,
        color: effect.status === 'bleed' ? '#fb7185' : '#f97316',
      }];
    case 'unlockAutoClick':
      return [{
        icon: '🤖',
        label: 'Auto Click',
        current: level > 0 ? `${effect.rate} cliques/s` : null,
        next: level === 0 ? 'Desbloqueia' : null,
        progress: null,
        color: accent,
      }];
    case 'noop':
      return [{
        icon: '🧪',
        label: 'Experimental',
        current: null,
        next: 'Em desenvolvimento',
        progress: null,
        color: '#94a3b8',
      }];
  }
}

function ForgeEffectStats({
  effect,
  level,
  maxLevel,
  accent,
}: {
  effect: ForgeEffect;
  level: number;
  maxLevel: number;
  accent: string;
}) {
  const chips = getEffectChips(effect, level, maxLevel, accent);
  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {chips.map((chip, i) => (
        <div
          key={i}
          className="flex flex-col gap-0.5 rounded-md border px-2 py-1 min-w-[72px]"
          style={{
            borderColor: `${chip.color}44`,
            background: `${chip.color}0d`,
          }}
        >
          {/* Label */}
          <div
            className="text-[8.5px] uppercase tracking-wider font-bold leading-none"
            style={{ color: `${chip.color}bb` }}
          >
            {chip.icon} {chip.label}
          </div>
          {/* Valor atual */}
          {chip.current !== null ? (
            <div
              className="text-[13px] font-black leading-tight tabular-nums"
              style={{ color: chip.color }}
            >
              {chip.current}
            </div>
          ) : (
            <div className="text-[11px] text-white/30 leading-tight">—</div>
          )}
          {/* Barra de progresso para efeitos com cap */}
          {chip.progress !== null && (
            <div className="w-full h-1 rounded-full bg-white/10 overflow-hidden mt-0.5">
              <motion.div
                className="h-full rounded-full"
                style={{ background: chip.color }}
                initial={{ width: 0 }}
                animate={{ width: `${Math.min(1, chip.progress) * 100}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              />
            </div>
          )}
          {/* Preview do próximo nível */}
          {chip.next !== null && (
            <div className="text-[9px] leading-none mt-0.5" style={{ color: `${chip.color}88` }}>
              {chip.next}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function AuraForgePanel({
  disabled = false,
  craftingUpgradeId = null,
  onPurchaseRequest,
}: {
  disabled?: boolean;
  craftingUpgradeId?: string | null;
  onPurchaseRequest?: (upgradeId: string) => void;
} = {}) {
  const [deniedNonce, setDeniedNonce] = useState<{
    id: string;
    at: number;
  } | null>(null);

  const {
    auraFragments,
    auraForgeUpgrades,
    totalPrestiges,
    purchaseForgeUpgrade,
    bossEscapedAt,
    auraEssence,
    bossesDefeated,
    lastTechniqueUsed,
    totalKiEarned,
  } = useGameStore(
    useShallow((s) => ({
      auraFragments: s.auraFragments,
      auraForgeUpgrades: s.auraForgeUpgrades,
      totalPrestiges: s.totalPrestiges,
      purchaseForgeUpgrade: s.purchaseForgeUpgrade,
      bossEscapedAt: s.bossEscapedAt,
      auraEssence: s.auraEssence,
      bossesDefeated: s.bossesDefeated,
      lastTechniqueUsed: s.lastTechniqueUsed,
      totalKiEarned: s.totalKiEarned,
    })),
  );

  const totalLevels = Object.values(auraForgeUpgrades ?? {}).reduce(
    (a, b) => a + (b ?? 0),
    0,
  );
  const mods = calcForgeModifiers(auraForgeUpgrades);
  const activeForgeSummary = [
    mods.initialKi > 0 ? <>Ki inicial: <span className="text-amber-300">+{formatNumber(mods.initialKi)}</span></> : null,
    mods.bossDamageMult > 1 ? <>vs Boss: <span className="text-rose-300">+{Math.round((mods.bossDamageMult - 1) * 100)}%</span></> : null,
    mods.essenceChanceAdd > 0 ? <>Essência: <span className="text-violet-300">+{Math.round(mods.essenceChanceAdd * 100)}%</span></> : null,
    mods.cooldownReduce > 0 ? <>CD: <span className="text-cyan-300">-{Math.round(mods.cooldownReduce * 100)}%</span></> : null,
    mods.statusEffects.bleed ? <span className="text-rose-300">Sangramento</span> : null,
    mods.statusEffects.burn ? <span className="text-orange-300">Queimação</span> : null,
  ].filter(Boolean);

  // Heurísticas para recomendações.
  const now = Date.now();
  const recommendedIds = new Set(
    getForgeRecommendations({
      losingBoss: bossEscapedAt > 0 && now - bossEscapedAt < 1000 * 60 * 5,
      needsEssence: bossesDefeated >= 2 && auraEssence === 0,
      newRunSlow: totalPrestiges > 0 && totalKiEarned < 5_000,
      usesTechniques: lastTechniqueUsed != null,
    }),
  );

  return (
    <GameCard className="w-full" glowColor={FORGE_ACCENT}>
      <div className="flex items-center justify-between gap-2 mb-1">
        <div
          className="text-[10px] uppercase tracking-widest font-bold"
          style={{ color: FORGE_ACCENT }}
        >
          ⚒ Forja da Aura
        </div>
        <div className="text-[10px] text-white/40 tabular-nums">
          {totalLevels > 0 ? `Forjas: ${totalLevels}` : 'Permanente'}
        </div>
      </div>

      <div className="rounded-md border border-violet-400/20 bg-violet-500/5 px-2 py-1.5 mb-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-[11px] text-violet-200/80">Fragmentos disponíveis</span>
          <span
            className="text-lg font-black tabular-nums"
            style={{ color: '#f0abfc', textShadow: `0 0 10px ${FORGE_ACCENT}aa` }}
          >
            ✦ {formatNumber(auraFragments)}
          </span>
        </div>
        <div className="text-[9.5px] text-violet-200/60 mt-0.5 leading-tight">
          ✦ Fragmentos e Forjas são <span className="text-violet-100 font-semibold">permanentes</span> — não voltam ao zerar a run.
        </div>
        {totalLevels > 0 && (
          <div className="text-[10px] text-white/55 mt-0.5 leading-snug">
            {activeForgeSummary.map((item, index) => (
              <span key={index}>
                {index > 0 && <span className="text-white/35"> · </span>}
                {item}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1 custom-scroll">
        {AURA_FORGE_UPGRADES.map((u) => {
          const lvl = auraForgeUpgrades?.[u.id] ?? 0;
          const requiredPrestiges = u.unlockCondition?.totalPrestiges ?? 0;
          const isLocked =
            requiredPrestiges > 0 && totalPrestiges < requiredPrestiges;
          const maxed = lvl >= u.maxLevel;
          const cost = maxed ? Infinity : getForgeUpgradeCost(u, lvl);
          const canAfford = !maxed && !isLocked && auraFragments >= cost;

          return (
            <ForgeUpgradeRow
              key={u.id}
              upgrade={u}
              level={lvl}
              fragments={auraFragments}
              totalPrestiges={totalPrestiges}
              recommended={recommendedIds.has(u.id)}
              disabled={disabled}
              crafting={craftingUpgradeId === u.id}
              deniedNonce={
                deniedNonce && deniedNonce.id === u.id
                  ? deniedNonce.at
                  : 0
              }
              onBuy={() => {
                if (disabled) return;
                if (maxed || isLocked) return;
                if (!canAfford) {
                  playForgeError();
                  setDeniedNonce({ id: u.id, at: Date.now() });
                  return;
                }
                if (onPurchaseRequest) onPurchaseRequest(u.id);
                else purchaseForgeUpgrade(u.id);
              }}
            />
          );
        })}
      </div>
    </GameCard>
  );
}

function ForgeUpgradeRow({
  upgrade,
  level,
  fragments,
  totalPrestiges,
  recommended,
  onBuy,
  disabled = false,
  crafting = false,
  deniedNonce = 0,
}: {
  upgrade: AuraForgeUpgrade;
  level: number;
  fragments: number;
  totalPrestiges: number;
  recommended?: boolean;
  onBuy: () => void;
  disabled?: boolean;
  crafting?: boolean;
  deniedNonce?: number;
}) {
  const accent = FORGE_CATEGORY_COLOR[upgrade.category];
  const maxed = level >= upgrade.maxLevel;
  const requiredPrestiges = upgrade.unlockCondition?.totalPrestiges ?? 0;
  const locked = requiredPrestiges > 0 && totalPrestiges < requiredPrestiges;
  const cost = maxed ? Infinity : getForgeUpgradeCost(upgrade, level);
  const canAfford = !maxed && !locked && fragments >= cost;
  const buttonDisabled = disabled || maxed || locked || crafting;
  const tags = FORGE_TAGS[upgrade.id] ?? [];
  const showRecommended = !!recommended && !maxed && !locked;

  const denied = deniedNonce > 0;

  return (
    <motion.div
      whileHover={{ scale: locked ? 1 : 1.005 }}
      animate={
        denied
          ? { x: [0, -8, 8, -6, 6, -3, 3, 0] }
          : { x: 0 }
      }
      transition={{ duration: 0.4 }}
      key={`row-${upgrade.id}-${deniedNonce}`}
      className="rounded-lg border bg-black/45 p-2.5 relative overflow-hidden"
      style={{
        borderColor: showRecommended
          ? '#facc15aa'
          : locked
            ? '#3f3f46'
            : `${accent}55`,
        boxShadow: showRecommended
          ? `0 0 0 1px #facc1555, 0 0 14px #facc1533, inset 0 0 12px ${accent}22`
          : maxed
            ? `inset 0 0 16px ${accent}33`
            : undefined,
        opacity: locked ? 0.55 : 1,
      }}
    >
      {showRecommended && (
        <div className="absolute top-1 right-1 text-[8.5px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded border border-amber-300/50 bg-amber-300/10 text-amber-200">
          ★ Recomendado
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0 flex-1">
          <div
            className="text-2xl shrink-0"
            style={{ filter: `drop-shadow(0 0 6px ${accent}aa)` }}
          >
            {upgrade.icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-bold text-sm" style={{ color: accent }}>
                {upgrade.name}
              </h3>
              <span
                className="text-[8px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded border"
                style={{
                  color: accent,
                  borderColor: `${accent}55`,
                  background: `${accent}10`,
                }}
              >
                {FORGE_CATEGORY_LABEL[upgrade.category]}
              </span>
              {upgrade.experimental && (
                <span className="text-[8px] uppercase tracking-widest text-amber-300/80">
                  beta
                </span>
              )}
            </div>
            <p className="text-[10.5px] text-white/65 leading-snug mt-0.5">
              {upgrade.description}
            </p>
            <ForgeEffectStats
              effect={upgrade.effect}
              level={level}
              maxLevel={upgrade.maxLevel}
              accent={accent}
            />
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {tags.map((t) => {
                  const c = FORGE_TAG_COLOR[t];
                  return (
                    <span
                      key={t}
                      className="text-[8.5px] uppercase tracking-widest font-bold px-1.5 py-0.5 rounded border"
                      style={{
                        color: c,
                        borderColor: `${c}55`,
                        background: `${c}10`,
                      }}
                    >
                      {t}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 mt-2">
        <div className="text-[10px] text-white/55 tabular-nums">
          Nível <span className="text-white font-bold">{level}</span>
          <span className="text-white/40"> / {upgrade.maxLevel}</span>
          {denied && (
            <motion.span
              key={`denied-${deniedNonce}`}
              initial={{ opacity: 0, y: 2 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="ml-2 text-[10px] font-bold text-rose-300"
            >
              ✕ Fragmentos insuficientes
            </motion.span>
          )}
        </div>
        {locked ? (
          <span className="text-[10px] text-white/45">
            Requer {requiredPrestiges} ruptura{requiredPrestiges === 1 ? '' : 's'}
          </span>
        ) : maxed ? (
          <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-300">
            ✓ Máximo
          </span>
        ) : (
          <GameButton
            onClick={onBuy}
            disabled={buttonDisabled}
            variant="secondary"
            className="!py-1 !px-3 !text-[11px]"
            style={{
              background: canAfford
                ? `linear-gradient(180deg, ${accent}cc, #1e1b4b)`
                : undefined,
              borderColor: canAfford ? accent : undefined,
              color: canAfford ? '#fff' : undefined,
              opacity: buttonDisabled ? 0.55 : !canAfford ? 0.85 : 1,
            }}
          >
            {crafting ? '⚒ Forjando…' : `✦ ${formatNumber(cost)}`}
          </GameButton>
        )}
      </div>
    </motion.div>
  );
}
