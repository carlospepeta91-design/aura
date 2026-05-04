// ============================================================
// audioSystem — Web Audio API procedural para AURA BREAK.
//
// Princípios:
//   - AudioContext é criado SOB DEMANDA, somente após primeira
//     interação do usuário (autoplay policy compliant).
//   - Sons são procedurais (osciladores + envelopes), sem assets.
//   - Throttle e voice limit para evitar poluição/sobrecarga.
//   - Preferências em localStorage (aura.audio.v1), separadas
//     do save v4 do jogo.
//   - Não toca som se desabilitado/mudo.
// ============================================================

export type AudioLevel = 'on' | 'low' | 'off';

export interface AudioPrefs {
  level: AudioLevel;
  /** 0..1, master volume base; level 'low' multiplica por 0.45. */
  masterVolume: number;
}

export interface HapticsPrefs {
  enabled: boolean;
}

export type GameSoundEvent =
  | 'clickKi'
  | 'criticalHit'
  | 'enemyDefeated'
  | 'miniBossDefeated'
  | 'ascensionBossDefeated'
  | 'transformation'
  | 'technique:ki_burst'
  | 'technique:aura_explosion'
  | 'technique:meditation'
  | 'technique:limit_break'
  | 'prestigeCharge'
  | 'prestigeFlash'
  | 'prestigeRewind'
  | 'prestigeReturn';

const AUDIO_KEY = 'aura.audio.v1';
const HAPTICS_KEY = 'aura.haptics.v1';
const AUDIO_EVENT = 'aura:audioPrefsChanged';
const HAPTICS_EVENT = 'aura:hapticsPrefsChanged';

// --- Internal state ------------------------------------------------
let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let userInteracted = false;

let prefs: AudioPrefs = { level: 'on', masterVolume: 0.6 };
let haptics: HapticsPrefs = { enabled: true };

// Voice limiter — número máximo de sons simultâneos.
const MAX_VOICES = 12;
let activeVoices = 0;

// Throttle de cliques (anti-spam): no máx ~10/s.
const CLICK_MIN_GAP_MS = 80;
let lastClickAt = 0;
let clickPitchIndex = 0;

// ---- Prefs persistence -------------------------------------------
function isAudioLevel(v: unknown): v is AudioLevel {
  return v === 'on' || v === 'low' || v === 'off';
}

export function loadAudioPrefs(): AudioPrefs {
  if (typeof window === 'undefined') return prefs;
  try {
    const raw = window.localStorage.getItem(AUDIO_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
      const level = isAudioLevel(parsed.level) ? parsed.level : 'on';
      const mv =
        typeof parsed.masterVolume === 'number' &&
        parsed.masterVolume >= 0 &&
        parsed.masterVolume <= 1
          ? parsed.masterVolume
          : 0.6;
      prefs = { level, masterVolume: mv };
    }
  } catch {
    /* ignore */
  }
  return prefs;
}

export function saveAudioPrefs(next: AudioPrefs): void {
  prefs = next;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUDIO_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent<AudioPrefs>(AUDIO_EVENT, { detail: next }));
  } catch {
    /* ignore */
  }
  applyVolume();
}

export function getAudioPrefs(): AudioPrefs {
  return prefs;
}

export function subscribeAudioPrefs(cb: (p: AudioPrefs) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<AudioPrefs>).detail);
  window.addEventListener(AUDIO_EVENT, handler);
  return () => window.removeEventListener(AUDIO_EVENT, handler);
}

export function loadHapticsPrefs(): HapticsPrefs {
  if (typeof window === 'undefined') return haptics;
  try {
    const raw = window.localStorage.getItem(HAPTICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<HapticsPrefs>;
      haptics = { enabled: parsed.enabled !== false };
    }
  } catch {
    /* ignore */
  }
  return haptics;
}

export function saveHapticsPrefs(next: HapticsPrefs): void {
  haptics = next;
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(HAPTICS_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent<HapticsPrefs>(HAPTICS_EVENT, { detail: next }));
  } catch {
    /* ignore */
  }
}

export function getHapticsPrefs(): HapticsPrefs {
  return haptics;
}

