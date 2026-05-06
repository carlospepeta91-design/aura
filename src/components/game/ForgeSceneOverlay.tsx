'use client';

// ============================================================
// ForgeSceneOverlay — cena cinematográfica full-screen da Forja.
// Renderizada sobre o jogo. Pausa o jogo via store.openForgeScene
// (gerenciado por quem abre). Reaproveita AuraForgePanel para a
// lista de upgrades, e usa ForgeHammerStrike para a animação de
// compra. Não mexe em fórmulas de balanceamento.
// ============================================================

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import { calcForgeModifiers } from '@/lib/gameMath';
import { formatNumber } from '@/lib/formatters';
import {
  AURA_FORGE_UPGRADES,
  FORGE_CATEGORY_COLOR,
  FORGE_CATEGORY_LABEL,
  getForgeUpgradeCost,
} from '@/data/auraForge';
import { forgeFire as playForgeFire } from '@/lib/forgeAudio';
import type { AuraForgeUpgrade } from '@/types/game';
import AuraForgePanel from './AuraForgePanel';
import ForgeHammerStrike from './ForgeHammerStrike';

const FORGE_ACCENT = '#f0abfc';

// Cores secundárias (faíscas) por categoria.
const FORGE_CATEGORY_SPARK: Record<AuraForgeUpgrade['category'], string> = {
  combate: '#fbbf24', // faíscas douradas + base vermelha
  economia: '#fde047',
  recursos: '#f0abfc',
  tecnicas: '#67e8f9',
  experimental: '#f472b6',
};

interface ForgeHistoryEntry {
  id: string;
  upgradeId: string;
  name: string;
  icon: string;
  level: number;
  maxLevel: number;
  category: AuraForgeUpgrade['category'];
  accent: string;
  masterpiece: boolean;
  at: number;
}

interface ForgeResultBanner {
  upgrade: AuraForgeUpgrade;
  newLevel: number;
  masterpiece: boolean;
  at: number;
}

// Posições aleatórias estáveis para a cena.
const FURNACES = [
  { left: '6%', size: 110, hue: '#fb923c', delay: 0 },
  { left: '22%', size: 86, hue: '#f59e0b', delay: 0.4 },
  { left: '76%', size: 96, hue: '#fb7185', delay: 0.7 },
  { left: '90%', size: 80, hue: '#f97316', delay: 1.2 },
];

const SMITHS = [
  { left: '14%', delay: 0 },
  { left: '82%', delay: 0.6 },
];

