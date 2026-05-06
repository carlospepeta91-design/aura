'use client';

import { useEffect, useState } from 'react';
import {
  getPerfFlags,
  subscribePerfFlags,
  type PerfFlags,
} from '@/lib/perfRuntime';

/**
 * Subscreve mudanças nas flags de perf.
 * Causa rerender APENAS quando o usuário alterna uma flag (raro),
 * não a cada frame.
 */
export function usePerfFlags(): PerfFlags {
  const [flags, setFlags] = useState<PerfFlags>(() => getPerfFlags());
  useEffect(() => {
    setFlags(getPerfFlags());
    return subscribePerfFlags((next) => setFlags(next));
  }, []);
  return flags;
}
