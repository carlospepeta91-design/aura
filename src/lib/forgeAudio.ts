// ============================================================
// forgeAudio — sons procedurais via Web Audio API.
// Lazy: só cria AudioContext após a primeira chamada (interação).
// Falha silenciosamente se WebAudio não estiver disponível.
// ============================================================

type Ctx = AudioContext;

let _ctx: Ctx | null = null;
let _disabled = false;
let _master: GainNode | null = null;

function getCtx(): Ctx | null {
  if (_disabled) return null;
  if (typeof window === 'undefined') return null;
  if (_ctx) return _ctx;
  try {
    const W = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = W.AudioContext ?? W.webkitAudioContext;
    if (!Ctor) {
      _disabled = true;
      return null;
    }
    _ctx = new Ctor();
    _master = _ctx.createGain();
    _master.gain.value = 0.55;
    _master.connect(_ctx.destination);
    return _ctx;
  } catch {
    _disabled = true;
    return null;
  }
}

function resume(ctx: Ctx) {
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function masterOut(): AudioNode | null {
  const ctx = getCtx();
  if (!ctx || !_master) return null;
  resume(ctx);
  return _master;
}

function envelope(
  ctx: Ctx,
  out: AudioNode,
  attack: number,
  decay: number,
  peak: number,
): { gain: GainNode; stopAt: number } {
  const now = ctx.currentTime;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, now);
  g.gain.linearRampToValueAtTime(peak, now + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
  g.connect(out);
  return { gain: g, stopAt: now + attack + decay + 0.05 };
}

/** Som metálico curto — cabeça de martelo na bigorna. */
export function hammerStrike(intensity = 1): void {
  const ctx = getCtx();
  const out = masterOut();
  if (!ctx || !out) return;

  try {
    const peak = Math.min(0.9, 0.55 * intensity);
    const env = envelope(ctx, out, 0.002, 0.18 + 0.08 * intensity, peak);

    // Tom metálico: 2 osciladores desafinados + ruído curto.
    const o1 = ctx.createOscillator();
    o1.type = 'square';
    o1.frequency.setValueAtTime(420 + Math.random() * 60, ctx.currentTime);
    o1.frequency.exponentialRampToValueAtTime(
      120,
      ctx.currentTime + 0.12,
    );
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.setValueAtTime(820 + Math.random() * 40, ctx.currentTime);
    o2.frequency.exponentialRampToValueAtTime(
      260,
      ctx.currentTime + 0.18,
    );
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.value = 220;

    o1.connect(filt);
    o2.connect(filt);
    filt.connect(env.gain);

    o1.start();
    o2.start();
    o1.stop(env.stopAt);
    o2.stop(env.stopAt);

    // Camada de ruído (impacto).
    const noiseLen = 0.08;
    const buffer = ctx.createBuffer(
      1,
      Math.max(1, Math.floor(ctx.sampleRate * noiseLen)),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.35 * intensity;
    const noiseFilt = ctx.createBiquadFilter();
    noiseFilt.type = 'bandpass';
    noiseFilt.frequency.value = 1800;
    noiseFilt.Q.value = 0.7;
    noise.connect(noiseFilt);
    noiseFilt.connect(noiseGain);
    noiseGain.connect(out);
    noise.start();
    noise.stop(ctx.currentTime + noiseLen);
  } catch {
    // silencioso
  }
}

/** Whoosh baixo de brasa/fornalha. */
export function forgeFire(): void {
  const ctx = getCtx();
  const out = masterOut();
  if (!ctx || !out) return;
  try {
    const noiseLen = 0.45;
    const buffer = ctx.createBuffer(
      1,
      Math.max(1, Math.floor(ctx.sampleRate * noiseLen)),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) * 0.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(900, ctx.currentTime);
    filt.frequency.exponentialRampToValueAtTime(
      180,
      ctx.currentTime + noiseLen,
    );
    const env = envelope(ctx, out, 0.04, noiseLen, 0.4);
    src.connect(filt);
    filt.connect(env.gain);
    src.start();
    src.stop(ctx.currentTime + noiseLen + 0.05);
  } catch {
    // silencioso
  }
}

/** Som brilhante de conclusão da forja. */
export function forgeComplete(strong = false): void {
  const ctx = getCtx();
  const out = masterOut();
  if (!ctx || !out) return;
  try {
    const peak = strong ? 0.7 : 0.5;
    const dur = strong ? 0.9 : 0.55;
    const env = envelope(ctx, out, 0.01, dur, peak);

    // Acorde brilhante: arpejo curto sobe.
    const freqs = strong ? [523, 784, 1046, 1318] : [523, 784, 1046];
    freqs.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      const start = ctx.currentTime + i * 0.06;
      o.frequency.setValueAtTime(f, start);
      o.frequency.exponentialRampToValueAtTime(f * 1.01, start + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.32, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      o.connect(g);
      g.connect(env.gain);
      o.start(start);
      o.stop(start + dur + 0.05);
    });

    // Sinete agudo no impacto inicial.
    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(1760, ctx.currentTime);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0, ctx.currentTime);
    bg.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.005);
    bg.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    bell.connect(bg);
    bg.connect(env.gain);
    bell.start();
    bell.stop(ctx.currentTime + 0.45);
  } catch {
    // silencioso
  }
}

/** Som seco/baixo para erro de compra. */
export function forgeError(): void {
  const ctx = getCtx();
  const out = masterOut();
  if (!ctx || !out) return;
  try {
    const env = envelope(ctx, out, 0.005, 0.22, 0.4);
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(180, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(70, ctx.currentTime + 0.18);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 600;
    o.connect(filt);
    filt.connect(env.gain);
    o.start();
    o.stop(ctx.currentTime + 0.28);
  } catch {
    // silencioso
  }
}
