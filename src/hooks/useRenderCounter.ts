'use client';

import { bumpRenderCount } from '@/lib/perfRuntime';

const __DEV__ = process.env.NODE_ENV !== 'production';

/**
 * Conta renders do componente — APENAS em desenvolvimento.
 * Em produção, o corpo é uma no-op (a constante __DEV__ vira `false`
 * em build de prod e o minifier elimina o branch + a chamada).
 *
 * Não causa rerender. Tree-shake amigável.
 */
export function useRenderCounter(name: string) {
  if (__DEV__) {
    bumpRenderCount(name);
  }
}
