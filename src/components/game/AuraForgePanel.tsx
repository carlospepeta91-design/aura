'use client';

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
import GameCard from '@/components/ui/GameCard';
import GameButton from '@/components/ui/GameButton';
import type { AuraForgeUpgrade, ForgeEffect } from '@/types/game';

const FORGE_ACCENT = '#a78bfa';

function describeEffect(effect: ForgeEffect, level: number): string {
  switch (effect.type) {
    case 'initialKi':
      return level > 0
        ? `Ki inicial: +${formatNumber(effect.valuePerLevel * level)}`
        : `+${effect.valuePerLevel} Ki por nível`;
    case 'bossDamageMult': {
      const pct = Math.round(effect.valuePerLevel * 100);
      const cur = Math.round(((1 + effect.valuePerLevel * level) - 1) * 100);
      return level > 0
        ? `Dano vs bosses: +${cur}% (atual)`
        : `+${pct}% dano contra bosses por nível`;
    }
    case 'bossTimerExtend':
      return level > 0
        ? `+${(effect.miniBossMs / 1000) * level}s mini-chefão · +${(effect.ascensionMs / 1000) * level}s ascensão`
        : `+${effect.miniBossMs / 1000}s mini-chefão / +${effect.ascensionMs / 1000}s ascensão por nível`;
    case 'essenceChanceAdd': {
      const pct = Math.round(effect.valuePerLevel * 100);
      const cur = Math.round(effect.valuePerLevel * level * 100);
      return level > 0
        ? `+${cur}% chance de Essência (atual)`
        : `+${pct}% chance de Essência por nível`;
    }
    case 'cooldownReduce': {
      const pct = Math.round(effect.valuePerLevel * 100);
      const curRaw = effect.valuePerLevel * level;
      const cur = Math.round(Math.min(effect.cap, curRaw) * 100);
      return level > 0
        ? `-${cur}% cooldown técnicas (cap -${Math.round(effect.cap * 100)}%)`
        : `-${pct}% cooldown por nível (cap -${Math.round(effect.cap * 100)}%)`;
    }
    case 'enemyHpReduce': {
      const pct = Math.round(effect.valuePerLevel * 100);
      const curRaw = effect.valuePerLevel * level;
      const cur = Math.round(Math.min(effect.cap, curRaw) * 100);
      return level > 0
        ? `-${cur}% HP inimigos (cap -${Math.round(effect.cap * 100)}%)`
        : `-${pct}% HP inimigos por nível (cap -${Math.round(effect.cap * 100)}%)`;
    }
    case 'unlockStatusEffect':
      if (effect.status === 'bleed') {
        return level > 0
          ? 'Sangramento ativo · clique manual aplica Dano Elemental/s por 5s'
          : 'Desbloqueia Sangramento: clique manual aplica Dano Elemental/s por 5s';
      }
      return level > 0
        ? 'Queimação ativa · 20% ao clicar, 1.5x Dano Elemental/s por 5s'
        : 'Desbloqueia Queimação: 20% ao clicar, 1.5x Dano Elemental/s por 5s';
    case 'noop':
      return 'Efeito experimental — em desenvolvimento.';
    case 'unlockAutoClick':
      return level > 0
        ? `Auto Click desbloqueado · ${effect.rate} cliques/s`
        : `Desbloqueia Auto Click (${effect.rate} cliques/s) — clique automático no personagem.`;
  }
}

export default function AuraForgePanel() {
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
        {AURA_FORGE_UPGRADES.map((u) => (
          <ForgeUpgradeRow
            key={u.id}
            upgrade={u}
            level={auraForgeUpgrades?.[u.id] ?? 0}
            fragments={auraFragments}
            totalPrestiges={totalPrestiges}
            recommended={recommendedIds.has(u.id)}
            onBuy={() => purchaseForgeUpgrade(u.id)}
          />
        ))}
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
}: {
  upgrade: AuraForgeUpgrade;
  level: number;
  fragments: number;
  totalPrestiges: number;
  recommended?: boolean;
  onBuy: () => void;
}) {
  const accent = FORGE_CATEGORY_COLOR[upgrade.category];
  const maxed = level >= upgrade.maxLevel;
  const requiredPrestiges = upgrade.unlockCondition?.totalPrestiges ?? 0;
  const locked = requiredPrestiges > 0 && totalPrestiges < requiredPrestiges;
  const cost = maxed ? Infinity : getForgeUpgradeCost(upgrade, level);
  const canBuy = !maxed && !locked && fragments >= cost;
  const tags = FORGE_TAGS[upgrade.id] ?? [];
  const showRecommended = !!recommended && !maxed && !locked;

  return (
    <motion.div
      whileHover={{ scale: locked ? 1 : 1.005 }}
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
            <p className="text-[10px] text-white/55 leading-snug mt-1" style={{ color: accent }}>
              {describeEffect(upgrade.effect, level)}
            </p>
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
            disabled={!canBuy}
            variant="secondary"
            className="!py-1 !px-3 !text-[11px]"
            style={{
              background: canBuy
                ? `linear-gradient(180deg, ${accent}cc, #1e1b4b)`
                : undefined,
              borderColor: canBuy ? accent : undefined,
              color: canBuy ? '#fff' : undefined,
            }}
          >
            ✦ {formatNumber(cost)}
          </GameButton>
        )}
      </div>
    </motion.div>
  );
}
