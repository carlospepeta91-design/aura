'use client';

// ============================================================
// perfRuntime — runtime singleton para perf debugging.
//
// Objetivos:
//   1. Centralizar flags de debug/perf que precisam REALMENTE
//      cortar trabalho (não só esconder visual).
//   2. Coletar métricas (FPS, delta médio, tempo de update,
//      contagens de entidades, contadores de render React) sem
//      causar rerender por frame — atualização é lida via
//      polling no overlay (250ms).
//   3. Driver de screen shake fora do React/Framer.
//
// Sem dependências de Zustand / Framer / Pixi (importável de
// qualquer lugar, inclusive do gameStore).
// ============================================================

const FLAG_KEYS = [
  'disableScreenShake',
  'disableParticles',
  'disableDamageText',
  'disableAura',
  'disableProjectileTrails',
  'disableFilters',
  'disableFramerMotionDuringGameplay',
] as const;

export type PerfFlagKey = (typeof FLAG_KEYS)[number];

export type PerfFlags = Record<PerfFlagKey, boolean>;

const STORAGE_KEY = 'aura.perf.flags';

function loadFlagsFromStorage(): PerfFlags {
  const base: PerfFlags = {
    disableScreenShake: false,
    disableParticles: false,
    disableDamageText: false,
    disableAura: false,
    disableProjectileTrails: false,
    disableFilters: false,
    disableFramerMotionDuringGameplay: false,
  };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PerfFlags>;
    for (const k of FLAG_KEYS) {
      if (typeof parsed[k] === 'boolean') base[k] = parsed[k] as boolean;
    }
  } catch {
    /* ignore */
  }
  return base;
}

function saveFlagsToStorage(f: PerfFlags) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(f));
  } catch {
    /* ignore */
  }
}

// ---- Métricas internas (mutáveis, lidas via getter) ----------
let flags: PerfFlags = loadFlagsFromStorage();
const flagListeners = new Set<(f: PerfFlags) => void>();

let fpsValue = 60;
let avgDeltaMs = 16.67;
let avgUpdateMs = 0;
let lastUpdateAt = 0;
let activeEnemies = 0;       // jogo é clicker → sempre 1, mas exposto.
let activeProjectiles = 0;   // não há projéteis hoje, fica em 0.
let activeParticles = 0;
let activeShockwaves = 0;
let activeLightnings = 0;
let activeDamageTexts = 0;
let pixiTickerCount = 0;     // nº de Pixi Applications criadas (sanity check).
let domListenerCount = 0;    // contadores de listeners ad hoc.

const renderCounts = new Map<string, number>();

// ---- Flags API ----------------------------------------------
export function getPerfFlags(): PerfFlags {
  return flags;
}

export function setPerfFlag(key: PerfFlagKey, value: boolean): void {
  if (flags[key] === value) return;
  flags = { ...flags, [key]: value };
  saveFlagsToStorage(flags);
  flagListeners.forEach((l) => l(flags));
}

export function togglePerfFlag(key: PerfFlagKey): void {
  setPerfFlag(key, !flags[key]);
}

export function subscribePerfFlags(l: (f: PerfFlags) => void): () => void {
  flagListeners.add(l);
  return () => {
    flagListeners.delete(l);
  };
}

// ---- Métricas API -------------------------------------------
export interface PerfStats {
  fps: number;
  pageFps: number;
  avgDeltaMs: number;
  avgUpdateMs: number;
  activeEnemies: number;
  activeProjectiles: number;
  activeParticles: number;
  activeShockwaves: number;
  activeLightnings: number;
  activeDamageTexts: number;
  pixiTickerCount: number;
  domListenerCount: number;
  renderCounts: Record<string, number>;
}

export function getPerfStats(): PerfStats {
  const rc: Record<string, number> = {};
  renderCounts.forEach((v, k) => {
    rc[k] = v;
  });
  return {
    fps: fpsValue,
    pageFps: pageFpsAvg,
    avgDeltaMs,
    avgUpdateMs,
    activeEnemies,
    activeProjectiles,
    activeParticles,
    activeShockwaves,
    activeLightnings,
    activeDamageTexts,
    pixiTickerCount,
    domListenerCount,
    renderCounts: rc,
  };
}

export function reportFps(fps: number, deltaMs: number) {
  if (Number.isFinite(fps)) fpsValue = fps;
  if (Number.isFinite(deltaMs) && deltaMs > 0) {
    // EMA simples
    avgDeltaMs = avgDeltaMs * 0.85 + deltaMs * 0.15;
  }
}

export function reportUpdateTime(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return;
  avgUpdateMs = avgUpdateMs * 0.8 + ms * 0.2;
  lastUpdateAt = performance.now();
}

export function reportCounts(p: {
  enemies?: number;
  projectiles?: number;
  particles?: number;
  shockwaves?: number;
  lightnings?: number;
  damageTexts?: number;
}) {
  if (p.enemies != null) activeEnemies = p.enemies;
  if (p.projectiles != null) activeProjectiles = p.projectiles;
  if (p.particles != null) activeParticles = p.particles;
  if (p.shockwaves != null) activeShockwaves = p.shockwaves;
  if (p.lightnings != null) activeLightnings = p.lightnings;
  if (p.damageTexts != null) activeDamageTexts = p.damageTexts;
}

