'use client';

// ============================================================
// FpsMeter — overlay simples de profiling em desenvolvimento.
// Aparece automaticamente em NODE_ENV=development OU quando
// localStorage.aura.debug.fps === "true".
// Não roda em produção por padrão.
// ============================================================

import { useEffect, useState, useSyncExternalStore } from 'react';
import { getFxRuntime, subscribeFxRuntime, type FxRuntimeStats } from '@/lib/fxRuntime';

const DEBUG_KEY = 'aura.debug.fps';

function shouldShow(): boolean {
  if (typeof window === 'undefined') return false;
  if (process.env.NODE_ENV === 'development') return true;
  try {
    return window.localStorage.getItem(DEBUG_KEY) === 'true';
  } catch {
    return false;
  }
}

function useFxRuntimeStats(): FxRuntimeStats {
  return useSyncExternalStore(subscribeFxRuntime, getFxRuntime, getFxRuntime);
}

export default function FpsMeter() {
  const [enabled, setEnabled] = useState(false);
  const stats = useFxRuntimeStats();

  useEffect(() => {
    setEnabled(shouldShow());
    // Atalho: pressionar F8 alterna o medidor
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
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!enabled) return null;

  const fpsColor =
    stats.fps >= 55 ? '#86efac' : stats.fps >= 40 ? '#fde68a' : '#fb7185';

  return (
    <div
      style={{
        position: 'fixed',
        top: 8,
        left: 8,
        zIndex: 9999,
        padding: '6px 10px',
        borderRadius: 8,
        background: 'rgba(0,0,0,0.78)',
        border: '1px solid rgba(255,255,255,0.12)',
        color: '#e5e7eb',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
        fontSize: 11,
        lineHeight: 1.45,
        pointerEvents: 'none',
        minWidth: 168,
      }}
      aria-hidden
    >
      <div style={{ fontWeight: 700, color: fpsColor }}>
        FPS {stats.fps} {stats.tickerActive ? '' : '⏸'}
      </div>
      <div>fx: {stats.effective}{stats.effective !== stats.autoTarget ? ` (auto→${stats.autoTarget})` : ''}</div>
      <div>
        p {stats.particles} · sw {stats.shockwaves} · ln {stats.lightnings}
      </div>
      <div>
        dpr {stats.dpr.toFixed(2)} · res {stats.resolution.toFixed(2)}
      </div>
      <div style={{ opacity: 0.55, fontSize: 9 }}>F8 alterna · aura.debug.fps</div>
    </div>
  );
}
