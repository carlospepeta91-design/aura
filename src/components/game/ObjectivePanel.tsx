'use client';

import { motion } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import { formatNumber } from '@/lib/formatters';
import GameCard from '@/components/ui/GameCard';
import GameButton from '@/components/ui/GameButton';
import { BOSS_INTERVAL } from '@/data/enemies';
import { getPassivesForForm } from '@/data/passives';
import { isFormAtLeast } from '@/data/techniques';
import { isPrestigeUnlocked, getPrestigeRequirementChecks, estimatePlayerDps, estimateBossPreparedness } from '@/lib/gameMath';
import type { FormId } from '@/types/game';

export default function ObjectivePanel() {
  const {
    totalKiEarned,
    enemiesDefeated,
    bossesDefeated,
    currentFormId,
    forms,
    currentEnemy,
    auraEssence,
    chosenPassivesByForm,
    ascensionChallengeFormId,
    highestFormReached,
    totalPrestiges,
    auraFragments,
    auraForgeUpgrades,
    clickDamage,
    autoDamagePerSecond,
    critChance,
    critMultiplier,
    lastTechniqueUsed,
  } = useGameStore(
    useShallow((s) => ({
      totalKiEarned: s.totalKiEarned,
      enemiesDefeated: s.enemiesDefeated,
      bossesDefeated: s.bossesDefeated,
      currentFormId: s.currentFormId,
      forms: s.forms,
      currentEnemy: s.currentEnemy,
      auraEssence: s.auraEssence,
      chosenPassivesByForm: s.chosenPassivesByForm,
      ascensionChallengeFormId: s.ascensionChallengeFormId,
      highestFormReached: s.highestFormReached,
      totalPrestiges: s.totalPrestiges,
      auraFragments: s.auraFragments,
      auraForgeUpgrades: s.auraForgeUpgrades,
      clickDamage: s.clickDamage,
      autoDamagePerSecond: s.autoDamagePerSecond,
      critChance: s.critChance,
      critMultiplier: s.critMultiplier,
      lastTechniqueUsed: s.lastTechniqueUsed,
    })),
  );
  const startAscensionChallenge = useGameStore((s) => s.startAscensionChallenge);

  const idx = forms.findIndex((f) => f.id === currentFormId);
  const next = forms[idx + 1];

  const tillBoss = (BOSS_INTERVAL - (enemiesDefeated % BOSS_INTERVAL)) % BOSS_INTERVAL;
  const closeToBoss = !currentEnemy.isBoss && tillBoss > 0 && tillBoss <= 3;

  const formPassives = getPassivesForForm(currentFormId);
  const passivePending =
    formPassives.length > 0 && !chosenPassivesByForm[currentFormId];

  // ===== Caso 0: Ruptura da Aura disponível ====================
  // Tem prioridade alta: se o jogador pode prestigiar, destacamos.
  const prestigeProgress = {
    totalKiEarned,
    bossesDefeated,
    auraEssence,
    highestFormReached,
  };
  const prestigeReady = isPrestigeUnlocked(prestigeProgress);

  if (prestigeReady && !currentEnemy.isBoss) {
    return (
      <GameCard className="w-full" glowColor="#f0abfc">
        <div className="text-[10px] uppercase tracking-widest text-fuchsia-300 font-bold mb-1">
          ✦ Ruptura da Aura disponível
        </div>
        <motion.p
          animate={{ opacity: [0.8, 1, 0.8] }}
          transition={{ duration: 2.4, repeat: Infinity }}
          className="text-base font-extrabold text-fuchsia-200 leading-tight"
        >
          Reinicie sua jornada para nascer mais forte.
        </motion.p>
        <p className="text-[11px] text-white/65 mt-1 leading-snug">
          Use o painel <span className="text-fuchsia-300 font-semibold">Ruptura da Aura</span>{' '}
          para iniciar.
        </p>
      </GameCard>
    );
  }

  // ===== Caso 1: Está em um Chefão de Transformação ===========
  if (currentEnemy.kind === 'ascensionBoss') {
    return (
      <GameCard className="w-full" glowColor={currentEnemy.accent ?? '#22d3ee'}>
        <div
          className="text-[10px] uppercase tracking-widest font-bold mb-1"
          style={{ color: currentEnemy.accent ?? '#22d3ee' }}
        >
          ⚡ Desafio em curso
        </div>
        <div className="text-cyan-200 font-extrabold text-base">
          Derrote o {currentEnemy.name} antes que o tempo acabe.
        </div>
        <p className="text-xs text-white/65 mt-1 leading-snug">
          {isFormAtLeast(currentFormId, 'ascendente_azul')
            ? 'Quebra de Limite é ideal contra chefões de transformação.'
            : 'Mantenha o combo, use seus passivos e não solte o ataque.'}
        </p>
      </GameCard>
    );
  }

  // ===== Caso 2: Está em mini-chefão comum ====================
  if (currentEnemy.isBoss) {
    // Phase 2.3.1: dica baseada em DPS estimado.
    const dps = estimatePlayerDps({ clickDamage, autoDamagePerSecond, critChance, critMultiplier });
    const prep = estimateBossPreparedness(
      currentEnemy.maxHp,
      currentEnemy.timerMs ?? 30000,
      dps,
    );
    const prepHint =
      prep.level === 'low'
        ? 'Seu dano está baixo. Evolua Impacto Espiritual e use Explosão de Aura.'
        : prep.level === 'fair'
          ? 'Luta equilibrada. Sustente o combo e considere uma técnica.'
          : 'Mantenha a pressão e capture a Essência.';

    const forgeBossHint =
      auraFragments > 0 && (prep.level === 'low' || prep.level === 'fair')
        ? 'Invista em Eco de Combate ou Ruptura Temporal na Forja da Aura.'
        : null;

    return (
      <GameCard className="w-full" glowColor="#fde047">
        <div className="text-[10px] uppercase tracking-widest text-amber-300/80 font-bold">
          ⚔ Mini-Chefão à frente
        </div>
        <div className="text-amber-200 font-extrabold text-base mt-0.5">
          {currentEnemy.name}
        </div>
        <p className="text-xs text-white/65 mt-1 leading-snug">
          Derrote dentro do tempo para ganhar Ki extra e chance de{' '}
          <span className="text-violet-300 font-semibold">Essência de Aura</span>.
        </p>
        <p
          className="text-[11px] mt-1.5 leading-snug font-semibold"
          style={{ color: prep.color }}
        >
          • {prepHint}
        </p>
        {forgeBossHint && (
          <p className="text-[11px] mt-1 leading-snug text-fuchsia-300">
            • {forgeBossHint}
          </p>
        )}
        {auraEssence === 0 && auraFragments > 0 && (
          <p className="text-[11px] mt-1 leading-snug text-violet-300">
            • Afinidade Essencial aumenta suas chances de obter Essência.
          </p>
        )}
        {isFormAtLeast(currentFormId, 'desperto') && prep.level !== 'easy' && (
          <p className="text-[11px] text-amber-200 mt-1 leading-snug">
            • Explosão de Aura tem +60% de dano contra mini-chefões.
          </p>
        )}
      </GameCard>
    );
  }

  // ===== Caso 3: Próxima forma exige Chefão de Transformação ==
  if (next?.requiresAscensionChallenge) {
    const req = next.unlockRequirement!;
    const checks = [
      {
        label: `Ki total ${formatNumber(req.totalKiEarned ?? 0)}`,
        ok: totalKiEarned >= (req.totalKiEarned ?? 0),
        cur: formatNumber(totalKiEarned),
      },
      {
        label: `Inimigos ${req.enemiesDefeated ?? 0}`,
        ok: enemiesDefeated >= (req.enemiesDefeated ?? 0),
        cur: formatNumber(enemiesDefeated),
      },
      {
        label: `Chefões ${req.bossesDefeated ?? 0}`,
        ok: bossesDefeated >= (req.bossesDefeated ?? 0),
        cur: formatNumber(bossesDefeated),
      },
      {
        label: `Essência ${req.auraEssence ?? 0}`,
        ok: auraEssence >= (req.auraEssence ?? 0),
        cur: formatNumber(auraEssence),
      },
    ];
    const allOk =
      currentFormId === req.previousFormId && checks.every((c) => c.ok);

    const accent = next.auraGlow;

    return (
      <GameCard className="w-full" glowColor={accent}>
        <div
          className="text-[10px] uppercase tracking-widest font-bold mb-1"
          style={{ color: accent }}
        >
          Próxima forma: {next.name}
        </div>

        {!allOk && (
          <>
            <p className="text-[11px] text-white/70 leading-snug mb-2">
              Cumpra os requisitos para encarar o{' '}
              <span style={{ color: accent }} className="font-semibold">
                {next.ascensionBoss?.name}
              </span>.
            </p>
            <ul className="grid grid-cols-2 gap-1.5">
              {checks.map((c, i) => (
                <li
                  key={i}
                  className={`text-[10px] flex items-center gap-1.5 ${
                    c.ok ? 'text-emerald-300' : 'text-white/60'
                  }`}
                >
                  <span>{c.ok ? '✓' : '○'}</span>
                  <span className="truncate">
                    {c.label} <span className="opacity-50">({c.cur})</span>
                  </span>
                </li>
              ))}
            </ul>
            {currentFormId !== req.previousFormId && (
              <p className="text-[10px] text-rose-300 mt-2">
                Requer estar em {forms.find((f) => f.id === req.previousFormId)?.name}.
              </p>
            )}
          </>
        )}

        {allOk && !ascensionChallengeFormId && (
          <ChallengeReadyBlock
            accent={accent}
            bossName={next.ascensionBoss!.name}
            onStart={() => startAscensionChallenge(next.id as FormId)}
          />
        )}

        {/* Phase 2.3.1: aviso de preparo quando pronto para tentar */}
        {allOk && !ascensionChallengeFormId && next.ascensionBoss && (() => {
          const dps = estimatePlayerDps({ clickDamage, autoDamagePerSecond, critChance, critMultiplier });
          // HP estimado: usa o multiplicador do form e a curva atual
          const estHp = currentEnemy.maxHp * 5 * next.ascensionBoss.hpMultiplier;
          const prep = estimateBossPreparedness(estHp, next.ascensionBoss.timerMs, dps);
          if (prep.level === 'low') {
            return (
              <p className="mt-2 text-[11px] text-rose-300 leading-snug">
                • Seu dano parece baixo para o {next.ascensionBoss.name}. Aumente dano ou crítico antes de tentar.
              </p>
            );
          }
          return null;
        })()}

        {/* Hints contextuais — só quando não está pronto e não tem passivo pendente */}
        {!allOk && passivePending && (
          <p className="mt-2 text-[11px] text-violet-300 leading-snug">
            • Escolha seu passivo de {forms.find((f) => f.id === currentFormId)?.name} para acelerar a evolução.
          </p>
        )}
      </GameCard>
    );
  }

  // ===== Caso 4: Próxima forma normal (Mortal -> Desperto) ====
  if (next) {
    const accent = next.auraGlow;
    const req = next.unlockRequirement;
    const line1 = req
      ? `Acumule ${formatNumber(req.totalKiEarned ?? 0)} Ki total (${formatNumber(totalKiEarned)})`
      : '';
    const line2 = req
      ? `Derrote ${formatNumber(req.enemiesDefeated ?? 0)} inimigos (${formatNumber(enemiesDefeated)})`
      : '';

    const hints: { text: string; color: string }[] = [];
    if (passivePending) {
      hints.push({
        text: 'Escolha seu primeiro passivo para definir seu estilo de evolução.',
        color: '#a78bfa',
      });
    }
    // Forja: dicas se houver fragmentos não gastos.
    if (auraFragments > 0) {
      const forgeLevels = Object.values(auraForgeUpgrades ?? {}).reduce((a, b) => a + (b ?? 0), 0);
      if (forgeLevels === 0) {
        hints.push({
          text: 'Use seus Fragmentos na Forja da Aura para facilitar a próxima ascensão.',
          color: '#f0abfc',
        });
      } else if (auraFragments >= 3) {
        hints.push({
          text: 'Há Fragmentos não gastos. Visite a Forja da Aura.',
          color: '#c4b5fd',
        });
      }
      // Pós-prestígio: run inicial lenta — recomenda Pulso Inicial.
      if (
        totalPrestiges > 0 &&
        totalKiEarned < 5_000 &&
        (auraForgeUpgrades?.['pulso_inicial'] ?? 0) < 5
      ) {
        hints.push({
          text: 'Pulso Inicial concede Ki de partida — acelera ruptura de runs futuras.',
          color: '#fbbf24',
        });
      }
      // Joga ativamente com técnicas — recomenda Domínio de Técnicas.
      if (
        lastTechniqueUsed != null &&
        (auraForgeUpgrades?.['dominio_de_tecnicas'] ?? 0) < 3
      ) {
        hints.push({
          text: 'Domínio de Técnicas reduz cooldowns — ótimo para seu estilo.',
          color: '#67e8f9',
        });
      }
    }
    if (closeToBoss) {
      hints.push({
        text: `⚔ Mini-chefão em ${tillBoss} ${tillBoss === 1 ? 'inimigo' : 'inimigos'}!`,
        color: '#fde047',
      });
    }
    // Phase 2.3.1: dica de dano baixo quando próximo de boss
    if (closeToBoss) {
      const dps = estimatePlayerDps({ clickDamage, autoDamagePerSecond, critChance, critMultiplier });
      // estima HP do próximo miniBoss usando o tier atual + 1 round.
      const nextBossHp = currentEnemy.maxHp * 5; // aproximação visível, suficiente para hint
      const prep = estimateBossPreparedness(nextBossHp, 45000, dps);
      if (prep.level === 'low') {
        hints.push({
          text: 'Seu dano está baixo. Suba Impacto Espiritual antes do próximo chefão.',
          color: '#fb7185',
        });
      }
    }
    hints.push({
      text:
        auraEssence === 0
          ? 'Derrote mini-chefões dentro do tempo para obter Essência de Aura.'
          : `Você reuniu ${auraEssence} Essência${auraEssence === 1 ? '' : 's'} de Aura.`,
      color: '#c4b5fd',
    });
    if (idx === 0) {
      hints.push({
        text: 'Acumule 500 Ki total ou derrote 10 inimigos para despertar.',
        color: '#fbbf24',
      });
      hints.push({
        text: 'Use Rajada de Ki para acelerar suas lutas.',
        color: '#67e8f9',
      });
    }
    if (isFormAtLeast(currentFormId, 'desperto')) {
      hints.push({
        text: 'Meditação Rápida dobra seu Ki por segundo por alguns segundos.',
        color: '#a7f3d0',
      });
    }
    if (isFormAtLeast(currentFormId, 'ascendente_azul')) {
      hints.push({
        text: 'Quebra de Limite é ideal contra chefões de transformação.',
        color: '#67e8f9',
      });
    }

    return (
      <GameCard className="w-full" glowColor={accent}>
        <div
          className="text-[10px] uppercase tracking-widest font-bold mb-1"
          style={{ color: accent }}
        >
          Próxima forma: {next.name}
        </div>
        {line1 && <div className="text-xs text-white/80">{line1}</div>}
        {line2 && <div className="text-xs text-white/80">{line2}</div>}
        {hints.length > 0 && (
          <ul className="mt-2 space-y-1">
            {hints.slice(0, 3).map((h, i) => (
              <li
                key={i}
                className="text-[11px] leading-snug"
                style={{ color: h.color }}
              >
                • {h.text}
              </li>
            ))}
          </ul>
        )}
      </GameCard>
    );
  }

  // ===== Caso 5: Forma máxima atingida ========================
  // Mostra progresso de prestígio para reduzir sensação de estagnação.
  const checks = getPrestigeRequirementChecks(prestigeProgress);
  const okCount = checks.filter((c) => c.ok).length;
  return (
    <GameCard className="w-full" glowColor={totalPrestiges > 0 ? '#a78bfa' : '#94a3b8'}>
      <div className="text-[10px] uppercase tracking-widest text-white/60 font-bold mb-1">
        Forma máxima atingida
      </div>
      {totalPrestiges > 0 && auraFragments > 0 && (
        <p className="text-[11px] text-violet-300 mb-2 leading-snug">
          Use seus Fragmentos para acelerar sua próxima ascensão.
        </p>
      )}
      <p className="text-xs text-white/70 mb-2">
        Progresso para a Ruptura da Aura ({okCount}/{checks.length}):
      </p>
      <ul className="space-y-1">
        {checks.map((c, i) => (
          <li
            key={i}
            className={`flex items-center justify-between gap-2 text-[11px] ${
              c.ok ? 'text-emerald-300' : 'text-white/65'
            }`}
          >
            <span className="flex items-center gap-1.5 truncate">
              <span>{c.ok ? '✓' : '○'}</span>
              <span className="truncate">{c.label}</span>
            </span>
            <span className="tabular-nums text-white/55">
              {c.target > 1
                ? `${formatNumber(c.current)} / ${formatNumber(c.target)}`
                : c.ok
                ? '✓'
                : '—'}
            </span>
          </li>
        ))}
      </ul>
    </GameCard>
  );
}

function ChallengeReadyBlock({
  accent,
  bossName,
  onStart,
}: {
  accent: string;
  bossName: string;
  onStart: () => void;
}) {
  return (
    <div className="mt-1">
      <motion.p
        animate={{ opacity: [0.7, 1, 0.7] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="text-sm font-bold mb-1"
        style={{ color: accent }}
      >
        Você está pronto para desafiar o {bossName}.
      </motion.p>
      <p className="text-[11px] text-white/60 mb-2 leading-snug">
        O desafio dura 60 segundos. Se ele resistir, ele escapa e você pode
        tentar de novo. Você não perde Essência ao tentar.
      </p>
      <GameButton
        variant="primary"
        onClick={onStart}
        className="w-full !bg-none"
        style={{
          background: `linear-gradient(180deg, ${accent}, #155e75)`,
          boxShadow: `0 0 24px ${accent}99`,
        }}
      >
        <span
          className="inline-block px-2"
          style={{ textShadow: `0 0 10px ${accent}` }}
        >
          ⚡ Iniciar desafio
        </span>
      </GameButton>
    </div>
  );
}
