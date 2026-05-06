'use client';

// ============================================================
// FpsMeter — overlay de performance em modo dev.
//
// • Mostra: FPS, delta médio, tempo médio de update, contagens
//   de partículas/shockwaves/lightnings/damage texts/inimigos,
//   contagem de Pixi tickers e contadores de render React por
//   componente principal.
// • Atualiza no máximo a cada 250ms (não a cada frame).
// • Lê de fxRuntime + perfRuntime via polling (nada de
//   useSyncExternalStore disparando rerender por frame).
// • Permite alternar flags de debug/perf em runtime.
// • Visível em dev, ou se localStorage.aura.debug.fps === "true",
//   ou via tecla F8.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { getFxRuntime, type FxRuntimeStats } from '@/lib/fxRuntime';
import {
  getPerfFlags,
  getPerfStats,
  togglePerfFlag,
  type PerfFlagKey,
  type PerfFlags,
  type PerfStats,
} from '@/lib/perfRuntime';

const DEBUG_KEY = 'aura.debug.fps';
const POLL_INTERVAL_MS = 250;

function shouldShow(): boolean {
  if (typeof window === 'undefined') return false;
  if (process.env.NODE_ENV === 'development') return true;
  try {
    return window.localStorage.getItem(DEBUG_KEY) === 'true';
  } catch {
    return false;
  }
}

const FLAG_LABELS: Record<PerfFlagKey, string> = {
  disableScreenShake: 'Shake',
  disableParticles: 'Particles',
  disableDamageText: 'DmgText',
  disableAura: 'AuraFM',
  disableProjectileTrails: 'Trails',
  disableFilters: 'Filters',
  disableFramerMotionDuringGameplay: 'FM',
};

interface OverlayState {
  fx: FxRuntimeStats;
  perf: PerfStats;
  flags: PerfFlags;
}

export default function FpsMeter() {
  const [enabled, setEnabled] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [snapshot, setSnapshot] = useState<OverlayState | null>(null);
  const tickRef = useRef<number | null>(null);

  useEffect(() => {
    setEnabled(shouldShow());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'F8') {
        setEnabled((v) => {
          const next = !v;
          try {
            window.localStorage.setItem(DEBUG_KEY, next ? 'true' : 'false');
          } catch {
            /* ignore */
          }
          return next;
        });
      }
      if (e.key === 'F9') {
        setCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const poll = () => {
      if (cancelled) return;
      setSnapshot({
        fx: { ...getFxRuntime() },
        perf: getPerfStats(),
        flags: { ...getPerfFlags() },
      });
      tickRef.current = window.setTimeout(poll, POLL_INTERVAL_MS);
    };
    poll();
    return () => {
      cancelled = true;
      if (tickRef.current != null) window.clearTimeout(tickRef.current);
    };
  }, [enabled]);

  if (!enabled || !snapshot) return null;

  const { fx, perf, flags } = snapshot;
  const fpsColor =
    fx.fps >= 55 ? '#86efac' : fx.fps >= 40 ? '#fde68a' : '#fb7185';

  return (
    <div
      style={{
        position: 'fixed',
        top: 8,
        left: 8,
        zIndex: 9999,
        padding: '6px 10px',
        borderRadius: 8,
        background: 'rgba(0,0,0,0.82)',
        border: '1px solid rgba(255,255,255,0.14)',
        color: '#e5e7eb',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 11,
        lineHeight: 1.45,
        pointerEvents: 'auto',
        minWidth: 200,
        maxWidth: 280,
      }}
      aria-hidden
    >
      <div
        style={{
          fontWeight: 700,
          color: fpsColor,
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>
          FPS {Math.round(fx.fps)} {fx.tickerActive ? '' : '⏸'}
        </span>
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          style={{
            background: 'transparent',
            border: 'none',
            color: '#94a3b8',
            cursor: 'pointer',
            fontSize: 11,
            padding: 0,
          }}
        >
          {collapsed ? '▸' : '▾'}
        </button>
      </div>
      <div>
        Δ {perf.avgDeltaMs.toFixed(1)}ms · upd {perf.avgUpdateMs.toFixed(1)}ms
      </div>
      <div>
        page {perf.pageFps > 0 ? Math.round(perf.pageFps) : '—'} fps · pixi {Math.round(fx.fps)}
      </div>

      {!collapsed && (
        <>
          <div>
            fx: {fx.effective}
            {fx.effective !== fx.autoTarget ? ` (auto→${fx.autoTarget})` : ''}
          </div>
          <div>
            p {perf.activeParticles} · sw {perf.activeShockwaves} · ln{' '}
            {perf.activeLightnings}
          </div>
          <div>
            dt {perf.activeDamageTexts} · en {perf.activeEnemies} · prj{' '}
            {perf.activeProjectiles}
          </div>
          <div>
            pixi {perf.pixiTickerCount} · listeners {perf.domListenerCount}
          </div>
          <div>
            dpr {fx.dpr.toFixed(2)} · res {fx.resolution.toFixed(2)}
          </div>
          {Object.keys(perf.renderCounts).length > 0 && (
            <div style={{ marginTop: 4, opacity: 0.85 }}>
              {Object.entries(perf.renderCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 6)
                .map(([k, v]) => (
                  <div key={k} style={{ fontSize: 10 }}>
                    r:{k} {v}
                  </div>
                ))}
            </div>
          )}
          <div
            style={{
              marginTop: 6,
              display: 'flex',
              flexWrap: 'wrap',
              gap: 3,
            }}
          >
            {(Object.keys(FLAG_LABELS) as PerfFlagKey[]).map((k) => {
              const on = flags[k];
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => togglePerfFlag(k)}
                  title={k}
                  style={{
                    fontSize: 9,
                    padding: '2px 5px',
                    borderRadius: 4,
                    border: '1px solid rgba(255,255,255,0.18)',
                    background: on ? '#7f1d1d' : 'rgba(255,255,255,0.06)',
                    color: on ? '#fecaca' : '#cbd5e1',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  {on ? '✕ ' : '· '}
                  {FLAG_LABELS[k]}
                </button>
              );
            })}
          </div>
          <div style={{ opacity: 0.55, fontSize: 9, marginTop: 4 }}>
            F8 alterna · F9 colapsa · click toggle flags
          </div>
        </>
      )}
    </div>
  );
}
