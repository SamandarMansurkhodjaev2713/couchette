/** Short sounds out of two materials: something struck, and air pushed through a gap. */
export interface Strike {
  /** where the tone starts and where it settles, Hz */
  from: number;
  to: number;
  gain: number;
  /** time to fall by sixty decibels, s */
  fall: number;
  delay?: number;
  pan?: number;
  type?: OscillatorType;
}
export interface Rush {
  /** centre of the band at the start and at the end, Hz */
  from: number;
  to: number;
  q: number;
  gain: number;
  rise: number;
  fall: number;
  delay?: number;
  pan?: number;
  kind?: BiquadFilterType;
}

/** ±k around one: the same thing never sounds twice the same. */
export const about = (k: number): number => 1 + (Math.random() * 2 - 1) * k;

export class Hits {
  private readonly noise: AudioBuffer;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly out: AudioNode,
  ) {
    const n = Math.floor(ctx.sampleRate * 1.5);
    this.noise = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }

  private place(pan = 0): AudioNode {
    if (!pan) return this.out;
    const p = this.ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.out);
    return p;
  }

  strike(s: Strike): void {
    const { ctx } = this;
    const t = ctx.currentTime + (s.delay ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = s.type ?? 'sine';
    o.frequency.setValueAtTime(s.from, t);
    o.frequency.exponentialRampToValueAtTime(s.to, t + s.fall * 0.35);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(s.gain, t + 0.0015);
    g.gain.exponentialRampToValueAtTime(s.gain * 0.001, t + s.fall);
    g.gain.linearRampToValueAtTime(0, t + s.fall + 0.01);
    o.connect(g).connect(this.place(s.pan));
    o.start(t);
    o.stop(t + s.fall + 0.02);
  }

  rush(r: Rush): void {
    const { ctx } = this;
    const t = ctx.currentTime + (r.delay ?? 0);
    const end = t + r.rise + r.fall;
    const b = ctx.createBufferSource();
    b.buffer = this.noise;
    b.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = r.kind ?? 'bandpass';
    f.Q.value = r.q;
    f.frequency.setValueAtTime(r.from, t);
    f.frequency.exponentialRampToValueAtTime(r.to, end);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(r.gain, t + r.rise);
    g.gain.exponentialRampToValueAtTime(r.gain * 0.001, end);
    g.gain.linearRampToValueAtTime(0, end + 0.01);
    b.connect(f).connect(g).connect(this.place(r.pan));
    b.start(t, Math.random());
    b.stop(end + 0.02);
  }
}
