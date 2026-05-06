'use client';

// ============================================================
// PixiAuraStage — Camada visual cinemática (PixiJS v8).
// Fase 2.2: Otimizações de performance.
//   - Pooling de Graphics (partículas, shockwaves, raios).
//   - Resolution cap por qualidade.
//   - Qualidade adaptativa (modo Auto) com hysteresis.
//   - Redução de emissão quando idle (sem combo, sem técnica).
//   - BlurFilter só em qualidade Alto (e não em mobile balanceado).
//   - Instrumentação via fxRuntime, no máximo 2 Hz.
// ============================================================

import { useEffect, useRef } from 'react';
import {
  Application,
  Container,
  Graphics,
  Ticker,
  BlurFilter,
} from 'pixi.js';
import type { FormId, TechniqueVisualKind } from '@/types/game';
import {
  AURA_VISUALS,
  type FxCaps,
  type FxQuality,
  type FxEffectiveQuality,
  capsForQuality,
  isMobileEnv,
  pickInitialEffectiveForDevice,
  resolveEffective,
} from '@/data/auraVisuals';
import { setFxRuntime } from '@/lib/fxRuntime';
import {
  getPerfFlags,
  incPixiTickerCount,
  incDomListenerCount,
  reportCounts,
  startPageFpsSampler,
  stopPageFpsSampler,
  getPageFpsWindow,
} from '@/lib/perfRuntime';

export interface PixiAuraStageProps {
  currentFormId: FormId;
  combo: number;
  comboTier: number;
  clickNonce: number;
  critNonce: number;
  miniBossDefeatNonce: number;
  ascensionDefeatNonce: number;
  formChangeNonce: number;
  techniqueEventNonce: number;
  lastTechniqueVisualKind: TechniqueVisualKind | null;
  meditationActive: boolean;
  limitBreakActive: boolean;
  /** Modo escolhido pelo usuário (auto/high/balanced/reduced/off). */
  quality: FxQuality;
  reducedMotion: boolean;
}

interface Particle {
  g: Graphics;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  baseAlpha: number;
  alive: boolean;
}

interface Shockwave {
  g: Graphics;
  life: number;
  maxLife: number;
  maxRadius: number;
  color: number;
  width: number;
  alive: boolean;
}

interface Lightning {
  g: Graphics;
  life: number;
  maxLife: number;
  alive: boolean;
}

// --- Hysteresis FPS controller --------------------------------
// Thresholds usados sobre min(pageFps, pixiFps) — sinal mais
// confiável que ticker.FPS sozinho. Hysteresis larga (≥6 FPS de
// gap entre down e up) para evitar oscilação.
const FPS_DOWN_TO_BALANCED = 45;
const FPS_DOWN_TO_REDUCED = 32;
const FPS_DOWN_TO_OFF = 22;
const FPS_UP_TO_BALANCED = 52;
const FPS_UP_TO_HIGH = 58;
const FPS_UP_TO_REDUCED = 36; // só sai de 'off' se voltou a respirar.
const DECISION_COOLDOWN_MS = 4000;