export function incPixiTickerCount(delta: number) {
  pixiTickerCount = Math.max(0, pixiTickerCount + delta);
}
export function incDomListenerCount(delta: number) {
  domListenerCount = Math.max(0, domListenerCount + delta);
}

export function bumpRenderCount(name: string) {
  renderCounts.set(name, (renderCounts.get(name) ?? 0) + 1);
}

export function resetRenderCounts() {
  renderCounts.clear();
}

// ---- Page FPS sampler (RAF real, independente do Pixi) -----
// Mede FPS da página principal (rAF). Usado pelo Auto Quality
// Detector para degradar baseado no FPS REAL, não só no ticker
// do Pixi (que pode reportar 60 mesmo com a página travando).
let pageFpsSamples: number[] = [];
let pageFpsLastT = 0;
let pageFpsRaf: number | null = null;
let pageFpsAvg = 60;

function pageFpsLoop(now: number) {
  if (pageFpsLastT > 0) {
    const dt = now - pageFpsLastT;
    if (dt > 0 && dt < 200) {
      const inst = 1000 / dt;
      pageFpsSamples.push(inst);
      if (pageFpsSamples.length > 120) pageFpsSamples.shift();
      // EMA suave para evitar jitter.
      pageFpsAvg = pageFpsAvg * 0.92 + inst * 0.08;
    }
  }
  pageFpsLastT = now;
  pageFpsRaf = requestAnimationFrame(pageFpsLoop);
}

export function startPageFpsSampler() {
  if (typeof window === 'undefined') return;
  if (pageFpsRaf != null) return;
  pageFpsLastT = 0;
  pageFpsRaf = window.requestAnimationFrame(pageFpsLoop);
}

export function stopPageFpsSampler() {
  if (pageFpsRaf != null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(pageFpsRaf);
  }
  pageFpsRaf = null;
  pageFpsSamples = [];
}

/** FPS médio da página (rAF). 0 se ainda não houver amostras. */
export function getPageFps(): number {
  if (pageFpsSamples.length < 4) return 0;
  return pageFpsAvg;
}

/** FPS médio em janela curta (últimas N amostras). */
export function getPageFpsWindow(samples = 60): number {
  const n = Math.min(samples, pageFpsSamples.length);
  if (n < 4) return 0;
  let sum = 0;
  for (let i = pageFpsSamples.length - n; i < pageFpsSamples.length; i++) {
    sum += pageFpsSamples[i];
  }
  return sum / n;
}

// ---- Screen shake driver (fora do React) --------------------
let shakeTarget: HTMLElement | null = null;
let shakeIntensity = 0;
let shakeRafId: number | null = null;
let shakeStartedAt = 0;
let shakeRunning = false;

const SHAKE_MAX_INTENSITY = 1.2;
const SHAKE_DURATION_MS = 320;

export function setShakeTarget(el: HTMLElement | null) {
  if (shakeTarget && shakeTarget !== el) {
    shakeTarget.style.transform = '';
  }
  shakeTarget = el;
}

export function triggerScreenShake(intensity: number) {
  if (flags.disableScreenShake) return;
  if (typeof window === 'undefined') return;
  if (!shakeTarget) return;
  const i = Math.min(SHAKE_MAX_INTENSITY, Math.max(shakeIntensity, intensity));
  shakeIntensity = i;
  shakeStartedAt = performance.now();
  if (!shakeRunning) {
    shakeRunning = true;
    shakeRafId = window.requestAnimationFrame(shakeLoop);
  }
}

function shakeLoop(now: number) {
  if (!shakeTarget) {
    shakeRunning = false;
    return;
  }
  const elapsed = now - shakeStartedAt;
  const t = elapsed / SHAKE_DURATION_MS;
  if (t >= 1 || flags.disableScreenShake) {
    shakeTarget.style.transform = '';
    shakeIntensity = 0;
    shakeRunning = false;
    shakeRafId = null;
    return;
  }
  // Decay: easeOut quadratic.
  const decay = (1 - t) * (1 - t);
  const amp = shakeIntensity * decay;
  // Frequência de oscilação (~30Hz)
  const phase = elapsed * 0.18;
  const dx = Math.sin(phase) * 6 * amp;
  const dy = Math.cos(phase * 1.3) * 4 * amp;
  shakeTarget.style.transform = `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0)`;
  shakeRafId = window.requestAnimationFrame(shakeLoop);
}

export function stopScreenShake() {
  if (shakeRafId != null && typeof window !== 'undefined') {
    window.cancelAnimationFrame(shakeRafId);
  }
  shakeRafId = null;
  shakeRunning = false;
  shakeIntensity = 0;
  if (shakeTarget) shakeTarget.style.transform = '';
}

// ---- Debug helpers (dev) ------------------------------------
if (typeof window !== 'undefined') {
  // Expor no console pra inspeção rápida.
  (window as unknown as { __auraPerf?: unknown }).__auraPerf = {
    getStats: getPerfStats,
    getFlags: getPerfFlags,
    setFlag: setPerfFlag,
    toggle: togglePerfFlag,
    resetRenderCounts,
  };
  void lastUpdateAt;
}
