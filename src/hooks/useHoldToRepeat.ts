'use client';

// ============================================================
// AURA BREAK — Phase 2.3.4
// useHoldToRepeat
// Hook utilitário: clique normal dispara `onTrigger` 1x.
// Segurar pressionado por `holdDelayMs` inicia auto-repeat
// chamando `onTrigger` a cada `repeatIntervalMs` até soltar,
// sair do alvo, perder foco da janela ou `canRepeat` virar false.
//
// Ideal para botões "comprar máximo segurando".
// Funciona com mouse, touch e teclado (Enter/Espaço = 1x;
// Shift+Enter = burst máximo via callback opcional onMax).
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';

export interface UseHoldToRepeatOptions {
  /** Função executada por cada compra/aplicação. */
  onTrigger: () => void;
  /** Função opcional disparada com Shift+Enter (compra máximo). */
  onMax?: () => void;
  /** Retorna se ainda é possível repetir (ex.: tem Ki, não está max). */
  canRepeat: () => boolean;
  /** Tempo segurando antes de iniciar auto-repeat (ms). Default 350. */
  holdDelayMs?: number;
  /** Intervalo entre execuções automáticas (ms). Default 100. */
  repeatIntervalMs?: number;
  /** Se false, todo o hook fica inerte. */
  enabled?: boolean;
}

export interface UseHoldToRepeatBindings {
  /** True enquanto o auto-repeat está em loop. */
  isRepeating: boolean;
  /** True enquanto o pointer está pressionado. */
  isPressed: boolean;
  /** Spread em <button>. */
  bindings: {
    onPointerDown: (e: React.PointerEvent) => void;
    onPointerUp: (e: React.PointerEvent) => void;
    onPointerLeave: (e: React.PointerEvent) => void;
    onPointerCancel: (e: React.PointerEvent) => void;
    onKeyDown: (e: React.KeyboardEvent) => void;
    onBlur: (e: React.FocusEvent) => void;
  };
}

export function useHoldToRepeat(
  options: UseHoldToRepeatOptions,
): UseHoldToRepeatBindings {
  const {
    onTrigger,
    onMax,
    canRepeat,
    holdDelayMs = 350,
    repeatIntervalMs = 100,
    enabled = true,
  } = options;

  const [isPressed, setPressed] = useState(false);
  const [isRepeating, setRepeating] = useState(false);

  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const repeatInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const triggeredOnceRef = useRef(false);

  // Snapshot mutável das callbacks para evitar reanexar listeners.
  const onTriggerRef = useRef(onTrigger);
  const canRepeatRef = useRef(canRepeat);
  useEffect(() => {
    onTriggerRef.current = onTrigger;
  }, [onTrigger]);
  useEffect(() => {
    canRepeatRef.current = canRepeat;
  }, [canRepeat]);

  const stop = useCallback(() => {
    if (holdTimer.current) {
      clearTimeout(holdTimer.current);
      holdTimer.current = null;
    }
    if (repeatInterval.current) {
      clearInterval(repeatInterval.current);
      repeatInterval.current = null;
    }
    setPressed(false);
    setRepeating(false);
    triggeredOnceRef.current = false;
  }, []);

  // Limpeza definitiva no unmount.
  useEffect(() => {
    return () => {
      if (holdTimer.current) clearTimeout(holdTimer.current);
      if (repeatInterval.current) clearInterval(repeatInterval.current);
    };
  }, []);

  // Pausa quando perde foco da janela.
  useEffect(() => {
    const onWindowBlur = () => stop();
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.hidden) stop();
    };
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [stop]);

  const startHold = useCallback(() => {
    if (!enabled) return;
    setPressed(true);
    triggeredOnceRef.current = false;

    // Compra imediata no primeiro press (clique).
    if (canRepeatRef.current()) {
      onTriggerRef.current();
      triggeredOnceRef.current = true;
    }

    // Após holdDelayMs, inicia o loop de repetição.
    holdTimer.current = setTimeout(() => {
      setRepeating(true);
      repeatInterval.current = setInterval(() => {
        if (!canRepeatRef.current()) {
          stop();
          return;
        }
        onTriggerRef.current();
      }, repeatIntervalMs);
    }, holdDelayMs);
  }, [enabled, holdDelayMs, repeatIntervalMs, stop]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent) => {
      // Apenas botão primário.
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      // Captura para garantir pointerup mesmo se sair do elemento.
      try {
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
      } catch {
        // ignore
      }
      startHold();
    },
    [startHold],
  );

  const onPointerUp = useCallback(() => stop(), [stop]);
  const onPointerLeave = useCallback(() => stop(), [stop]);
  const onPointerCancel = useCallback(() => stop(), [stop]);
  const onBlur = useCallback(() => stop(), [stop]);

  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!enabled) return;
      if (e.key === 'Enter' || e.key === ' ') {
        if (e.repeat) {
          // Auto-repeat do teclado: 1 compra por evento.
          if (canRepeatRef.current()) onTriggerRef.current();
          e.preventDefault();
          return;
        }
        if (e.shiftKey && onMax) {
          onMax();
          e.preventDefault();
          return;
        }
        if (canRepeatRef.current()) onTriggerRef.current();
        e.preventDefault();
      }
    },
    [enabled, onMax],
  );

  return {
    isRepeating,
    isPressed,
    bindings: {
      onPointerDown,
      onPointerUp,
      onPointerLeave,
      onPointerCancel,
      onKeyDown,
      onBlur,
    },
  };
}
