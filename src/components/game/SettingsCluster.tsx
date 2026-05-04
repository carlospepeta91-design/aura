'use client';

// ============================================================
// SettingsCluster — agrupa controles de FX, Som e Reset num
// canto fixo. Os botões de FX e Som já se posicionam sozinhos
// (fixed bottom-3 right-X) — aqui só centralizamos o "Resetar
// save" num expansor discreto, próximo deles, pra não poluir o
// rodapé do conteúdo central.
// ============================================================

import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import FxSettingsButton from '@/components/pixi/FxSettingsButton';
import AudioSettingsButton from '../game/AudioSettingsButton';

export default function SettingsCluster() {
  const resetGame = useGameStore((s) => s.resetGame);
  const [open, setOpen] = useState(false);

  const handleReset = () => {
    if (confirm('Tem certeza? Isso vai apagar TODO o seu progresso.')) {
      resetGame();
      setOpen(false);
    }
  };

  return (
    <>
      <FxSettingsButton />
      <AudioSettingsButton />
      <div className="fixed bottom-3 left-3 z-50">
        {open && (
          <div className="mb-2 rounded-xl border border-white/15 bg-black/85 backdrop-blur-md p-3 shadow-2xl text-xs text-white/85 w-52">
            <div className="font-bold uppercase tracking-widest text-[10px] text-white/55 mb-2">
              Avançado
            </div>
            <button
              onClick={handleReset}
              className="w-full text-left px-2 py-1.5 rounded-md transition border border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20"
            >
              Resetar Save
            </button>
            <div className="mt-2 text-[10px] text-white/40 leading-snug">
              Apaga progresso permanentemente. Use F8 para o medidor de FPS.
            </div>
          </div>
        )}
        <button
          onClick={() => setOpen((v) => !v)}
          title="Configurações avançadas"
          className="rounded-full border border-white/15 bg-black/65 backdrop-blur-md px-3 py-2 text-xs text-white/70 hover:bg-black/85 hover:text-white/95 hover:border-white/30 transition shadow-xl"
        >
          ⚙ {open ? 'Fechar' : 'Config'}
        </button>
      </div>
    </>
  );
}