export default function ForgeSceneOverlay() {
  const { open, closeForgeScene } = useGameStore(
    useShallow((s) => ({
      open: s.forgeSceneOpen,
      closeForgeScene: s.closeForgeScene,
    })),
  );
  const purchaseForgeUpgrade = useGameStore((s) => s.purchaseForgeUpgrade);
  const auraFragments = useGameStore((s) => s.auraFragments);
  const auraForgeUpgrades = useGameStore((s) => s.auraForgeUpgrades);

  const [craftingUpgradeId, setCraftingUpgradeId] = useState<string | null>(
    null,
  );
  const [craftingAccent, setCraftingAccent] = useState<string>(FORGE_ACCENT);
  const [craftingSpark, setCraftingSpark] = useState<string>(FORGE_ACCENT);
  const [craftingTitle, setCraftingTitle] = useState<string>('Forjando…');
  const [craftingSubtitle, setCraftingSubtitle] = useState<string>('');
  const [craftingMasterpiece, setCraftingMasterpiece] = useState<boolean>(false);

  // Shake local da cena central — disparado a cada batida.
  const [stageShakeNonce, setStageShakeNonce] = useState(0);

  // Banner de resultado pós-compra.
  const [resultBanner, setResultBanner] =
    useState<ForgeResultBanner | null>(null);

  // Histórico de forjas desta sessão (não persiste).
  const [history, setHistory] = useState<ForgeHistoryEntry[]>([]);

  // Só toca o whoosh quando a cena abre.
  const fireFiredRef = useRef(false);

  // Garante que ao fechar, qualquer crafting pendente é zerado.
  useEffect(() => {
    if (!open) {
      setCraftingUpgradeId(null);
      setResultBanner(null);
      setHistory([]);
      fireFiredRef.current = false;
      return;
    }
    if (!fireFiredRef.current) {
      fireFiredRef.current = true;
      // Pequeno delay para coincidir com o flash de entrada.
      const t = setTimeout(() => playForgeFire(), 200);
      return () => clearTimeout(t);
    }
  }, [open]);

  // Auto-dismiss do banner de resultado.
  useEffect(() => {
    if (!resultBanner) return;
    const dur = resultBanner.masterpiece ? 4200 : 2800;
    const t = setTimeout(() => setResultBanner(null), dur);
    return () => clearTimeout(t);
  }, [resultBanner]);

  // Resumo da Forja
  const mods = useMemo(
    () => calcForgeModifiers(auraForgeUpgrades),
    [auraForgeUpgrades],
  );
  const totalLevels = useMemo(
    () =>
      Object.values(auraForgeUpgrades ?? {}).reduce(
        (a, b) => a + (b ?? 0),
        0,
      ),
    [auraForgeUpgrades],
  );

  function handlePurchaseRequest(upgradeId: string) {
    if (craftingUpgradeId) return;
    const upgrade = AURA_FORGE_UPGRADES.find((u) => u.id === upgradeId);
    if (!upgrade) return;
    const level = auraForgeUpgrades?.[upgradeId] ?? 0;
    if (level >= upgrade.maxLevel) return;
    const cost = getForgeUpgradeCost(upgrade, level);
    if (auraFragments < cost) return;

    const willMaster = level + 1 >= upgrade.maxLevel;
    setCraftingUpgradeId(upgradeId);
    setCraftingAccent(FORGE_CATEGORY_COLOR[upgrade.category]);
    setCraftingSpark(FORGE_CATEGORY_SPARK[upgrade.category]);
    setCraftingTitle(upgrade.name);
    setCraftingSubtitle(`✦ ${formatNumber(cost)} fragmentos`);
    setCraftingMasterpiece(willMaster);
  }

  function handleHammerComplete() {
    const id = craftingUpgradeId;
    if (id) {
      const upgrade = AURA_FORGE_UPGRADES.find((u) => u.id === id);
      const previousLevel = auraForgeUpgrades?.[id] ?? 0;
      purchaseForgeUpgrade(id);
      if (upgrade) {
        const newLevel = previousLevel + 1;
        const masterpiece = newLevel >= upgrade.maxLevel;
        setResultBanner({
          upgrade,
          newLevel,
          masterpiece,
          at: Date.now(),
        });
        setHistory((prev) => {
          const entry: ForgeHistoryEntry = {
            id: `${id}-${Date.now()}`,
            upgradeId: id,
            name: upgrade.name,
            icon: upgrade.icon,
            level: newLevel,
            maxLevel: upgrade.maxLevel,
            category: upgrade.category,
            accent: FORGE_CATEGORY_COLOR[upgrade.category],
            masterpiece,
            at: Date.now(),
          };
          return [entry, ...prev].slice(0, 3);
        });
      }
    }
    setCraftingUpgradeId(null);
    setCraftingMasterpiece(false);
  }

  function handleStrike() {
    setStageShakeNonce((n) => n + 1);
  }

  function handleClose() {
    if (craftingUpgradeId) return;
    closeForgeScene();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="forge-scene-overlay"
          className="fixed inset-0 z-[110] overflow-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
        >
          {/* === Camadas de fundo === */}
          {/* Camada 1: tempo parando (azulado) */}
          <motion.div
            className="absolute inset-0"
            initial={{ opacity: 1 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.7, delay: 0.4 }}
            style={{
              background:
                'radial-gradient(circle at center, rgba(8,47,73,0.6), rgba(2,6,23,0.95))',
            }}
          />
          {/* Linhas radiais cinematográficas */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            initial={{ opacity: 0.6, scale: 0.6 }}
            animate={{ opacity: 0, scale: 1.4 }}
            transition={{ duration: 0.9 }}
            style={{
              background:
                'repeating-conic-gradient(from 0deg at 50% 50%, rgba(255,255,255,0.05) 0deg 2deg, transparent 2deg 12deg)',
              mixBlendMode: 'screen',
            }}
          />
          {/* Flash quente */}
          <motion.div
            className="absolute inset-0 pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.7, 0] }}
            transition={{ duration: 0.55, delay: 0.1 }}
            style={{
              background:
                'radial-gradient(circle at center, #fb923c, #a21caf 40%, transparent 70%)',
              mixBlendMode: 'screen',
            }}
          />

          {/* Camada 2: ambiente da forja */}
          <ForgeBackdrop />

          {/* === HUD === */}
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.5 }}
            className="absolute top-0 left-0 right-0 px-4 sm:px-6 py-3 z-20 flex items-center justify-between gap-3 backdrop-blur-md bg-black/30 border-b border-white/10"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="text-2xl"
                style={{ filter: `drop-shadow(0 0 10px ${FORGE_ACCENT})` }}
              >
                ⚒
              </div>
              <div className="min-w-0">
                <div
                  className="text-[10px] uppercase tracking-[0.4em]"
                  style={{ color: FORGE_ACCENT }}
                >
                  Câmara da Forja
                </div>
                <h2 className="text-base sm:text-xl font-black truncate text-white">
                  Forja da Aura
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div
                className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-md border tabular-nums"
                style={{
                  borderColor: `${FORGE_ACCENT}55`,
                  background: `${FORGE_ACCENT}10`,
                }}
              >
                <span className="text-[10px] uppercase tracking-widest text-violet-200/80">
                  Fragmentos
                </span>
                <span
                  className="text-sm font-black"
                  style={{ color: FORGE_ACCENT }}
                >
                  ✦ {formatNumber(auraFragments)}
                </span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                disabled={!!craftingUpgradeId}
                className="px-3 py-1.5 rounded-md border text-[11px] uppercase tracking-widest font-bold transition disabled:opacity-40 disabled:cursor-not-allowed"
                style={{
                  borderColor: '#ffffff44',
                  color: '#fff',
                  background: 'rgba(0,0,0,0.4)',
                }}
                aria-label="Voltar para o jogo"
                title={
                  craftingUpgradeId
                    ? 'Aguarde a forja terminar…'
                    : 'Voltar para o jogo'
                }
              >
                ✕ Sair
              </button>
            </div>
          </motion.div>

          {/* === Conteúdo principal === */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.7 }}
            className="absolute inset-0 z-10 pt-20 sm:pt-24 pb-6 px-3 sm:px-6 overflow-y-auto"
          >
            <div className="max-w-7xl mx-auto grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)_minmax(360px,420px)]">
              {/* Esquerda — resumo */}
              <div className="order-2 lg:order-1 space-y-3">
                <div
                  className="rounded-xl border bg-black/55 backdrop-blur p-3"
                  style={{ borderColor: `${FORGE_ACCENT}44` }}
                >
                  <div
                    className="text-[10px] uppercase tracking-[0.3em] mb-2"
                    style={{ color: FORGE_ACCENT }}
                  >
                    ✦ Fragmentos
                  </div>
                  <div
                    className="text-3xl font-black tabular-nums"
                    style={{
                      color: '#fff',
                      textShadow: `0 0 16px ${FORGE_ACCENT}aa`,
                    }}
                  >
                    {formatNumber(auraFragments)}
                  </div>
                  <div className="text-[10px] text-white/55 mt-1 leading-snug">
                    Permanentes — não voltam ao zerar a run.
                  </div>
                </div>

                <div
                  className="rounded-xl border bg-black/55 backdrop-blur p-3"
                  style={{ borderColor: '#ffffff22' }}
                >
                  <div className="text-[10px] uppercase tracking-[0.3em] text-white/60 mb-2">
                    Efeitos ativos
                  </div>
                  <ul className="space-y-1 text-[11.5px]">
                    <SummaryRow
                      label="Forjas concluídas"
                      value={`${totalLevels}`}
                    />
                    {mods.initialKi > 0 && (
                      <SummaryRow
                        label="Ki inicial"
                        value={`+${formatNumber(mods.initialKi)}`}
                        color="#fde047"
                      />
                    )}
                    {mods.bossDamageMult > 1 && (
                      <SummaryRow
                        label="vs Boss"
                        value={`+${Math.round((mods.bossDamageMult - 1) * 100)}%`}
                        color="#fb7185"
                      />
                    )}
                    {mods.essenceChanceAdd > 0 && (
                      <SummaryRow
                        label="Essência"
                        value={`+${Math.round(mods.essenceChanceAdd * 100)}%`}
                        color="#a78bfa"
                      />
                    )}
                    {mods.cooldownReduce > 0 && (
                      <SummaryRow
                        label="Cooldown"
                        value={`-${Math.round(mods.cooldownReduce * 100)}%`}
                        color="#22d3ee"
                      />
                    )}
                    {mods.statusEffects.bleed && (
                      <SummaryRow
                        label="Sangramento"
                        value="Ativo"
                        color="#fb7185"
                      />
                    )}
                    {mods.statusEffects.burn && (
                      <SummaryRow
                        label="Queimação"
                        value="Ativa"
                        color="#fb923c"
                      />
                    )}
                  </ul>
                </div>

                <div className="rounded-xl border border-white/10 bg-black/35 backdrop-blur p-3 text-[11px] text-white/65 leading-relaxed">
                  O tempo do mundo está suspenso enquanto você forja. Boss,
                  combo e técnicas retomam exatamente de onde pararam.
                </div>
              </div>

              {/* Centro — bigorna cinematográfica */}
              <div className="order-1 lg:order-2 flex flex-col items-center justify-start gap-3">
                <ForgeStageCenter
                  accent={
                    craftingUpgradeId ? craftingAccent : FORGE_ACCENT
                  }
                  shakeNonce={stageShakeNonce}
                />

                {/* Banner de resultado */}
                <ForgeResultBannerView banner={resultBanner} />

                {/* Histórico desta sessão */}
                <ForgeHistoryView entries={history} />
              </div>

              {/* Direita — lista de upgrades */}
              <div className="order-3 min-w-0">
                <AuraForgePanel
                  disabled={!!craftingUpgradeId}
                  craftingUpgradeId={craftingUpgradeId}
                  onPurchaseRequest={handlePurchaseRequest}
                />
              </div>
            </div>
          </motion.div>

          {/* Animação de compra por cima de tudo */}
          <ForgeHammerStrike
            active={!!craftingUpgradeId}
            onComplete={handleHammerComplete}
            onStrike={handleStrike}
            accent={craftingAccent}
            sparkAccent={craftingSpark}
            title={craftingTitle}
            subtitle={craftingSubtitle}
            strikes={3}
            masterpiece={craftingMasterpiece}
            completionText={
              craftingMasterpiece ? 'OBRA-PRIMA CONCLUÍDA' : 'Forja concluída!'
            }
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SummaryRow({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <li className="flex items-center justify-between gap-2 tabular-nums">
      <span className="text-white/60">{label}</span>
      <span className="font-bold" style={{ color: color ?? '#fff' }}>
        {value}
      </span>
    </li>
  );
}

