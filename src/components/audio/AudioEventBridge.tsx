'use client';

// ============================================================
// AudioEventBridge — observa nonces/estados do Zustand e dispara
// sons no audioSystem. Não toca dentro da store (mantém store
// agnóstica de Web Audio API).
//
// Cuidados:
//   - Nada de criar AudioContext aqui.
//   - Refs guardam último nonce visto pra não duplicar som.
//   - Marca interação na primeira ação real (click, técnica, etc).
//   - Estágios de prestígio: detecta transição e chama play.
// ============================================================

import { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useGameStore } from '@/store/gameStore';
import { play, vibrate, markUserInteraction } from '@/lib/audioSystem';
import type { TechniqueVisualKind, PrestigeCutsceneStage } from '@/types/game';

const TECHNIQUE_SOUND: Record<TechniqueVisualKind, Parameters<typeof play>[0]> = {
  ki_burst: 'technique:ki_burst',
  aura_explosion: 'technique:aura_explosion',
  meditation: 'technique:meditation',
  limit_break: 'technique:limit_break',
};

export default function AudioEventBridge() {
  const {
    clickNonce,
    critNonce,
    miniBossDefeatNonce,
    ascensionDefeatNonce,
    formChangeNonce,
    techniqueEventNonce,
    lastTechniqueVisualKind,
    enemiesDefeated,
    prestigeCutsceneStage,
  } = useGameStore(
    useShallow((s) => ({
      clickNonce: s.clickNonce,
      critNonce: s.critNonce,
      miniBossDefeatNonce: s.miniBossDefeatNonce,
      ascensionDefeatNonce: s.ascensionDefeatNonce,
      formChangeNonce: s.formChangeNonce,
      techniqueEventNonce: s.techniqueEventNonce,
      lastTechniqueVisualKind: s.lastTechniqueVisualKind,
      enemiesDefeated: s.enemiesDefeated,
      prestigeCutsceneStage: s.prestigeCutsceneStage,
    })),
  );

  const seen = useRef({
    clickNonce,
    critNonce,
    miniBossDefeatNonce,
    ascensionDefeatNonce,
    formChangeNonce,
    techniqueEventNonce,
    enemiesDefeated,
    prestigeCutsceneStage: prestigeCutsceneStage as PrestigeCutsceneStage | null,
    initialized: false,
  });

  // Marca interação no primeiro click real (não no mount).
  useEffect(() => {
    if (!seen.current.initialized) {
      // Pula a primeira sincronização: não toca som por estados iniciais.
      seen.current = {
        clickNonce,
        critNonce,
        miniBossDefeatNonce,
        ascensionDefeatNonce,
        formChangeNonce,
        techniqueEventNonce,
        enemiesDefeated,
        prestigeCutsceneStage: prestigeCutsceneStage as PrestigeCutsceneStage | null,
        initialized: true,
      };
      return;
    }

    const s = seen.current;

    // ---- Click (com possibilidade de crítico) ----
    if (clickNonce !== s.clickNonce) {
      markUserInteraction();
      const wasCrit = critNonce !== s.critNonce;
      if (wasCrit) {
        play('criticalHit');
        vibrate('critical');
      } else {
        play('clickKi');
      }
      s.clickNonce = clickNonce;
      if (wasCrit) s.critNonce = critNonce;
    } else if (critNonce !== s.critNonce) {
      markUserInteraction();
      play('criticalHit');
      vibrate('critical');
      s.critNonce = critNonce;
    }

    // ---- Mini-boss derrotado ----
    if (miniBossDefeatNonce !== s.miniBossDefeatNonce) {
      play('miniBossDefeated');
      vibrate('miniBoss');
      s.miniBossDefeatNonce = miniBossDefeatNonce;
    }

    // ---- Ascension boss derrotado ----
    if (ascensionDefeatNonce !== s.ascensionDefeatNonce) {
      play('ascensionBossDefeated');
      vibrate('ascension');
      s.ascensionDefeatNonce = ascensionDefeatNonce;
    }

    // ---- Form change / transformação ----
    if (formChangeNonce !== s.formChangeNonce) {
      play('transformation');
      vibrate('transform');
      s.formChangeNonce = formChangeNonce;
    }

    // ---- Técnica ----
    if (techniqueEventNonce !== s.techniqueEventNonce) {
      markUserInteraction();
      if (lastTechniqueVisualKind) {
        play(TECHNIQUE_SOUND[lastTechniqueVisualKind]);
      }
      s.techniqueEventNonce = techniqueEventNonce;
    }

    // ---- Inimigo comum derrotado (sem usar nonce: usa contador) ----
    if (enemiesDefeated !== s.enemiesDefeated) {
      // só toca se foi derrota normal (boss/ascension têm seu próprio som)
      if (
        enemiesDefeated > s.enemiesDefeated &&
        miniBossDefeatNonce === s.miniBossDefeatNonce &&
        ascensionDefeatNonce === s.ascensionDefeatNonce
      ) {
        play('enemyDefeated');
      }
      s.enemiesDefeated = enemiesDefeated;
    }

    // ---- Prestige cutscene (estágios) ----
    if (prestigeCutsceneStage !== s.prestigeCutsceneStage) {
      const next = prestigeCutsceneStage as PrestigeCutsceneStage | null;
      if (next === 'concentrate') {
        play('prestigeCharge');
        vibrate('prestige');
      } else if (next === 'flash') {
        play('prestigeFlash');
      } else if (next === 'rewind') {
        play('prestigeRewind');
      } else if (next === 'banner') {
        play('prestigeReturn');
      }
      s.prestigeCutsceneStage = next;
    }
  }, [
    clickNonce,
    critNonce,
    miniBossDefeatNonce,
    ascensionDefeatNonce,
    formChangeNonce,
    techniqueEventNonce,
    lastTechniqueVisualKind,
    enemiesDefeated,
    prestigeCutsceneStage,
  ]);

  // Garante que qualquer interação global (teclado/click body) "destrava" o áudio.
  useEffect(() => {
    const onAny = () => markUserInteraction();
    window.addEventListener('pointerdown', onAny, { once: true });
    window.addEventListener('keydown', onAny, { once: true });
    return () => {
      window.removeEventListener('pointerdown', onAny);
      window.removeEventListener('keydown', onAny);
    };
  }, []);

  return null;
}
