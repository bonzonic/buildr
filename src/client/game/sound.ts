/**
 * Synthesised sound effects (Web Audio) — no audio files to download, so the
 * bundle stays small. Audio only starts after the first user tap.
 */
import type { Material } from '../../shared/game/content';

const MUTE_KEY = 'buildr:muted';

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted = readMuted();

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setMuted(m: boolean) {
    this.muted = m;
    try {
      localStorage.setItem(MUTE_KEY, m ? '1' : '0');
    } catch {
      /* storage may be unavailable */
    }
    if (m && this.ctx) void this.ctx.suspend();
    if (!m) this.ensure();
  }

  /** Pause audio while the post is scrolled away / tab hidden. */
  setHidden(hidden: boolean) {
    if (!this.ctx) return;
    if (hidden) void this.ctx.suspend();
    else if (!this.muted) void this.ctx.resume();
  }

  private tone(
    freq: number,
    dur: number,
    opts: {
      type?: OscillatorType;
      gain?: number;
      at?: number;
      to?: number;
    } = {}
  ) {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime + (opts.at ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const peak = opts.gain ?? 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(
    dur: number,
    opts: {
      freq?: number;
      q?: number;
      gain?: number;
      at?: number;
      type?: BiquadFilterType;
      sweepTo?: number;
    } = {}
  ) {
    const ctx = this.ensure();
    if (!ctx || !this.master || !this.noiseBuf) return;
    const t = ctx.currentTime + (opts.at ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? 'lowpass';
    f.frequency.setValueAtTime(opts.freq ?? 800, t);
    if (opts.sweepTo)
      f.frequency.exponentialRampToValueAtTime(opts.sweepTo, t + dur);
    f.Q.value = opts.q ?? 1;
    const g = ctx.createGain();
    const peak = opts.gain ?? 0.4;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  /** A block lands on the plot. Each material sounds a little different. */
  place(m: Material) {
    switch (m) {
      case 'brick':
        this.noise(0.12, { freq: 900, gain: 0.5 });
        this.tone(140, 0.12, { type: 'triangle', gain: 0.35, to: 90 });
        break;
      case 'stone':
        this.noise(0.1, { freq: 1600, gain: 0.45, type: 'bandpass', q: 2 });
        this.tone(110, 0.14, { type: 'sine', gain: 0.4, to: 70 });
        break;
      case 'timber':
        this.tone(320, 0.12, { type: 'triangle', gain: 0.3, to: 200 });
        this.noise(0.06, { freq: 2200, gain: 0.2, type: 'bandpass', q: 4 });
        break;
      case 'glass':
        this.tone(1760, 0.25, { type: 'sine', gain: 0.18 });
        this.tone(2640, 0.2, { type: 'sine', gain: 0.1, at: 0.01 });
        this.noise(0.05, { freq: 5000, gain: 0.12, type: 'highpass' });
        break;
      case 'straw':
        this.noise(0.18, {
          freq: 3000,
          gain: 0.3,
          type: 'bandpass',
          q: 0.7,
          sweepTo: 1200,
        });
        break;
    }
  }

  /** New recipe(s) light up. */
  chime() {
    this.tone(880, 0.25, { gain: 0.14 });
    this.tone(1318.5, 0.35, { gain: 0.12, at: 0.08 });
  }

  select() {
    this.tone(660, 0.08, { type: 'triangle', gain: 0.18 });
  }

  combine() {
    this.noise(0.35, {
      freq: 400,
      gain: 0.25,
      type: 'bandpass',
      q: 1.5,
      sweepTo: 3000,
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
      this.tone(f, 0.22, { gain: 0.16, at: 0.05 + i * 0.06 })
    );
  }

  build() {
    this.tone(90, 0.25, { type: 'sine', gain: 0.55, to: 50 });
    this.noise(0.25, { freq: 500, gain: 0.35 });
    this.tone(1568, 0.3, { gain: 0.08, at: 0.12 });
  }

  /** Neighbouring buildings combo: bright sparkle. */
  combo() {
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) =>
      this.tone(f, 0.25, { type: 'sine', gain: 0.12, at: i * 0.07 })
    );
    this.tone(523.25, 0.5, { type: 'triangle', gain: 0.1 });
  }

  swap() {
    this.noise(0.12, { freq: 1800, gain: 0.2, type: 'bandpass', q: 2 });
    this.tone(440, 0.1, { type: 'triangle', gain: 0.15, to: 660 });
    this.tone(660, 0.1, { type: 'triangle', gain: 0.15, to: 440, at: 0.1 });
  }

  toss() {
    this.noise(0.3, {
      freq: 3000,
      gain: 0.25,
      type: 'bandpass',
      q: 1,
      sweepTo: 300,
    });
    this.tone(300, 0.25, { type: 'sine', gain: 0.15, to: 120 });
  }

  stash() {
    this.tone(392, 0.12, { type: 'triangle', gain: 0.16 });
    this.tone(587.33, 0.16, { type: 'triangle', gain: 0.14, at: 0.08 });
    this.noise(0.08, { freq: 900, gain: 0.15 });
  }

  undo() {
    this.noise(0.25, {
      freq: 2500,
      gain: 0.2,
      type: 'bandpass',
      q: 1.2,
      sweepTo: 500,
    });
    this.tone(784, 0.15, { type: 'triangle', gain: 0.14, to: 523 });
  }

  invalid() {
    this.tone(180, 0.12, { type: 'square', gain: 0.08, to: 140 });
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) =>
      this.tone(f, 0.4, { type: 'triangle', gain: 0.18, at: i * 0.11 })
    );
  }

  over() {
    [659.25, 587.33, 523.25].forEach((f, i) =>
      this.tone(f, 0.35, { type: 'triangle', gain: 0.15, at: i * 0.14 })
    );
  }
}

export const sfx = new Sfx();
