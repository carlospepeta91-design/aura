'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useGameStore } from '@/store/gameStore';
import {
  setShakeTarget,
  triggerScreenShake,
  stopScreenShake,
} from '@/lib/perfRuntime';
import { useRenderCounter } from '@/hooks/useRenderCounter';
import GameHud from './GameHud';
import UpgradePanel from './UpgradePanel';
import TransformationModal from './TransformationModal';
import FloatingTextLayer from './FloatingTextLayer';
import PassiveChoiceModal from './PassiveChoiceModal';
import PrestigeCutscene from './PrestigeCutscene';
import FormTransformationCinematic from './FormTransformationCinematic';
import TechniqueDock from './TechniqueDock';
import AutoClickButton from './AutoClickButton';
import FpsMeter from '@/components/debug/FpsMeter';
import AudioEventBridge from '@/components/audio/AudioEventBridge';
import ArenaPanel from './ArenaPanel';
import ProgressionTabs from './ProgressionTabs';
import SettingsCluster from './SettingsCluster';
import ForgeSceneOverlay from './ForgeSceneOverlay';

export default function GameScreen() {
  useRenderCounter('GameScreen');
  const tick = useGameStore((s) => s.tick);
  const loadGame = useGameStore((s) => s.loadGame);
  const shakeNonce = useGameStore((s) => s.shakeNonce);
  const shakeIntensity = useGameStore((s) => s.shakeIntensity);
  const bossBannerAt = useGameStore((s) => s.bossBannerAt);
  const bossEscapedAt = useGameStore((s) => s.bossEscapedAt);
  const ascensionBossEscapedAt = useGameStore((s) => s.ascensionBossEscapedAt);
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Auto Click (Phase 2.3.4) — lê estado mais recente direto da store no tick
  // para evitar reanexar o setInterval quando ki/combo mudam.
  const autoClickEnabled = useGameStore((s) => s.autoClickEnabled);
  const autoClickRate = useGameStore((s) => s.autoClickRate);

  const [loaded, setLoaded] = useState(false);
  const [showBossBanner, setShowBossBanner] = useState(false);
  const [showEscapedBanner, setShowEscapedBanner] = useState(false);
  const [showAscensionEscapedBanner, setShowAscensionEscapedBanner] = useState(false);
  const lastBannerRef = useRef(0);
  const lastEscapedRef = useRef(0);
  const lastAscensionEscapedRef = useRef(0);

  // Anexa o root ao driver imperativo de shake (perfRuntime).
  useEffect(() => {
    setShakeTarget(rootRef.current);
    return () => {
      setShakeTarget(null);
      stopScreenShake();
    };
  }, []);

  useEffect(() => {
    loadGame();
    setLoaded(true);
  }, [loadGame]);

  useEffect(() => {
    if (!loaded) return;
    const id = setInterval(() => {
      // Pausa total enquanto a Forja está aberta.
      if (useGameStore.getState().forgeSceneOpen) return;
      tick();
    }, 1000);
    return () => clearInterval(id);
  }, [tick, loaded]);

  // Auto Click loop — chamado em intervalo fixo. Usa store.getState() para
  // sempre ver flags atuais e respeitar bloqueios de cutscene/modal.
  useEffect(() => {
    if (!loaded) return;
    if (!autoClickEnabled) return;
    const intervalMs = Math.max(150, Math.floor(1000 / Math.max(1, autoClickRate)));
    const id = setInterval(() => {
      // Pausa se aba oculta.
      if (typeof document !== 'undefined' && document.hidden) return;
      const s = useGameStore.getState();
      // Bloqueios duros: cutscenes/modais críticos.
      if (
        s.showTransformationModal ||
        s.showPassiveChoiceModal ||
        s.showPrestigeConfirm ||
        s.prestigeCutsceneStage !== null ||
        s.pendingFormCinematicId !== null ||
        s.forgeSceneOpen
      ) {
        return;
      }
      // Sintetiza coordenadas próximas ao centro do personagem.
      const cx =
        typeof window !== 'undefined' ? window.innerWidth / 2 : 400;
      const cy =
        typeof window !== 'undefined' ? Math.min(window.innerHeight * 0.55, 320) : 320;
      s.clickCharacter(cx + (Math.random() * 16 - 8), cy + (Math.random() * 12 - 6), {
        source: 'auto',
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [autoClickEnabled, autoClickRate, loaded]);

  // Screen shake imperativo via perfRuntime (RAF, sem React state).
  useEffect(() => {
    if (shakeNonce === 0) return;
    triggerScreenShake(shakeIntensity);
  }, [shakeNonce, shakeIntensity]);

  // Boss banner
  useEffect(() => {
    if (bossBannerAt > lastBannerRef.current) {
      lastBannerRef.current = bossBannerAt;
      setShowBossBanner(true);
      const t = setTimeout(() => setShowBossBanner(false), 2200);
      return () => clearTimeout(t);
    }
  }, [bossBannerAt]);

  // Boss escaped banner
  useEffect(() => {
    if (bossEscapedAt > lastEscapedRef.current) {
      lastEscapedRef.current = bossEscapedAt;
      setShowEscapedBanner(true);
      const t = setTimeout(() => setShowEscapedBanner(false), 2200);
      return () => clearTimeout(t);
    }
  }, [bossEscapedAt]);

  // Ascension boss escaped banner
  useEffect(() => {
    if (ascensionBossEscapedAt > lastAscensionEscapedRef.current) {
      lastAscensionEscapedRef.current = ascensionBossEscapedAt;
      setShowAscensionEscapedBanner(true);
      const t = setTimeout(() => setShowAscensionEscapedBanner(false), 2800);
      return () => clearTimeout(t);
    }
  }, [ascensionBossEscapedAt]);

  return (
    <div
      ref={rootRef}
      className="relative min-h-screen overflow-hidden"
      style={{ willChange: 'transform' }}
    >
      <BackgroundFX />

      <div className="relative z-10 max-w-7xl mx-auto p-4 lg:p-6 space-y-4">
        <header className="text-center pt-2 pb-1">
          <h1 className="text-3xl sm:text-4xl font-black tracking-wider">
            <span className="bg-gradient-to-r from-amber-300 via-rose-400 to-cyan-300 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(251,191,36,0.4)]">
              AURA BREAK
            </span>
          </h1>
          <p className="text-[10px] uppercase tracking-[0.5em] text-white/40 mt-1">
            O Ascendente
          </p>
        </header>

        <GameHud />

        {/* Layout principal: 3 colunas no desktop, empilhado no mobile.
            - Desktop: [Progressão | Arena | Upgrades + Técnicas + AutoClick]
            - Mobile (ordem): Arena → AutoClick → Técnicas → Upgrades → Progressão */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_minmax(0,1fr)_320px] lg:items-start">
          {/* Coluna esquerda — Progressão (tabs) */}
          <div className="order-5 lg:order-1 lg:sticky lg:top-4 min-w-0">
            <ProgressionTabs />
          </div>

          {/* Coluna central — Arena (apenas Arena agora; técnicas migraram) */}
          <div className="order-1 lg:order-2 flex flex-col gap-4 min-w-0">
            <ArenaPanel />
            {/* AutoClick aparece logo abaixo da Arena no desktop também,
                em uma faixa fina que não polui o palco. */}
            <div className="hidden lg:block">
              <AutoClickButton />
            </div>
          </div>

          {/* AutoClick no mobile entre Arena e Técnicas */}
          <div className="order-2 lg:hidden min-w-0">
            <AutoClickButton />
          </div>

          {/* Coluna direita (desktop) — Upgrades + Técnicas */}
          <div className="hidden lg:flex lg:order-3 lg:sticky lg:top-4 lg:flex-col lg:gap-4 min-w-0">
            <UpgradePanel />
            <TechniqueDock />
          </div>

          {/* Mobile: Técnicas vêm antes dos Upgrades */}
          <div className="order-3 lg:hidden min-w-0">
            <TechniqueDock />
          </div>
          <div className="order-4 lg:hidden min-w-0">
            <UpgradePanel />
          </div>
        </div>

        <div className="h-6" />
      </div>

      <FloatingTextLayer />
      <TransformationModal />
      <FormTransformationCinematic />
      <PassiveChoiceModal />
      <PrestigeCutscene />
      <ForgeSceneOverlay />
      <SettingsCluster />
      <FpsMeter />
      <AudioEventBridge />

      {/* Boss-defeated banner */}
      <AnimatePresence>
        {showBossBanner && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
          >
            <div
              className="px-6 py-3 rounded-xl border-2 backdrop-blur-md text-center"
              style={{
                borderColor: '#fde047',
                background: 'linear-gradient(180deg, rgba(180,83,9,0.4), rgba(0,0,0,0.7))',
                boxShadow: '0 0 50px rgba(253,224,71,0.7)',
              }}
            >
              <div className="text-[10px] uppercase tracking-[0.3em] text-amber-200/80">
                ⚔ Vitória
              </div>
              <div className="text-2xl font-black text-amber-200 drop-shadow-[0_0_10px_rgba(253,224,71,0.8)]">
                MINI-CHEFÃO DERROTADO
              </div>
              <div className="text-xs text-amber-100/70 mt-1">
                Recompensa extra concedida
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Boss-escaped banner */}
      <AnimatePresence>
        {showEscapedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
          >
            <div
              className="px-6 py-3 rounded-xl border-2 backdrop-blur-md text-center"
              style={{
                borderColor: '#94a3b8',
                background: 'linear-gradient(180deg, rgba(30,41,59,0.6), rgba(0,0,0,0.7))',
                boxShadow: '0 0 40px rgba(148,163,184,0.5)',
              }}
            >
              <div className="text-[10px] uppercase tracking-[0.3em] text-slate-300/80">
                Tempo esgotado
              </div>
              <div className="text-2xl font-black text-slate-200">
                O MINI-CHEFÃO ESCAPOU
              </div>
              <div className="text-xs text-slate-300/70 mt-1">
                Continue lutando — outro virá em breve.
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Ascension boss resisted banner */}
      <AnimatePresence>
        {showAscensionEscapedBanner && (
          <motion.div
            initial={{ opacity: 0, y: -40, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ type: 'spring', stiffness: 280, damping: 22 }}
            className="fixed top-20 left-1/2 -translate-x-1/2 z-40 pointer-events-none"
          >
            <div
              className="px-6 py-3 rounded-xl border-2 backdrop-blur-md text-center"
              style={{
                borderColor: '#22d3ee',
                background: 'linear-gradient(180deg, rgba(8,51,68,0.7), rgba(0,0,0,0.8))',
                boxShadow: '0 0 50px rgba(34,211,238,0.6)',
              }}
            >
              <div className="text-[10px] uppercase tracking-[0.3em] text-cyan-200/80">
                Desafio falhou
              </div>
              <div className="text-2xl font-black text-cyan-200 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)]">
                O GUARDIÃO AZUL RESISTIU À SUA AURA
              </div>
              <div className="text-xs text-cyan-100/70 mt-1">
                Tente novamente quando estiver pronto.
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function BackgroundFX() {
  return (
    <>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,#1e1b4b_0%,#020617_60%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom,#0f172a_0%,transparent_70%)]" />
      <div className="absolute inset-0 opacity-40 mix-blend-screen pointer-events-none stars-bg" />
      <div className="absolute inset-0 opacity-20 mix-blend-screen pointer-events-none stars-bg-2" />
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
          backgroundSize: '60px 60px',
        }}
      />
    </>
  );
}
