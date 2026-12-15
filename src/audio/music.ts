/**
 * Procedural score, synthesised live with the Web Audio API (no audio files).
 * Everything is in maqam Hijaz on D (D Eb F# G A Bb C), the sound of the desert.
 *
 *   revel    – act 1: frame drum in maqsum rhythm and a frantic oud
 *   tension  – act 2: drums slow and stop, low strings tremble, then thunder
 *   sinai    – act 3: deep drums and a dark choir; the crash; bells as the letters scatter
 *   silence  – act 4: a quiet lament and a golden chime for Alef
 *   explore / combat / victory – the game itself
 *
 * Browsers allow sound only after a tap or a key press: call unlock() from one.
 */

export type Section = 'off' | 'revel' | 'tension' | 'sinai' | 'silence' | 'explore' | 'combat';

const HIJAZ = [0, 1, 4, 5, 7, 8, 10];
const D2 = 73.42;

/** frequency of a scale degree (may be negative or above 7) */
function hz(degree: number, octave = 1): number {
  const oct = Math.floor(degree / 7);
  const step = ((degree % 7) + 7) % 7;
  return D2 * 2 ** (octave + oct) * 2 ** (HIJAZ[step] / 12);
}

export class Music {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private bus!: GainNode;
  private noise!: AudioBuffer;
  private drone: { gain: GainNode; filter: BiquadFilterNode } | null = null;
  private section: Section = 'off';
  private sectionStart = 0;
  private nextStep = 0;
  private step = 0;
  private melodyDegree = 7;
  muted = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('bnl.muted') === '1';
    } catch {
      /* ignore */
    }
  }

  get started(): boolean {
    return this.ctx !== null;
  }

  /** Create or resume the audio engine. Must run inside a user gesture. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
    } catch {
      return;
    }
    const ctx = this.ctx;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    comp.connect(ctx.destination);
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(comp);
    // a touch of room: a short feedback delay
    this.bus = ctx.createGain();
    const delay = ctx.createDelay();
    delay.delayTime.value = 0.23;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.25;
    this.bus.connect(this.master);
    this.bus.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(wet);
    wet.connect(this.master);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.startDrone();
    window.setInterval(() => this.schedule(), 40);
    // Fall silent while the tab is in the background.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    });
    void ctx.resume();
  }

  toggleMute(): void {
    this.muted = !this.muted;
    try {
      localStorage.setItem('bnl.muted', this.muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  setSection(s: Section): void {
    if (s === this.section || !this.ctx) {
      this.section = s;
      return;
    }
    this.section = s;
    this.sectionStart = this.ctx.currentTime;
    this.nextStep = this.ctx.currentTime + 0.05;
    this.step = 0;
    const now = this.ctx.currentTime;
    const droneLevel: Record<Section, [number, number]> = {
      off: [0, 300],
      revel: [0.05, 900],
      tension: [0.11, 500],
      sinai: [0.13, 700],
      silence: [0.06, 380],
      explore: [0.045, 420],
      combat: [0.07, 650],
    };
    const [g, f] = droneLevel[s];
    this.drone?.gain.gain.setTargetAtTime(g, now, 0.6);
    this.drone?.filter.frequency.setTargetAtTime(f, now, 0.6);
  }

  // ---------------------------------------------------------------------------
  // Instruments
  // ---------------------------------------------------------------------------

  private out(): AudioNode {
    return this.bus;
  }

  private startDrone(): void {
    const ctx = this.ctx!;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 400;
    filter.connect(gain);
    gain.connect(this.out());
    for (const [f, type, detune] of [
      [D2, 'sawtooth', -6],
      [D2, 'sawtooth', 7],
      [D2 * 1.5, 'triangle', 0],
      [D2 / 2, 'sine', 0],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      o.detune.value = detune;
      o.connect(filter);
      o.start();
    }
    // slow breathing
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();
    this.drone = { gain, filter };
  }

  /** an oud-like pluck */
  pluck(freq: number, t: number, vol = 0.18, decay = 0.5): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(3200, t);
    f.frequency.exponentialRampToValueAtTime(500, t + decay * 0.8);
    f.Q.value = 4;
    f.connect(g);
    g.connect(this.out());
    for (const d of [-5, 5]) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = freq;
      o.detune.value = d;
      o.connect(f);
      o.start(t);
      o.stop(t + decay + 0.05);
    }
  }

  /** frame drum: the deep "doum" */
  doum(t: number, vol = 0.6): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.22);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 0.4);
  }

  /** frame drum: the bright "tek" */
  tek(t: number, vol = 0.25): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2600;
    f.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t, Math.random());
    src.stop(t + 0.09);
  }

  /** a dark, slowly swelling choir chord */
  pad(freqs: number[], t: number, dur: number, vol = 0.07): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 900;
    f.connect(g);
    g.connect(this.out());
    for (const fr of freqs) {
      for (const d of [-9, 0, 9]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = fr;
        o.detune.value = d;
        o.connect(f);
        o.start(t);
        o.stop(t + dur + 0.1);
      }
    }
  }

  bell(freq: number, t: number, vol = 0.12): void {
    const ctx = this.ctx!;
    for (const [mul, v, dec] of [
      [1, 1, 1.6],
      [2.76, 0.35, 0.9],
      [5.4, 0.15, 0.5],
    ] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * mul;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol * v, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g);
      g.connect(this.out());
      o.start(t);
      o.stop(t + dec + 0.05);
    }
  }

  /** rolling thunder from the mountain */
  thunder(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1400, t);
    f.frequency.exponentialRampToValueAtTime(90, t + 3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.4);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 3.5);
    this.doum(t, 0.9);
    this.doum(t + 0.5, 0.5);
  }

  /** the tablets shatter */
  impact(): void {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(28, t + 1.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + 1.9);
    // stone crash
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.6, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    src.connect(hp);
    hp.connect(ng);
    ng.connect(this.master);
    src.start(t);
    src.stop(t + 1);
    // the letters scatter: a shower of bells
    for (let i = 0; i < 22; i++) {
      const deg = 14 + ((i * 5) % 12) - Math.floor(i / 3);
      this.bell(hz(deg, 1), t + 0.15 + i * 0.09 + Math.random() * 0.04, 0.05);
    }
  }

  /** Alef glows */
  chime(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.bell(hz(14, 1), t, 0.14);
    this.bell(hz(18, 1), t + 0.18, 0.1);
    this.bell(hz(21, 1), t + 0.36, 0.08);
  }

  victory(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [7, 9, 11, 14, 11, 14].forEach((d, i) => this.pluck(hz(d, 2), t + i * 0.14, 0.2, 0.9));
    this.bell(hz(14, 2), t + 0.9, 0.12);
    this.doum(t, 0.7);
  }

  // ---------------------------------------------------------------------------
  // Sequencer
  // ---------------------------------------------------------------------------

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || this.section === 'off') return;
    while (this.nextStep < ctx.currentTime + 0.15) {
      const dur = this.playStep(this.step, this.nextStep, this.nextStep - this.sectionStart);
      this.nextStep += dur;
      this.step++;
    }
  }

  private walk(range: [number, number]): number {
    this.melodyDegree += [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)];
    this.melodyDegree = Math.max(range[0], Math.min(range[1], this.melodyDegree));
    return this.melodyDegree;
  }

  /** plays one step; returns its length in seconds */
  private playStep(step: number, t: number, st: number): number {
    const s = step % 8;
    switch (this.section) {
      case 'revel': {
        // maqsum: D T . T D . T .
        const eighth = 60 / 138 / 2;
        if (s === 0 || s === 4) this.doum(t, 0.55);
        if (s === 1 || s === 3 || s === 6) this.tek(t, 0.22);
        if (s === 7 && Math.random() < 0.5) this.tek(t + eighth / 2, 0.12);
        if (Math.random() < 0.8) this.pluck(hz(this.walk([4, 13]), 1), t, 0.13, 0.32);
        if (s === 0) this.pluck(hz(0, 1), t, 0.12, 0.9);
        return eighth;
      }
      case 'tension': {
        const sixteenth = 60 / 100 / 4;
        const drums = st < 2.6;
        if (drums && step % 8 === 0) this.doum(t, 0.5);
        if (drums && step % 8 === 6) this.tek(t, 0.15);
        // trembling low strings, rising as the crowd closes in
        const level = Math.min(0.16, 0.03 + st * 0.03);
        if (st < 4.4) this.pluck(hz(step % 16 < 8 ? 0 : 1, 0), t, level, 0.12);
        if (st > 2.6 && st < 4.4 && step % 4 === 0) this.pluck(hz(4, 1), t, level * 0.8, 0.2);
        if (st > 4.4 && step % 32 === 0) this.pad([hz(0, 0), hz(1, 1)], t, 4, 0.05);
        return sixteenth;
      }
      case 'sinai': {
        const beat = 60 / 64;
        if (st < 4) {
          if (step % 2 === 0) this.doum(t, 0.3 + st * 0.12);
          if (step % 4 === 0) this.pad([hz(0, 0), hz(4, 0), hz(8, 0)], t, beat * 4.2, 0.05 + st * 0.008);
        } else if (step % 6 === 0) {
          this.pad([hz(0, 0), hz(1, 1)], t, beat * 6, 0.05);
        }
        return beat;
      }
      case 'silence': {
        const beat = 60 / 54;
        const lament = [11, 10, 11, 9, 8, 7, 8, 7];
        if (step % 2 === 0) this.pluck(hz(lament[(step / 2) % lament.length], 1), t, 0.07, 1.6);
        if (step % 8 === 0) this.pad([hz(0, 0), hz(4, 0)], t, beat * 8, 0.035);
        return beat;
      }
      case 'explore': {
        const beat = 60 / 72;
        const bar = Math.floor(step / 8);
        if (bar % 3 === 1 && Math.random() < 0.55) this.pluck(hz(this.walk([7, 14]), 1), t, 0.06, 0.8);
        if (s === 0 && bar % 2 === 0) this.pluck(hz(0, 1), t, 0.05, 1.5);
        return beat / 2;
      }
      case 'combat': {
        const eighth = 60 / 112 / 2;
        if (s === 0 || s === 4) this.doum(t, 0.45);
        if (s === 1 || s === 3 || s === 6) this.tek(t, 0.14);
        if (s === 0) this.pluck(hz(0, 0), t, 0.14, 0.6);
        if (s === 4 && Math.random() < 0.6) this.pluck(hz(this.walk([4, 11]), 1), t, 0.08, 0.45);
        return eighth;
      }
      default:
        return 0.25;
    }
  }
}