// ------------------------------------------------------------
// Cenário (silhuetas, fornalhas, fumaça, brasas).
// ------------------------------------------------------------
function ForgeBackdrop() {
  // Brasas: subindo continuamente. Geramos algumas com offsets fixos.
  const embers = useMemo(
    () =>
      Array.from({ length: 28 }).map((_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        delay: (i % 7) * 0.4,
        duration: 4 + (i % 5),
        size: 2 + (i % 3),
      })),
    [],
  );

  return (
    <div className="absolute inset-0 pointer-events-none">
      {/* Chão */}
      <div
        className="absolute bottom-0 left-0 right-0 h-32 sm:h-44"
        style={{
          background:
            'linear-gradient(180deg, transparent, rgba(0,0,0,0.85))',
        }}
      />
      {/* Parede de fundo: gradiente escuro com tom quente */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 80%, rgba(124,45,18,0.35), transparent 65%), linear-gradient(180deg, #0b0814 0%, #1a0e0a 70%, #0b0508 100%)',
        }}
      />

      {/* Fornalhas ao fundo */}
      {FURNACES.map((f, i) => (
        <div
          key={i}
          className="absolute bottom-16 sm:bottom-24"
          style={{
            left: f.left,
            transform: 'translateX(-50%)',
            width: f.size,
            height: f.size * 1.2,
          }}
        >
          {/* Estrutura */}
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-md"
            style={{
              height: '100%',
              background:
                'linear-gradient(180deg, #1c1917 0%, #292524 70%, #0c0a09 100%)',
              boxShadow: 'inset 0 -8px 12px rgba(0,0,0,0.7)',
            }}
          />
          {/* Boca da fornalha */}
          <motion.div
            className="absolute left-1/2 -translate-x-1/2 bottom-3 rounded-md"
            style={{
              width: f.size * 0.55,
              height: f.size * 0.45,
              background: `radial-gradient(ellipse, #fef08a, ${f.hue} 50%, #7c2d12 90%)`,
              boxShadow: `0 0 30px ${f.hue}, 0 0 60px ${f.hue}aa`,
              filter: 'blur(0.5px)',
            }}
            animate={{ opacity: [0.85, 1, 0.85] }}
            transition={{
              duration: 1.6,
              repeat: Infinity,
              delay: f.delay,
            }}
          />
          {/* Chaminé glow */}
          <motion.div
            className="absolute left-1/2 -translate-x-1/2"
            style={{
              bottom: f.size * 1.05,
              width: f.size * 0.4,
              height: 60,
              background:
                'radial-gradient(ellipse at bottom, rgba(251,146,60,0.45), transparent 70%)',
              filter: 'blur(8px)',
            }}
            animate={{ opacity: [0.4, 0.8, 0.4] }}
            transition={{ duration: 2.2, repeat: Infinity, delay: f.delay }}
          />
        </div>
      ))}

      {/* Silhuetas de ferreiros */}
      {SMITHS.map((s, i) => (
        <SmithSilhouette key={i} left={s.left} delay={s.delay} />
      ))}

      {/* Fumaça volumétrica */}
      <motion.div
        className="absolute inset-x-0 top-0 h-40 sm:h-56"
        style={{
          background:
            'radial-gradient(ellipse at 30% 0%, rgba(20,15,12,0.85), transparent 60%), radial-gradient(ellipse at 70% 0%, rgba(20,15,12,0.7), transparent 60%)',
          filter: 'blur(2px)',
        }}
        animate={{ opacity: [0.6, 0.85, 0.6] }}
        transition={{ duration: 4, repeat: Infinity }}
      />

      {/* Brasas subindo */}
      <div className="absolute inset-0 overflow-hidden">
        {embers.map((e) => (
          <motion.span
            key={e.id}
            className="absolute rounded-full"
            style={{
              left: e.left,
              bottom: -10,
              width: e.size,
              height: e.size,
              background:
                'radial-gradient(circle, #fde68a, #fb923c 60%, transparent)',
              boxShadow: '0 0 6px #fb923c',
            }}
            animate={{
              y: ['0%', '-110vh'],
              opacity: [0.9, 0.9, 0],
              x: ['0px', `${(e.id % 2 === 0 ? 1 : -1) * 30}px`],
            }}
            transition={{
              duration: e.duration,
              delay: e.delay,
              repeat: Infinity,
              ease: 'linear',
            }}
          />
        ))}
      </div>

      {/* Luz quente pulsando central */}
      <motion.div
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
        style={{
          width: '70%',
          height: '60%',
          background:
            'radial-gradient(ellipse at center, rgba(251,146,60,0.18), transparent 70%)',
          filter: 'blur(20px)',
        }}
        animate={{ opacity: [0.5, 0.9, 0.5] }}
        transition={{ duration: 3.2, repeat: Infinity }}
      />
    </div>
  );
}