export function subscribeHapticsPrefs(cb: (p: HapticsPrefs) => void): () => void {
  const handler = (e: Event) => cb((e as CustomEvent<HapticsPrefs>).detail);
  window.addEventListener(HAPTICS_EVENT, handler);
  return () => window.removeEventListener(HAPTICS_EVENT, handler);
}

// ---- Engine ------------------------------------------------------
function levelMultiplier(): number {
  if (prefs.level === 'off') return 0;
  if (prefs.level === 'low') return 0.45;
  return 1;
}

function applyVolume() {
  if (!ctx || !masterGain) return;
  const v = prefs.masterVolume * levelMultiplier();
  masterGain.gain.setTargetAtTime(v, ctx.currentTime, 0.02);
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!userInteracted) return null;
  if (ctx) return ctx;
  try {
    type AudioContextCtor = typeof AudioContext;
    const W = window as unknown as {
      AudioContext?: AudioContextCtor;
      webkitAudioContext?: AudioContextCtor;
    };
    const Ctor = W.AudioContext ?? W.webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    masterGain = ctx.createGain();
    masterGain.gain.value = prefs.masterVolume * levelMultiplier();
    masterGain.connect(ctx.destination);
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Marca interação do usuário; cria o contexto. Idempotente. */
export function markUserInteraction(): void {
  if (userInteracted) return;
  userInteracted = true;
  // Carrega prefs ainda não foram, e cria contexto.
  loadAudioPrefs();
  loadHapticsPrefs();
  ensureContext();
  // iOS pode iniciar suspended; resume ao primeiro toque.
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function canPlay(): boolean {
  if (!userInteracted) return false;
  if (prefs.level === 'off') return false;
  if (activeVoices >= MAX_VOICES) return false;
  return ensureContext() != null;
}

// Voice helper: cria envelope simples em torno de um nó "source".
function envelopeStop(
  audio: AudioContext,
  gain: GainNode,
  attack: number,
  release: number,
  peak: number,
): { startAt: number; stopAt: number } {
  const t0 = audio.currentTime;
  gain.gain.cancelScheduledValues(t0);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + release);
  return { startAt: t0, stopAt: t0 + attack + release + 0.05 };
}

function trackVoice(stopMs: number) {
  activeVoices++;
  setTimeout(() => {
    activeVoices = Math.max(0, activeVoices - 1);
  }, stopMs);
}

// ---- Procedural sounds -------------------------------------------
function playClickKi(): void {
  const now = performance.now();
  if (now - lastClickAt < CLICK_MIN_GAP_MS) return;
  lastClickAt = now;
  if (!canPlay()) return;
  const audio = ctx!;
  const gain = audio.createGain();
  gain.connect(masterGain!);
  // Pequena variação de pitch
  const pitches = [880, 932, 988, 1047, 1109];
  const freq = pitches[clickPitchIndex % pitches.length];
  clickPitchIndex++;

  const osc = audio.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.6, audio.currentTime + 0.1);

  const env = envelopeStop(audio, gain, 0.005, 0.08, 0.12);
  osc.connect(gain);
  osc.start(env.startAt);
  osc.stop(env.stopAt);
  trackVoice(140);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

function playCriticalHit(): void {
  if (!canPlay()) return;
  const audio = ctx!;
  const gain = audio.createGain();
  gain.connect(masterGain!);

  // Um osc de "estalo" + um sweep brilhante.
  const o1 = audio.createOscillator();
  o1.type = 'square';
  o1.frequency.setValueAtTime(1200, audio.currentTime);
  o1.frequency.exponentialRampToValueAtTime(450, audio.currentTime + 0.18);

  const o2 = audio.createOscillator();
  o2.type = 'sawtooth';
  o2.frequency.setValueAtTime(1800, audio.currentTime);
  o2.frequency.exponentialRampToValueAtTime(700, audio.currentTime + 0.22);

  const filter = audio.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 400;

  const env = envelopeStop(audio, gain, 0.005, 0.22, 0.28);
  o1.connect(filter);
  o2.connect(filter);
  filter.connect(gain);
  o1.start(env.startAt);
  o2.start(env.startAt);
  o1.stop(env.stopAt);
  o2.stop(env.stopAt);
  trackVoice(280);
  o1.onended = () => {
    o1.disconnect();
    o2.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}

function playEnemyDefeated(): void {
  if (!canPlay()) return;
  const audio = ctx!;
  const gain = audio.createGain();
  gain.connect(masterGain!);

  const osc = audio.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(520, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(180, audio.currentTime + 0.22);

  const env = envelopeStop(audio, gain, 0.01, 0.22, 0.25);
  osc.connect(gain);
  osc.start(env.startAt);
  osc.stop(env.stopAt);
  trackVoice(260);
  osc.onended = () => {
    osc.disconnect();
    gain.disconnect();
  };
}

function playBoom(opts: {
  baseFreq: number;
  shineFreq: number;
  duration: number;
  shinyType?: OscillatorType;
  filterType?: BiquadFilterType;
  peak?: number;
}): void {
  if (!canPlay()) return;
  const audio = ctx!;
  const gain = audio.createGain();
  gain.connect(masterGain!);

  // "Boom" grave: oscilador sub + ruído filtrado
  const sub = audio.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(opts.baseFreq, audio.currentTime);
  sub.frequency.exponentialRampToValueAtTime(opts.baseFreq * 0.45, audio.currentTime + opts.duration * 0.7);

  // Brilho/energia
  const shine = audio.createOscillator();
  shine.type = opts.shinyType ?? 'sawtooth';
  shine.frequency.setValueAtTime(opts.shineFreq, audio.currentTime);
  shine.frequency.exponentialRampToValueAtTime(opts.shineFreq * 0.5, audio.currentTime + opts.duration * 0.6);

  // Ruído curto via buffer
  const noiseDur = Math.min(0.25, opts.duration * 0.6);
  const noiseBuf = audio.createBuffer(1, Math.floor(audio.sampleRate * noiseDur), audio.sampleRate);
  const data = noiseBuf.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  }
  const noise = audio.createBufferSource();
  noise.buffer = noiseBuf;

  const filter = audio.createBiquadFilter();
  filter.type = opts.filterType ?? 'lowpass';
  filter.frequency.value = 1800;

  sub.connect(gain);
  shine.connect(filter);
  filter.connect(gain);
  noise.connect(filter);

  const env = envelopeStop(audio, gain, 0.01, opts.duration, opts.peak ?? 0.3);
  sub.start(env.startAt);
  shine.start(env.startAt);
  noise.start(env.startAt);
  sub.stop(env.stopAt);
  shine.stop(env.stopAt);
  trackVoice((opts.duration + 0.1) * 1000);
  sub.onended = () => {
    sub.disconnect();
    shine.disconnect();
    noise.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}

function playSweep(opts: {
  type: OscillatorType;
  startFreq: number;
  endFreq: number;
  duration: number;
  attack?: number;
  peak?: number;
  filter?: { type: BiquadFilterType; freq: number };
}): void {
  if (!canPlay()) return;
  const audio = ctx!;
  const gain = audio.createGain();
  gain.connect(masterGain!);

  const osc = audio.createOscillator();
  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.startFreq, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(
    Math.max(20, opts.endFreq),
    audio.currentTime + opts.duration,
  );

  let last: AudioNode = osc;
  if (opts.filter) {
    const f = audio.createBiquadFilter();
    f.type = opts.filter.type;
    f.frequency.value = opts.filter.freq;
    osc.connect(f);
    last = f;
  }
  last.connect(gain);

  const env = envelopeStop(audio, gain, opts.attack ?? 0.01, opts.duration, opts.peak ?? 0.22);
  osc.start(env.startAt);
  osc.stop(env.stopAt);
  trackVoice((opts.duration + 0.1) * 1000);
  osc.onended = () => {
    osc.disconnect();
    if (opts.filter) (last as BiquadFilterNode).disconnect();
    gain.disconnect();
  };
}

// ---- Public play ----------------------------------------------------
export function play(event: GameSoundEvent): void {
  switch (event) {
    case 'clickKi':
      playClickKi();
      return;
    case 'criticalHit':
      playCriticalHit();
      return;
    case 'enemyDefeated':
      playEnemyDefeated();
      return;
    case 'miniBossDefeated':
      playBoom({
        baseFreq: 110,
        shineFreq: 880,
        duration: 0.55,
        shinyType: 'sawtooth',
        peak: 0.34,
      });
      return;
    case 'ascensionBossDefeated':
      // Mais grave + brilho ciano "ascendente": dois sweeps.
      playBoom({
        baseFreq: 80,
        shineFreq: 1200,
        duration: 0.85,
        shinyType: 'sawtooth',
        peak: 0.42,
      });
      playSweep({
        type: 'triangle',
        startFreq: 600,
        endFreq: 1900,
        duration: 0.7,
        peak: 0.18,
        filter: { type: 'bandpass', freq: 1200 },
      });
      return;
    case 'transformation':
      playSweep({
        type: 'sawtooth',
        startFreq: 220,
        endFreq: 1100,
        duration: 0.55,
        peak: 0.26,
        filter: { type: 'lowpass', freq: 2200 },
      });
      playSweep({
        type: 'triangle',
        startFreq: 660,
        endFreq: 1760,
        duration: 0.45,
        peak: 0.16,
      });
      return;

    case 'technique:ki_burst':
      // Disparo curto e brilhante.
      playSweep({
        type: 'square',
        startFreq: 1300,
        endFreq: 380,
        duration: 0.18,
        peak: 0.22,
        filter: { type: 'highpass', freq: 350 },
      });
      return;
    case 'technique:aura_explosion':
      playBoom({
        baseFreq: 95,
        shineFreq: 1000,
        duration: 0.7,
        peak: 0.36,
      });
      return;
    case 'technique:meditation':
      playSweep({
        type: 'sine',
        startFreq: 330,
        endFreq: 880,
        duration: 0.9,
        attack: 0.05,
        peak: 0.18,
        filter: { type: 'lowpass', freq: 1400 },
      });
      return;
    case 'technique:limit_break':
      playBoom({
        baseFreq: 70,
        shineFreq: 1500,
        duration: 1.0,
        shinyType: 'sawtooth',
        peak: 0.45,
      });
      playSweep({
        type: 'triangle',
        startFreq: 700,
        endFreq: 2200,
        duration: 0.8,
        peak: 0.18,
      });
      return;

    case 'prestigeCharge':
      playSweep({
        type: 'sine',
        startFreq: 180,
        endFreq: 760,
        duration: 1.4,
        attack: 0.15,
        peak: 0.28,
        filter: { type: 'lowpass', freq: 1800 },
      });
      return;
    case 'prestigeFlash':
      playBoom({
        baseFreq: 60,
        shineFreq: 2000,
        duration: 0.9,
        shinyType: 'sawtooth',
        peak: 0.5,
      });
      return;
    case 'prestigeRewind':
      playSweep({
        type: 'triangle',
        startFreq: 1400,
        endFreq: 280,
        duration: 1.0,
        peak: 0.2,
        filter: { type: 'bandpass', freq: 800 },
      });
      return;
    case 'prestigeReturn':
      playSweep({
        type: 'sine',
        startFreq: 440,
        endFreq: 880,
        duration: 0.9,
        attack: 0.08,
        peak: 0.22,
      });
      return;
    default: {
      const exhaustive: never = event;
      void exhaustive;
    }
  }
}

// ---- Haptics --------------------------------------------------------
export type HapticEvent = 'critical' | 'miniBoss' | 'ascension' | 'transform' | 'prestige';

export function vibrate(event: HapticEvent): void {
  if (typeof navigator === 'undefined') return;
  if (!haptics.enabled) return;
  if (typeof navigator.vibrate !== 'function') return;
  let pattern: number | number[] = 0;
  switch (event) {
    case 'critical':
      pattern = 18;
      break;
    case 'miniBoss':
      pattern = [30, 40, 30];
      break;
    case 'ascension':
      pattern = [50, 30, 80];
      break;
    case 'transform':
      pattern = [25, 20, 40];
      break;
    case 'prestige':
      pattern = [60, 40, 60, 40, 100];
      break;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    /* ignore */
  }
}
