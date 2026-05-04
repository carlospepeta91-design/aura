'use client';

import { useEffect, useState } from 'react';
import {
  type AudioLevel,
  type AudioPrefs,
  type HapticsPrefs,
  loadAudioPrefs,
  saveAudioPrefs,
  subscribeAudioPrefs,
  loadHapticsPrefs,
  saveHapticsPrefs,
  subscribeHapticsPrefs,
  markUserInteraction,
  play,
} from '@/lib/audioSystem';

const LABEL: Record<AudioLevel, string> = {
  on: 'Ligado',
  low: 'Baixo',
  off: 'Desligado',
};

const ICON: Record<AudioLevel, string> = {
  on: '🔊',
  low: '🔉',
  off: '🔇',
};

const ORDER: AudioLevel[] = ['on', 'low', 'off'];

function hasVibration(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export default function AudioSettingsButton() {
  const [prefs, setPrefs] = useState<AudioPrefs>({ level: 'on', masterVolume: 0.6 });
  const [haptics, setHaptics] = useState<HapticsPrefs>({ enabled: true });
  const [open, setOpen] = useState(false);
  const [vibrationAvailable, setVibrationAvailable] = useState(false);

  useEffect(() => {
    setPrefs(loadAudioPrefs());
    setHaptics(loadHapticsPrefs());
    setVibrationAvailable(hasVibration());
    const u1 = subscribeAudioPrefs(setPrefs);
    const u2 = subscribeHapticsPrefs(setHaptics);
    return () => {
      u1();
      u2();
    };
  }, []);

  const updateLevel = (level: AudioLevel) => {
    markUserInteraction();
    const next = { ...prefs, level };
    saveAudioPrefs(next);
    setPrefs(next);
    // Pequena prévia ao sair do mute
    if (level !== 'off') {
      // Toca um clique leve para confirmar volume.
      setTimeout(() => play('clickKi'), 60);
    }
  };

  const updateVolume = (v: number) => {
    markUserInteraction();
    const next = { ...prefs, masterVolume: v };
    saveAudioPrefs(next);
    setPrefs(next);
  };

  const toggleHaptics = () => {
    const next = { enabled: !haptics.enabled };
    saveHapticsPrefs(next);
    setHaptics(next);
  };

  const cycleLevel = () => {
    const i = ORDER.indexOf(prefs.level);
    updateLevel(ORDER[(i + 1) % ORDER.length]);
  };

  return (
    <div className="fixed bottom-3 right-36 z-50 sm:right-40">
      {open && (
        <div className="mb-2 rounded-xl border border-white/15 bg-black/85 backdrop-blur-md p-3 shadow-2xl text-xs text-white/90 w-56">
          <div className="font-bold uppercase tracking-widest text-[10px] text-white/60 mb-2">
            Som
          </div>
          <div className="flex flex-col gap-1 mb-2">
            {ORDER.map((opt) => (
              <button
                key={opt}
                onClick={() => updateLevel(opt)}
                className={`text-left px-2 py-1.5 rounded-md transition flex items-center gap-2 ${
                  prefs.level === opt
                    ? 'bg-amber-500/25 text-amber-100 border border-amber-300/40'
                    : 'hover:bg-white/10 border border-transparent'
                }`}
              >
                <span>{ICON[opt]}</span>
                <span>{LABEL[opt]}</span>
              </button>
            ))}
          </div>

          <div className="text-[10px] uppercase tracking-widest text-white/55 mb-1">
            Volume {Math.round(prefs.masterVolume * 100)}%
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(prefs.masterVolume * 100)}
            onChange={(e) => updateVolume(Number(e.target.value) / 100)}
            className="w-full accent-amber-300"
            disabled={prefs.level === 'off'}
            aria-label="Volume master"
          />

          {vibrationAvailable && (
            <button
              onClick={toggleHaptics}
              className={`mt-3 w-full text-left px-2 py-1.5 rounded-md transition flex items-center justify-between gap-2 ${
                haptics.enabled
                  ? 'bg-rose-500/15 text-rose-100 border border-rose-300/30'
                  : 'bg-white/5 text-white/65 border border-white/10'
              }`}
            >
              <span>📳 Vibração</span>
              <span className="text-[10px] uppercase tracking-widest">
                {haptics.enabled ? 'On' : 'Off'}
              </span>
            </button>
          )}
        </div>
      )}
      <button
        onClick={() => {
          markUserInteraction();
          setOpen((v) => !v);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          cycleLevel();
        }}
        title="Som (clique direito alterna rápido)"
        className="rounded-full border border-white/20 bg-black/70 backdrop-blur-md px-3 py-2 text-xs text-white/85 hover:bg-black/90 hover:border-white/40 transition shadow-xl"
      >
        {ICON[prefs.level]} {LABEL[prefs.level]}
      </button>
    </div>
  );
}