function SmithSilhouette({
  left,
  delay,
}: {
  left: string;
  delay: number;
}) {
  return (
    <div
      className="absolute bottom-12 sm:bottom-20"
      style={{
        left,
        transform: 'translateX(-50%)',
        width: 60,
        height: 90,
      }}
    >
      {/* Corpo */}
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-14 rounded-t-md"
        style={{ background: '#0a0a0a' }}
      />
      {/* Cabeça */}
      <div
        className="absolute bottom-14 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full"
        style={{ background: '#0a0a0a' }}
      />
      {/* Braço com martelo (animado) */}
      <motion.div
        className="absolute bottom-10 left-1/2 origin-bottom-left"
        style={{
          width: 26,
          height: 4,
          background: '#0a0a0a',
          transformOrigin: '0% 50%',
        }}
        animate={{ rotate: [-15, -75, -15] }}
        transition={{
          duration: 1.4,
          repeat: Infinity,
          delay,
          ease: 'easeInOut',
        }}
      >
        {/* Cabeça do martelo */}
        <div
          className="absolute right-0 -top-1.5 w-3 h-3 rounded-sm"
          style={{ background: '#1f2937' }}
        />
      </motion.div>
      {/* Mini-bigorna */}
      <div
        className="absolute bottom-0 left-[60%] w-6 h-3 rounded-sm"
        style={{ background: '#111827' }}
      />
      {/* Brasa na bigorna */}
      <motion.div
        className="absolute bottom-3 left-[68%] w-2 h-1 rounded-full"
        style={{
          background:
            'radial-gradient(circle, #fde68a, #f97316 60%, transparent)',
          boxShadow: '0 0 8px #f97316',
        }}
        animate={{ opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 1, repeat: Infinity, delay }}
      />
    </div>
  );
}

