/**
 * The carriage heard from the pillow: a low roll through the floor, two knocks per rail joint,
 * a bakelite switch, a punch. Everything is synthesised, nothing plays before the visitor asks.
 */
export class Rails {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private roll: GainNode | null = null;
  private tone: BiquadFilterNode | null = null;
  private hush = 1;

  get on(): boolean {
    return this.ctx?.state === 'running' && (this.master?.gain.value ?? 0) > 0;
  }

  async start(): Promise<void> {
    this.ctx ??= this.build();
    await this.ctx.resume();
    this.master?.gain.setTargetAtTime(0.5, this.ctx.currentTime, 0.25);
  }

  stop(): void {
    if (this.ctx) this.master?.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
  }

  /** v 0..1 is speed, closed 0..1 how much a tunnel presses on the ears, silence 0..1 the last dark. */
  set(v: number, closed: number, silence: number): void {
    if (!this.ctx || !this.roll || !this.tone) return;
    const t = this.ctx.currentTime;
    this.hush = 1 - silence;
    this.roll.gain.setTargetAtTime((0.02 + 0.3 * v) * (1 + closed * 0.8) * this.hush, t, 0.18);
    this.tone.frequency.setTargetAtTime(90 + 170 * v + 260 * closed, t, 0.2);
  }

  joint(strength: number): void {
    if (!this.on || this.hush < 0.05) return;
    // two axles of one bogie, 2.56 m apart
    const gap = 2.56 / Math.max(6, strength * 25);
    [0, gap].forEach((d, i) => this.knock(d, (i ? 0.7 : 1) * strength * 0.5 * this.hush, 74, 0.09));
    [0, gap].forEach((d) => this.knock(d + 0.72 / strength, 0.12 * this.hush, 62, 0.11));
  }

  click(): void {
    if (this.on) this.knock(0, 0.5, 1900, 0.014);
  }

  /** A hundred little flaps falling from left to right. */
  flaps(): void {
    if (!this.on) return;
    for (let i = 0; i < 26; i++)
      this.knock(
        i * 0.019 + Math.random() * 0.02,
        0.09 + Math.random() * 0.08,
        900 + Math.random() * 900,
        0.008,
      );
  }

  /** Stiff paper giving way along a crease. */
  paper(): void {
    if (!this.on) return;
    [0, 0.09, 0.17, 0.26].forEach((d, i) => this.knock(d, 0.16, 420 + i * 90, 0.02));
  }

  punch(): void {
    if (!this.on) return;
    this.knock(0, 0.7, 240, 0.03);
    this.knock(0.05, 0.4, 1300, 0.012);
  }

  private knock(delay: number, gain: number, freq: number, decay: number): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq * 1.8, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + decay * 0.6);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay * 3);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + decay * 3.2);
  }

  private build(): AudioContext {
    const ctx = new AudioContext();
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    const n = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      // the ends are faded into each other so the loop has no seam
      d[i] = last * 3.4 * Math.min(1, i / 4000, (n - i) / 4000);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    this.tone = ctx.createBiquadFilter();
    this.tone.type = 'lowpass';
    this.tone.frequency.value = 160;
    this.roll = ctx.createGain();
    this.roll.gain.value = 0;
    src.connect(this.tone).connect(this.roll).connect(this.master);
    src.start();
    return ctx;
  }
}
export const rails = new Rails();