export default function PixiAuraStage(props: PixiAuraStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<Application | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const seenRef = useRef({
    clickNonce: props.clickNonce,
    critNonce: props.critNonce,
    miniBossDefeatNonce: props.miniBossDefeatNonce,
    ascensionDefeatNonce: props.ascensionDefeatNonce,
    formChangeNonce: props.formChangeNonce,
    techniqueEventNonce: props.techniqueEventNonce,
  });

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    let onVisibility: (() => void) | null = null;

    const host = containerRef.current;
    if (!host) return;

    const app = new Application();
    appRef.current = app;

    // Active + dead lists (pooling)
    const particles: Particle[] = [];
    const particlePool: Graphics[] = [];
    const shockwaves: Shockwave[] = [];
    const shockwavePool: Graphics[] = [];
    const lightnings: Lightning[] = [];
    const lightningPool: Graphics[] = [];

    // Layers
    let bgGlow!: Graphics;
    let coreGlow!: Graphics;
    let orbitContainer!: Container;
    let orbits: Graphics[] = [];
    let particleLayer!: Container;
    let shockwaveLayer!: Container;
    let lightningLayer!: Container;
    let frenzyRing: Graphics | null = null;

    // Adaptive quality state
    const isMobile = isMobileEnv();
    let autoEffective: FxEffectiveQuality = pickInitialEffectiveForDevice();
    let effective: FxEffectiveQuality = resolveEffective(
      propsRef.current.quality,
      propsRef.current.reducedMotion,
      autoEffective,
    );
    let lastDecisionAt = performance.now();
    let lastEffective: FxEffectiveQuality = effective;
    let blurApplied = false;

    // FPS sampler (rolling avg) — amostras do ticker do Pixi.
    let fpsSamples: number[] = [];

    // Debug throttle
    let lastDebugPushAt = 0;

    function getCaps(): FxCaps {
      return capsForQuality(effective, isMobile);
    }

    function applyResolution() {
      const caps = getCaps();
      const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
      const target = Math.max(0.5, Math.min(dpr, caps.resolutionCap));
      const cur = app.renderer?.resolution ?? 1;
      if (Math.abs(cur - target) > 0.01) {
        try {
          app.renderer.resolution = target;
          if (host) app.renderer.resize(host.clientWidth, host.clientHeight);
        } catch {
          /* ignore */
        }
      }
    }

    function applyBlurFilters() {
      const caps = getCaps();
      const flags = getPerfFlags();
      const wantBlur = caps.enableBlurFilter && !flags.disableFilters;
      if (wantBlur && !blurApplied) {
        try {
          bgGlow.filters = [new BlurFilter({ strength: 8 })];
          coreGlow.filters = [new BlurFilter({ strength: 4 })];
          blurApplied = true;
        } catch {
          /* ignore */
        }
      } else if (!wantBlur && blurApplied) {
        bgGlow.filters = [];
        coreGlow.filters = [];
        blurApplied = false;
      }
    }

    function getCenter() {
      const w = app.renderer.width / app.renderer.resolution;
      const h = app.renderer.height / app.renderer.resolution;
      return { cx: w / 2, cy: h / 2 };
    }

    // -------- Pool helpers -----------------------------------
    function acquireParticleGfx(): Graphics {
      const g = particlePool.pop();
      if (g) {
        g.visible = true;
        return g;
      }
      return new Graphics();
    }
    function releaseParticleGfx(g: Graphics) {
      g.clear();
      g.visible = false;
      g.alpha = 1;
      g.scale.set(1);
      g.x = 0;
      g.y = 0;
      if (g.parent) g.parent.removeChild(g);
      // Cap pool size
      if (particlePool.length < 200) particlePool.push(g);
      else g.destroy();
    }
    function acquireShockwaveGfx(): Graphics {
      const g = shockwavePool.pop();
      if (g) {
        g.visible = true;
        return g;
      }
      return new Graphics();
    }
    function releaseShockwaveGfx(g: Graphics) {
      g.clear();
      g.visible = false;
      if (g.parent) g.parent.removeChild(g);
      if (shockwavePool.length < 30) shockwavePool.push(g);
      else g.destroy();
    }
    function acquireLightningGfx(): Graphics {
      const g = lightningPool.pop();
      if (g) {
        g.visible = true;
        return g;
      }
      return new Graphics();
    }
    function releaseLightningGfx(g: Graphics) {
      g.clear();
      g.visible = false;
      g.alpha = 1;
      if (g.parent) g.parent.removeChild(g);
      if (lightningPool.length < 30) lightningPool.push(g);
      else g.destroy();
    }

    // -------- Spawners ---------------------------------------
    function spawnParticle(burst = false) {
      const caps = getCaps();
      if (caps.maxParticles <= 0) return;
      if (getPerfFlags().disableParticles) return;
      if (particles.length >= caps.maxParticles) return;
      const cfg = AURA_VISUALS[propsRef.current.currentFormId];
      const { cx, cy } = getCenter();

      const angle = Math.random() * Math.PI * 2;
      const startR = burst ? 10 + Math.random() * 20 : 30 + Math.random() * 70;
      const x = cx + Math.cos(angle) * startR;
      const y = cy + Math.sin(angle) * startR;

      const speed = burst ? 2 + Math.random() * 2.5 : 0.4 + Math.random() * cfg.particleSpeed;
      const upBias = burst ? 0 : -0.6;
      const vx = Math.cos(angle) * speed * 0.6;
      const vy = Math.sin(angle) * speed * 0.6 + upBias;

      const g = acquireParticleGfx();
      g.clear();
      const r = 1.4 + Math.random() * 2.6;
      g.circle(0, 0, r).fill({ color: cfg.secondary, alpha: 1 });
      g.x = x;
      g.y = y;

      const baseAlpha = 0.7 + Math.random() * 0.3;
      g.alpha = baseAlpha;
      g.scale.set(1);
      particleLayer.addChild(g);

      const life = burst ? 28 + Math.random() * 18 : 60 + Math.random() * 50;
      particles.push({ g, vx, vy, life, maxLife: life, baseAlpha, alive: true });
    }

    function spawnShockwave(opts: {
      color: number;
      maxRadius: number;
      width: number;
      lifeFrames: number;
    }) {
      const caps = getCaps();
      if (!caps.enableShockwaves) return;
      if (getPerfFlags().disableProjectileTrails) return;
      // Cap total shockwaves in flight pra não acumular.
      if (shockwaves.length > 8) return;
      const { cx, cy } = getCenter();
      const g = acquireShockwaveGfx();
      g.x = cx;
      g.y = cy;
      shockwaveLayer.addChild(g);
      shockwaves.push({
        g,
        life: opts.lifeFrames,
        maxLife: opts.lifeFrames,
        maxRadius: opts.maxRadius,
        color: opts.color,
        width: opts.width,
        alive: true,
      });
    }

    function spawnLightning(color: number) {
      const caps = getCaps();
      if (!caps.enableLightning) return;
      if (getPerfFlags().disableProjectileTrails) return;
      if (lightnings.length > 6) return;
      const { cx, cy } = getCenter();
      const angle = Math.random() * Math.PI * 2;
      const len = 60 + Math.random() * 60;
      const segs = 5;
      const g = acquireLightningGfx();
      g.clear();
      g.moveTo(cx, cy);
      for (let i = 1; i <= segs; i++) {
        const t = i / segs;
        const tx = cx + Math.cos(angle) * len * t + (Math.random() - 0.5) * 12;
        const ty = cy + Math.sin(angle) * len * t + (Math.random() - 0.5) * 12;
        g.lineTo(tx, ty);
      }
      g.stroke({ color, width: 1.6, alpha: 0.9 });
      g.alpha = 1;
      lightningLayer.addChild(g);
      lightnings.push({ g, life: 8, maxLife: 8, alive: true });
    }

    function emitClickBurst(crit: boolean) {
      const cfg = AURA_VISUALS[propsRef.current.currentFormId];
      const caps = getCaps();
      // Reduz emissão se já estiver perto do cap.
      const usage = caps.maxParticles > 0 ? particles.length / caps.maxParticles : 1;
      const congestion = usage > 0.85 ? 0.5 : usage > 0.65 ? 0.8 : 1;
      const baseCount = crit
        ? Math.min(28, Math.floor(caps.maxParticles * 0.35))
        : Math.min(14, Math.floor(caps.maxParticles * 0.18));
      const count = Math.max(0, Math.floor(baseCount * congestion));
      for (let i = 0; i < count; i++) spawnParticle(true);
      spawnShockwave({
        color: cfg.glow,
        maxRadius: crit ? 180 : 120,
        width: crit ? 4 : 2.5,
        lifeFrames: crit ? 32 : 22,
      });
      if (crit) {
        spawnShockwave({ color: 0xffffff, maxRadius: 90, width: 2, lifeFrames: 14 });
        if (caps.enableLightning) {
          spawnLightning(0xffffff);
          spawnLightning(cfg.glow);
        }
      }
    }

    function emitMiniBossExplosion() {
      const caps = getCaps();
      const count = Math.min(30, Math.floor(caps.maxParticles * 0.4));
      for (let i = 0; i < count; i++) spawnParticle(true);
      spawnShockwave({ color: 0xfbbf24, maxRadius: 240, width: 5, lifeFrames: 40 });
      spawnShockwave({ color: 0xfde047, maxRadius: 160, width: 2.5, lifeFrames: 28 });
    }

    function emitAscensionExplosion() {
      const caps = getCaps();
      const count = Math.min(45, Math.floor(caps.maxParticles * 0.55));
      for (let i = 0; i < count; i++) spawnParticle(true);
      spawnShockwave({ color: 0x22d3ee, maxRadius: 320, width: 6, lifeFrames: 48 });
      spawnShockwave({ color: 0x67e8f9, maxRadius: 220, width: 3, lifeFrames: 36 });
      if (caps.enableLightning) {
        spawnLightning(0x22d3ee);
        spawnLightning(0xa5f3fc);
        spawnLightning(0xffffff);
      }
    }

    function emitFormChange() {
      const cfg = AURA_VISUALS[propsRef.current.currentFormId];
      const caps = getCaps();
      const count = Math.min(36, Math.floor(caps.maxParticles * 0.5));
      for (let i = 0; i < count; i++) spawnParticle(true);
      spawnShockwave({ color: cfg.glow, maxRadius: 260, width: 5, lifeFrames: 42 });
    }

    function emitTechnique(kind: TechniqueVisualKind | null) {
      if (!kind) return;
      const cfg = AURA_VISUALS[propsRef.current.currentFormId];
      const caps = getCaps();

      if (kind === 'ki_burst') {
        for (let i = 0; i < Math.min(16, caps.maxParticles * 0.18); i++) spawnParticle(true);
        spawnShockwave({ color: 0x67e8f9, maxRadius: 125, width: 2.4, lifeFrames: 20 });
        spawnLightning(0x67e8f9);
        return;
      }
      if (kind === 'aura_explosion') {
        for (let i = 0; i < Math.min(34, caps.maxParticles * 0.38); i++) spawnParticle(true);
        spawnShockwave({ color: 0xfde047, maxRadius: 280, width: 5.5, lifeFrames: 42 });
        spawnShockwave({ color: 0xffffff, maxRadius: 130, width: 2, lifeFrames: 18 });
        return;
      }
      if (kind === 'meditation') {
        for (let i = 0; i < Math.min(24, caps.maxParticles * 0.3); i++) spawnParticle(true);
        spawnShockwave({ color: 0xa7f3d0, maxRadius: 170, width: 2.5, lifeFrames: 36 });
        return;
      }
      if (kind === 'limit_break') {
        for (let i = 0; i < Math.min(44, caps.maxParticles * 0.52); i++) spawnParticle(true);
        spawnShockwave({ color: 0x22d3ee, maxRadius: 310, width: 6, lifeFrames: 50 });
        spawnShockwave({ color: 0x67e8f9, maxRadius: 210, width: 3, lifeFrames: 34 });
        if (caps.enableLightning) {
          spawnLightning(0x22d3ee);
          spawnLightning(0x67e8f9);
          spawnLightning(cfg.glow);
        }
      }
    }

    function rebuildOrbitals() {
      const cfg = AURA_VISUALS[propsRef.current.currentFormId];
      const caps = getCaps();
      for (const o of orbits) {
        o.destroy({ children: true });
      }
      orbits = [];
      orbitContainer.removeChildren();
      if (frenzyRing) {
        frenzyRing.destroy();
        frenzyRing = null;
      }
      if (!caps.enableOrbitals) return;
      const count = cfg.orbitalRings;
      for (let i = 0; i < count; i++) {
        const radius = 110 + i * 18;
        const ring = new Container();
        const g = new Graphics();
        g.circle(0, 0, radius).stroke({ color: cfg.glow, width: 1.5, alpha: 0.35 });
        const arc = new Graphics();
        arc.arc(0, 0, radius, 0, Math.PI * 0.45)
          .stroke({ color: cfg.secondary, width: 2.4, alpha: 0.85 });
        ring.addChild(g);
        ring.addChild(arc);
        orbits.push(arc);
        orbitContainer.addChild(ring);
      }
    }

    /**
     * Aplica qualidade nos orbitals SEM destruir/recriar Graphics.
     * Usado quando só `effective` muda (DPI/blur/orbitals on/off).
     * Se `enableOrbitals` ficou diferente entre estados:
     *  - habilitando: precisa rebuild (Graphics não existem).
     *  - desabilitando: apenas oculta o container (zero alocação).
     */
    function applyQualityToOrbitals() {
      const caps = getCaps();
      if (!caps.enableOrbitals) {
        orbitContainer.visible = false;
        if (frenzyRing) frenzyRing.visible = false;
        return;
      }
      // Re-habilitando.
      orbitContainer.visible = true;
      if (frenzyRing) frenzyRing.visible = true;
      // Se o número de Graphics já está correto, nada a fazer.
      const expectedCount = AURA_VISUALS[propsRef.current.currentFormId].orbitalRings;
      if (orbits.length === expectedCount) return;
      rebuildOrbitals();
    }

    function paintCore() {
      const cfg = AURA_VISUALS[propsRef.current.currentFormId];
      bgGlow.clear();
      bgGlow.circle(0, 0, cfg.coreRadius * 1.8).fill({ color: cfg.primary, alpha: 0.18 });
      coreGlow.clear();
      coreGlow.circle(0, 0, cfg.coreRadius).fill({ color: cfg.glow, alpha: cfg.coreAlpha * 0.5 });
      coreGlow.circle(0, 0, cfg.coreRadius * 0.6).fill({ color: cfg.secondary, alpha: cfg.coreAlpha });
    }

    function ensureFrenzyRing(active: boolean) {
      if (active && !frenzyRing) {
        const cfg = AURA_VISUALS[propsRef.current.currentFormId];
        const g = new Graphics();
        g.circle(0, 0, 150).stroke({ color: cfg.glow, width: 2.5, alpha: 0.9 });
        g.circle(0, 0, 150).stroke({ color: cfg.secondary, width: 1, alpha: 0.5 });
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.moveTo(Math.cos(a) * 145, Math.sin(a) * 145);
          g.lineTo(Math.cos(a) * 158, Math.sin(a) * 158);
        }
        g.stroke({ color: cfg.glow, width: 2, alpha: 0.8 });
        orbitContainer.addChild(g);
        frenzyRing = g;
      } else if (!active && frenzyRing) {
        frenzyRing.destroy();
        frenzyRing = null;
      }
    }

    // -------- Adaptive FPS controller (Auto only) ------------
    // Mede FPS REAL da página (rAF) via perfRuntime.startPageFpsSampler.
    // Pixi.ticker.FPS pode reportar 60 mesmo com a página engasgada,
    // então não é confiável como sinal único.
    function maybeAdjustAuto(now: number) {
      if (propsRef.current.quality !== 'auto') return;
      if (now - lastDecisionAt < DECISION_COOLDOWN_MS) return;

      // Combina o ticker do Pixi com o FPS real da página.
      // Pega o pior dos dois para evitar over-confidence do Pixi.
      const pageAvg = getPageFpsWindow(60);
      if (pageAvg <= 0) return; // ainda aquecendo
      let avg = pageAvg;
      if (fpsSamples.length >= 8) {
        let sum = 0;
        for (const v of fpsSamples) sum += v;
        const pixiAvg = sum / fpsSamples.length;
        avg = Math.min(pageAvg, pixiAvg);
      }

      let next: FxEffectiveQuality = autoEffective;
      // Down-shift agressivo se FPS muito ruim.
      if (avg < FPS_DOWN_TO_OFF) next = 'off';
      else if (autoEffective !== 'reduced' && autoEffective !== 'off' && avg < FPS_DOWN_TO_REDUCED) next = 'reduced';
      else if (autoEffective === 'high' && avg < FPS_DOWN_TO_BALANCED) next = 'balanced';
      // Up-shift gradual (nunca de 'off' direto pra 'high').
      else if (autoEffective === 'off' && avg > FPS_UP_TO_REDUCED) next = 'reduced';
      else if (autoEffective === 'reduced' && avg > FPS_UP_TO_BALANCED) next = 'balanced';
      else if (autoEffective === 'balanced' && avg > FPS_UP_TO_HIGH) next = 'high';

      if (next !== autoEffective) {
        autoEffective = next;
        lastDecisionAt = now;
        fpsSamples = [];
      }
    }

    // Init Pixi -------------------------------------------------
    (async () => {
      const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
      const initialCaps = capsForQuality(effective, isMobile);
      const initialResolution = Math.max(0.5, Math.min(dpr, initialCaps.resolutionCap));

      await app.init({
        background: '#000000',
        backgroundAlpha: 0,
        antialias: true,
        resolution: initialResolution,
        autoDensity: true,
        resizeTo: host,
      });
      if (cancelled) {
        app.destroy(true, { children: true, texture: true });
        return;
      }
      incPixiTickerCount(1);
      startPageFpsSampler();

      host.appendChild(app.canvas);
      app.canvas.style.pointerEvents = 'none';
      app.canvas.style.position = 'absolute';
      app.canvas.style.inset = '0';
      app.canvas.style.width = '100%';
      app.canvas.style.height = '100%';

      bgGlow = new Graphics();
      coreGlow = new Graphics();
      orbitContainer = new Container();
      particleLayer = new Container();
      shockwaveLayer = new Container();
      lightningLayer = new Container();

      applyBlurFilters();

      app.stage.addChild(bgGlow);
      app.stage.addChild(coreGlow);
      app.stage.addChild(orbitContainer);
      app.stage.addChild(particleLayer);
      app.stage.addChild(lightningLayer);
      app.stage.addChild(shockwaveLayer);

      function recenter() {
        const { cx, cy } = getCenter();
        bgGlow.position.set(cx, cy);
        coreGlow.position.set(cx, cy);
        orbitContainer.position.set(cx, cy);
      }

      paintCore();
      rebuildOrbitals();
      recenter();

      ro = new ResizeObserver(() => {
        recenter();
      });
      ro.observe(host);

      onVisibility = () => {
        if (document.hidden) app.ticker.stop();
        else app.ticker.start();
        setFxRuntime({ tickerActive: !document.hidden });
      };
      document.addEventListener('visibilitychange', onVisibility);
      incDomListenerCount(1);

      let currentForm: FormId = propsRef.current.currentFormId;

      setFxRuntime({
        effective,
        autoTarget: autoEffective,
        dpr,
        resolution: initialResolution,
        tickerActive: true,
      });

      // Ticker --------------------------------------------------
      const tickerCb = (ticker: Ticker) => {
        const dt = ticker.deltaTime;
        const p = propsRef.current;
        const cfg = AURA_VISUALS[p.currentFormId];

        // ---- Resolve qualidade efetiva ----
        const newEffective = resolveEffective(p.quality, p.reducedMotion, autoEffective);
        if (newEffective !== effective) {
          effective = newEffective;
        }
        const caps = getCaps();

        // ---- FPS sampler ----
        const now = performance.now();
        const fps = ticker.FPS;
        if (Number.isFinite(fps) && fps > 0) {
          fpsSamples.push(fps);
          if (fpsSamples.length > 120) fpsSamples.shift();
        }

        maybeAdjustAuto(now);

        // ---- Aplica mudanças visuais quando effective muda ----
        if (effective !== lastEffective) {
          lastEffective = effective;
          applyResolution();
          applyBlurFilters();
          // Não destrói orbitals — só oculta/reusa.
          applyQualityToOrbitals();
        }

        // ---- Form change ----
        if (p.currentFormId !== currentForm) {
          currentForm = p.currentFormId;
          paintCore();
          rebuildOrbitals();
        }

        // ---- Detect nonces ----
        const seen = seenRef.current;
        if (p.clickNonce !== seen.clickNonce) {
          const wasCrit = p.critNonce !== seen.critNonce;
          emitClickBurst(wasCrit);
          seen.clickNonce = p.clickNonce;
          if (wasCrit) seen.critNonce = p.critNonce;
        }
        if (p.critNonce !== seen.critNonce) {
          emitClickBurst(true);
          seen.critNonce = p.critNonce;
        }
        if (p.miniBossDefeatNonce !== seen.miniBossDefeatNonce) {
          emitMiniBossExplosion();
          seen.miniBossDefeatNonce = p.miniBossDefeatNonce;
        }
        if (p.ascensionDefeatNonce !== seen.ascensionDefeatNonce) {
          emitAscensionExplosion();
          seen.ascensionDefeatNonce = p.ascensionDefeatNonce;
        }
        if (p.formChangeNonce !== seen.formChangeNonce) {
          emitFormChange();
          seen.formChangeNonce = p.formChangeNonce;
        }
        if (p.techniqueEventNonce !== seen.techniqueEventNonce) {
          emitTechnique(p.lastTechniqueVisualKind);
          seen.techniqueEventNonce = p.techniqueEventNonce;
        }

        // ---- Combo intensity ----
        const tier = p.comboTier;
        const techniqueBoost = (p.meditationActive ? 0.25 : 0) + (p.limitBreakActive ? 0.65 : 0);
        const intensity = 1 + tier * 0.18 + Math.min(p.combo, 100) * 0.003 + techniqueBoost;

        // ---- Idle factor: reduz emissão se não houver combate intenso ----
        const idle = p.combo === 0 && !p.meditationActive && !p.limitBreakActive;
        const idleFactor = idle ? 0.45 : 1;

        // ---- Pulse core ----
        const tt = now;
        const pulse = 1 + Math.sin((tt / cfg.pulsePeriodMs) * Math.PI * 2) * (cfg.pulseScale - 1) * intensity;
        coreGlow.scale.set(pulse);
        bgGlow.scale.set(1 + (pulse - 1) * 0.5);
        coreGlow.alpha = 0.85 + Math.sin(tt / 700) * 0.1;

        // ---- Orbits rotate ----
        orbitContainer.rotation += 0.008 * dt * (1 + tier * 0.2);

        // ---- Frenzy ring ----
        ensureFrenzyRing((tier >= 3 || p.limitBreakActive) && caps.enableOrbitals);
        if (frenzyRing) {
          frenzyRing.rotation -= 0.04 * dt;
          frenzyRing.scale.set(1 + Math.sin(tt / 220) * 0.05);
        }

        // ---- Ambient particle spawn (com idle e qualidade) ----
        const spawnRate =
          (cfg.baseParticles / 60) *
          (1 + tier * 0.35 + techniqueBoost) *
          caps.ambientParticleMult *
          idleFactor *
          (caps.maxParticles > 0 ? 1 : 0);
        if (Math.random() < spawnRate * dt) {
          spawnParticle(false);
        }

        // ---- Ambient lightning ----
        if (
          caps.enableLightning &&
          caps.ambientLightningMult > 0 &&
          Math.random() <
            (cfg.lightningChance * caps.ambientLightningMult * (1 + tier * 0.4) +
              (p.limitBreakActive ? 0.03 : 0)) *
              idleFactor *
              dt
        ) {
          spawnLightning(p.limitBreakActive ? 0x67e8f9 : cfg.glow);
        }

        // ---- Update particles ----
        for (let i = particles.length - 1; i >= 0; i--) {
          const pt = particles[i];
          pt.g.x += pt.vx * dt;
          pt.g.y += pt.vy * dt;
          pt.vy -= 0.012 * dt;
          pt.vx *= 0.985;
          pt.life -= dt;
          const k = pt.life / pt.maxLife;
          pt.g.alpha = pt.baseAlpha * k;
          pt.g.scale.set(0.6 + k * 0.6);
          if (pt.life <= 0) {
            releaseParticleGfx(pt.g);
            // swap-remove
            particles[i] = particles[particles.length - 1];
            particles.pop();
          }
        }

        // ---- Update shockwaves ----
        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life -= dt;
          const k = 1 - sw.life / sw.maxLife;
          const r = sw.maxRadius * k;
          sw.g.clear();
          sw.g.circle(0, 0, r).stroke({ color: sw.color, width: sw.width, alpha: 1 - k });
          if (sw.life <= 0) {
            releaseShockwaveGfx(sw.g);
            shockwaves[i] = shockwaves[shockwaves.length - 1];
            shockwaves.pop();
          }
        }

        // ---- Update lightnings ----
        for (let i = lightnings.length - 1; i >= 0; i--) {
          const ln = lightnings[i];
          ln.life -= dt;
          ln.g.alpha = ln.life / ln.maxLife;
          if (ln.life <= 0) {
            releaseLightningGfx(ln.g);
            lightnings[i] = lightnings[lightnings.length - 1];
            lightnings.pop();
          }
        }

        // ---- Debug push (no máximo 2 Hz) ----
        if (now - lastDebugPushAt > 500) {
          lastDebugPushAt = now;
          setFxRuntime({
            fps: Math.round(ticker.FPS),
            effective,
            autoTarget: autoEffective,
            particles: particles.length,
            shockwaves: shockwaves.length,
            lightnings: lightnings.length,
            dpr,
            resolution: app.renderer.resolution,
            tickerActive: true,
          });
          reportCounts({
            particles: particles.length,
            shockwaves: shockwaves.length,
            lightnings: lightnings.length,
            enemies: 1,
            projectiles: 0,
          });
        }
      };

      app.ticker.add(tickerCb);
    })();

    // Cleanup ---------------------------------------------------
    return () => {
      cancelled = true;
      if (ro) ro.disconnect();
      if (onVisibility) {
        document.removeEventListener('visibilitychange', onVisibility);
        incDomListenerCount(-1);
      }
      const a = appRef.current;
      if (a) {
        try {
          a.ticker.stop();
          a.destroy(true, { children: true, texture: true });
          incPixiTickerCount(-1);
        } catch {
          /* ignore */
        }
      }
      stopPageFpsSampler();
      // Limpa pools (objetos já foram destruídos com a stage).
      particles.length = 0;
      shockwaves.length = 0;
      lightnings.length = 0;
      particlePool.length = 0;
      shockwavePool.length = 0;
      lightningPool.length = 0;
      appRef.current = null;
      setFxRuntime({ tickerActive: false, particles: 0, shockwaves: 0, lightnings: 0 });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden
      className="absolute inset-0 pointer-events-none"
      style={{ zIndex: 0 }}
    />
  );
}