function ForgeStageCenter({
  accent,
  shakeNonce = 0,
}: {
  accent: string;
  shakeNonce?: number;
}) {
  return (
    <motion.div
      className="relative w-full max-w-md aspect-[4/3] flex items-end justify-center"
      animate={
        shakeNonce > 0
          ? { x: [0, -5, 5, -3, 3, 0], y: [0, 2, -2, 1, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.32, ease: 'easeOut' }}
      key={`stage-shake-${shakeNonce}`}
    >
      {/* Glow base */}
      <motion.div
        className="absolute bottom-2 left-1/2 -translate-x-1/2 w-72 h-12 rounded-full"
        style={{
          background: `radial-gradient(ellipse, ${accent}77, transparent 70%)`,
          filter: 'blur(10px)',
        }}
        animate={{ opacity: [0.5, 0.9, 0.5] }}
        transition={{ duration: 2.6, repeat: Infinity }}
      />

      {/* Bigorna grande */}
      <div
        className="relative w-56 h-32 rounded-md"
        style={{
          background:
            'linear-gradient(180deg, #4b5563 0%, #1f2937 60%, #0b1220 100%)',
          boxShadow:
            'inset 0 -10px 18px rgba(0,0,0,0.7), 0 10px 32px rgba(0,0,0,0.8)',
        }}
      >
        <div
          className="absolute -top-4 left-1/2 -translate-x-1/2 w-64 h-7 rounded"
          style={{
            background:
              'linear-gradient(180deg, #6b7280, #374151 60%, #111827)',
            boxShadow: '0 4px 14px rgba(0,0,0,0.7)',
          }}
        />
        {/* Lingote quente */}
        <motion.div
          className="absolute -top-7 left-1/2 -translate-x-1/2 w-28 h-4 rounded-full"
          style={{
            background: `linear-gradient(90deg, #fde68a, ${accent}, #f97316)`,
            boxShadow: `0 0 28px ${accent}, 0 0 50px #f97316cc`,
          }}
          animate={{ opacity: [0.7, 1, 0.7] }}
          transition={{ duration: 1.2, repeat: Infinity }}
        />
      </div>

      {/* Texto cinematográfico */}
      <div className="absolute top-2 left-0 right-0 text-center">
        <div
          className="text-[10px] uppercase tracking-[0.5em]"
          style={{ color: `${accent}cc` }}
        >
          Selecione um aprimoramento
        </div>
        <div className="text-white/70 text-xs mt-1">
          O metal aguarda o golpe
        </div>
      </div>
    </motion.div>
  );
}

// ============================================================
// Banner de resultado pós-compra. Aparece logo abaixo da bigorna.
// ============================================================
function ForgeResultBannerView({
  banner,
}: {
  banner: ForgeResultBanner | null;
}) {
  return (
    <div className="w-full max-w-md min-h-[58px] flex items-center justify-center">
      <AnimatePresence mode="wait">
        {banner && (
          <motion.div
            key={`banner-${banner.at}`}
            initial={{ opacity: 0, y: -8, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.32, ease: 'easeOut' }}
            className="rounded-lg border px-4 py-2 flex items-center gap-3"
            style={{
              borderColor: banner.masterpiece
                ? '#fde047'
                : `${FORGE_CATEGORY_COLOR[banner.upgrade.category]}cc`,
              background: banner.masterpiece
                ? 'linear-gradient(180deg, #facc15 0%, #92400e 80%)'
                : `linear-gradient(180deg, ${FORGE_CATEGORY_COLOR[banner.upgrade.category]}33 0%, rgba(0,0,0,0.6) 100%)`,
              boxShadow: banner.masterpiece
                ? '0 0 24px #facc1599, inset 0 0 18px #fde04766'
                : `0 0 14px ${FORGE_CATEGORY_COLOR[banner.upgrade.category]}55`,
            }}
          >
            <span
              className="text-2xl"
              style={{
                filter: banner.masterpiece
                  ? 'drop-shadow(0 0 8px #fde047cc)'
                  : undefined,
              }}
            >
              {banner.upgrade.icon}
            </span>
            <div className="text-left">
              <div
                className="text-[10px] uppercase tracking-[0.3em] font-bold"
                style={{
                  color: banner.masterpiece ? '#fef9c3' : '#fff',
                }}
              >
                {banner.masterpiece
                  ? '✦ OBRA-PRIMA CONCLUÍDA'
                  : 'Forja concluída'}
              </div>
              <div className="text-white text-sm font-semibold leading-tight">
                {banner.upgrade.name}
              </div>
              <div className="text-white/75 text-[11px] tabular-nums">
                Nível{' '}
                <span className="text-white font-bold">
                  {banner.newLevel}
                </span>
                <span className="text-white/45">
                  {' '}
                  / {banner.upgrade.maxLevel}
                </span>
                <span className="ml-2 text-white/50">
                  · {FORGE_CATEGORY_LABEL[banner.upgrade.category]}
                </span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ============================================================
// Histórico das últimas 3 forjas desta sessão.
// Não persiste — limpa ao fechar a Forja.
// ============================================================
function ForgeHistoryView({ entries }: { entries: ForgeHistoryEntry[] }) {
  if (entries.length === 0) return null;
  return (
    <div className="w-full max-w-md mt-1">
      <div className="text-[9px] uppercase tracking-[0.3em] text-white/45 mb-1 px-1">
        Últimas forjas
      </div>
      <div className="space-y-1">
        <AnimatePresence initial={false}>
          {entries.map((e) => (
            <motion.div
              key={e.id}
              layout
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="flex items-center gap-2 rounded-md border bg-black/40 px-2 py-1"
              style={{
                borderColor: e.masterpiece
                  ? '#fde04788'
                  : `${e.accent}55`,
                boxShadow: e.masterpiece
                  ? '0 0 10px #facc1544, inset 0 0 8px #fde04722'
                  : undefined,
              }}
            >
              <span className="text-base">{e.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="text-white text-[11px] font-medium truncate">
                  {e.name}
                </div>
                <div className="text-white/50 text-[10px] tabular-nums">
                  Nv {e.level}/{e.maxLevel}
                  {e.masterpiece && (
                    <span className="ml-1 text-yellow-300 font-bold">
                      ✦ máx
                    </span>
                  )}
                </div>
              </div>
              <span
                className="text-[9px] uppercase tracking-widest font-semibold"
                style={{ color: e.accent }}
              >
                {FORGE_CATEGORY_LABEL[e.category]}
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
