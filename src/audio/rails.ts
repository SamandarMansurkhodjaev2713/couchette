import { about, Hits } from './hits';

/** Nothing here is ever louder than this: nine decibels under full scale. */
const CEILING = 0.35;
const ramp = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** A loop of coloured noise whose end is faded into its beginning, so that it has no seam. */
function loop(ctx: BaseAudioContext, seconds: number, brown: boolean): AudioBufferSourceNode {
  const n = Math.floor(ctx.sampleRate * seconds);
  const lap = Math.floor(ctx.sampleRate * 0.5);
  const raw = new Float32Array(n + lap);
  let last = 0;
  for (let i = 0; i < raw.length; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.02 * w) / 1.02;
    raw[i] = brown ? last * 3.4 : w * 0.5;
  }
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const k = i < lap ? i / lap : 1;
    d[i] = (raw[i] ?? 0) * Math.sqrt(k) + (i < lap ? (raw[n + i] ?? 0) * Math.sqrt(1 - k) : 0);
  }
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  return s;
}

interface Voice {
  gain: AudioParam;
  tone: BiquadFilterNode;
}

/**
 * The carriage heard from the pillow. Four beds lie under each other and follow the night: the hall of
 * the station, the wheels, the wind along the window, the sea. Over them come the answers of things:
 * rail joints, a bakelite switch, the curtain on its rod, paper, a punch. All of it is worked out
 * here, no recording is loaded, and nothing sounds before the visitor asks.
 */
export class Rails {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private hits: Hits | null = null;
  private walls: BiquadFilterNode | null = null;
  private pipe: GainNode | null = null;
  private beds: Record<'hall' | 'wheels' | 'wind' | 'sea', Voice> | null = null;
  private asked = false;
  private next = 0;
  private hour = 0;

  get on(): boolean {
    return this.asked && this.ctx?.state === 'running';
  }

  async start(): Promise<void> {
    this.asked = true;
    this.next = 0;
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: 'interactive' });
      this.wire(this.ctx);
      document.addEventListener('visibilitychange', () => this.breath());
    }
    await this.ctx.resume();
    this.master?.gain.setTargetAtTime(this.asked ? 1 : 0, this.ctx.currentTime, 0.22);
  }

  stop(): void {
    this.asked = false;
    this.breath();
  }

  /** Falls silent when nobody asked or nobody is looking, and lets the sound card rest. */
  private breath(): void {
    const { ctx, master } = this;
    if (!ctx || !master) return;
    if (this.asked && !document.hidden) return void this.start();
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    setTimeout(() => {
      if (!this.asked || document.hidden) void ctx.suspend();
    }, 420);
  }

  /** Builds the whole instrument on any context, a live one or one that writes to a file. */
  wire(ctx: BaseAudioContext): void {
    // a soft ceiling: whatever comes together under it cannot get through
    const top = ctx.createWaveShaper();
    const N = 1025;
    const curve = new Float32Array(N);
    for (let i = 0; i < N; i++) curve[i] = CEILING * Math.tanh(((i / (N - 1)) * 2 - 1) * 2.6);
    top.curve = curve;
    top.connect(ctx.destination);
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(top);
    this.master = master;
    this.hits = new Hits(ctx, master);
    // everything outside comes through the wall of the carriage
    const walls = ctx.createBiquadFilter();
    walls.type = 'lowpass';
    walls.frequency.value = 5200;
    walls.connect(master);
    this.walls = walls;
    // a tunnel is a pipe: it gives everything back thirty milliseconds later, a little lower
    const echo = ctx.createDelay(0.2);
    echo.delayTime.value = 0.031;
    const back = ctx.createGain();
    back.gain.value = 0;
    const dull = ctx.createBiquadFilter();
    dull.type = 'lowpass';
    dull.frequency.value = 520;
    walls.connect(echo).connect(dull).connect(back).connect(echo);
    back.connect(master);
    this.pipe = back;
    const voice = (
      brown: boolean,
      len: number,
      type: BiquadFilterType,
      f: number,
      q: number,
    ): Voice => {
      const s = loop(ctx, len, brown);
      const tone = ctx.createBiquadFilter();
      tone.type = type;
      tone.frequency.value = f;
      tone.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      s.connect(tone).connect(gain).connect(walls);
      s.start();
      return { gain: gain.gain, tone };
    };
    this.beds = {
      hall: voice(true, 5.3, 'bandpass', 420, 0.5),
      wheels: voice(true, 4.1, 'lowpass', 160, 0.7),
      wind: voice(false, 6.7, 'bandpass', 900, 0.6),
      sea: voice(true, 7.9, 'lowpass', 900, 0.4),
    };
    // two slow waves of different length make the sea come in, but never on a beat
    [0.093, 0.061].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const deep = ctx.createGain();
      deep.gain.value = i ? 180 : 330;
      if (this.beds) o.connect(deep).connect(this.beds.sea.tone.frequency);
      o.start();
    });
    if (ctx instanceof AudioContext) return;
    master.gain.value = 1;
    this.asked = true;
  }

  /** v is the speed 0..1, closed how deep inside a mountain, u the hour of the night 0..5. */
  set(v: number, closed: number, u: number, behind = false): void {
    const { ctx, beds, walls, pipe } = this;
    if (!ctx || !beds || !walls || !pipe || !this.asked) return;
    // the ear does not need sixty orders a second
    if (ctx.currentTime < this.next) return;
    this.next = ctx.currentTime + 0.08;
    this.mix(ctx.currentTime, v, closed, u, behind);
  }

  mix(t: number, v: number, closed: number, u: number, behind: boolean): void {
    const { beds, walls, pipe } = this;
    if (!beds || !walls || !pipe) return;
    this.hour = u;
    const to = (p: AudioParam, x: number, s = 0.16): void => void p.setTargetAtTime(x, t, s);
    const outside = u > 2.6 && u < 3.4 ? 0.5 : 1; // the viaduct is seen from the other slope
    to(beds.hall.gain, 0.5 * (1 - ramp(0.12, 0.5, u)), 0.5);
    to(
      beds.wheels.gain,
      (0.05 + 0.62 * v) * (1 + closed * 0.5) * outside * (1 - 0.72 * ramp(4.4, 5, u)),
    );
    to(beds.wheels.tone.frequency, 95 + 190 * v + 90 * closed);
    to(
      beds.wind.gain,
      (0.012 + 0.055 * v * v) * (u < 0.4 ? 0.4 : 1) * (outside < 1 ? 2.2 : 1) * (1 - 0.6 * closed),
    );
    to(beds.wind.tone.frequency, 620 + 520 * v);
    to(beds.sea.gain, 0.95 * ramp(4.35, 4.97, u), 0.6);
    // stone around the train and wool in front of the window both take the top off
    to(
      walls.frequency,
      (closed > 0.02 ? 5200 * Math.pow(0.12, closed) : 5200) * (behind ? 0.22 : 1),
      0.09,
    );
    to(pipe.gain, 0.62 * closed);
  }

  /** Two axles of one bogie, 2.56 m apart, and the far bogie eighteen metres behind. */
  joint(strength: number): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    const v = Math.max(6, strength * 25);
    const far = this.hour > 4.4 ? 0.4 : 1;
    const beat = strength * far;
    for (const [at, k] of [
      [0, 1],
      [2.56, 0.72],
      [18, 0.3],
      [20.56, 0.22],
    ] as const) {
      const [delay, f] = [at / v, about(0.05)];
      hits.strike({
        from: 118 * f,
        to: 52 * f,
        gain: 0.34 * k * beat * about(0.14),
        fall: 0.16,
        delay,
      });
      hits.rush({
        from: 2100 * f,
        to: 900,
        q: 1.1,
        gain: 0.1 * k * beat * about(0.2),
        rise: 0.002,
        fall: 0.045,
        delay,
      });
    }
  }

  /** A bakelite switch: the spring gives, the contact snaps over. */
  click(): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    const f = about(0.04);
    hits.rush({ from: 3100 * f, to: 2300, q: 2.4, gain: 0.34, rise: 0.001, fall: 0.022 });
    hits.strike({ from: 240 * f, to: 170, gain: 0.16, fall: 0.05 });
    hits.rush({
      from: 4300 * f,
      to: 3000,
      q: 3,
      gain: 0.42 * about(0.1),
      rise: 0.001,
      fall: 0.028,
      delay: 0.034,
    });
    hits.strike({ from: 420 * f, to: 260, gain: 0.12, fall: 0.06, delay: 0.034 });
  }

  /** Wool along a brass rod: the cloth is one breath, the rings run after each other. */
  curtain(shut: boolean): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    const len = shut ? 0.34 : 0.52;
    hits.rush({
      from: shut ? 620 : 900,
      to: shut ? 1250 : 520,
      q: 0.8,
      gain: 0.26 * about(0.1),
      rise: len * 0.45,
      fall: len,
    });
    const rings = 11;
    for (let i = 0; i < rings; i++) {
      const k = i / rings;
      // they start slowly, crowd together, and the last one meets the end of the rod
      const delay =
        len * (0.12 + 0.95 * (shut ? Math.sqrt(k) : k * k * 0.6 + k * 0.4)) + 0.012 * Math.random();
      const f = 2500 * about(0.16);
      hits.strike({
        from: f,
        to: f * 0.985,
        gain: 0.03 * about(0.4),
        fall: 0.05,
        delay,
        pan: (i % 2 ? 0.5 : -0.5) * (shut ? 1 - k : k),
        type: 'triangle',
      });
    }
    if (shut) hits.strike({ from: 190, to: 95, gain: 0.1, fall: 0.1, delay: len * 1.05 });
  }

  /** The compartment door: rollers in their rail, the leaf meets the frame, the latch falls. */
  door(): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    hits.rush({ from: 260, to: 520, q: 0.8, gain: 0.4, rise: 0.12, fall: 0.3 });
    hits.strike({ from: 130, to: 58, gain: 0.4, fall: 0.16, delay: 0.33 });
    hits.rush({ from: 2600, to: 1900, q: 2, gain: 0.2, rise: 0.001, fall: 0.03, delay: 0.36 });
  }

  /** The train on the next track: a wall of air, seven bogies, the pitch falls as it leaves. */
  passing(): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    for (const [pan, delay] of [
      [0.85, 0],
      [0, 0.17],
      [-0.85, 0.36],
    ] as const)
      hits.rush({
        from: 1150 - delay * 900,
        to: 380,
        q: 0.55,
        gain: delay === 0.17 ? 0.62 : 0.4,
        rise: 0.17,
        fall: 0.62,
        delay,
        pan,
      });
    for (let i = 0; i < 7; i++) {
      const delay = 0.06 + i * 0.105 * about(0.05);
      const pan = 0.8 - i * 0.27;
      hits.strike({ from: 150 - i * 6, to: 62, gain: 0.26, fall: 0.1, delay, pan });
      hits.rush({
        from: 1900 - i * 90,
        to: 800,
        q: 1,
        gain: 0.12,
        rise: 0.002,
        fall: 0.05,
        delay,
        pan,
      });
    }
  }

  /** A hand on wet glass; k is how fast it moves. */
  wipe(k: number): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    hits.rush({
      from: 1500 * about(0.12),
      to: 1900 * about(0.1),
      q: 5,
      gain: 0.05 * Math.min(1, k),
      rise: 0.03,
      fall: 0.1,
    });
  }

  /** A hundred little flaps falling from left to right. */
  flaps(): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    for (let i = 0; i < 30; i++) {
      const pan = (i / 29) * 1.2 - 0.6;
      hits.rush({
        from: 2600 * about(0.35),
        to: 1500,
        q: 1.6,
        gain: 0.1 * about(0.45),
        rise: 0.001,
        fall: 0.018,
        delay: i * 0.018 + Math.random() * 0.02,
        pan,
      });
    }
  }

  /** Stiff paper giving way along its creases; folding it back is shorter and lower. */
  paper(open = true): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    const at = open ? [0, 0.1, 0.18, 0.25, 0.33] : [0, 0.07, 0.13, 0.19];
    at.forEach((delay, i) => {
      const f = (open ? 1500 + i * 190 : 1700 - i * 210) * about(0.1);
      hits.rush({
        from: f,
        to: f * 1.7,
        q: 0.9,
        gain: 0.15 * about(0.2),
        rise: 0.012,
        fall: 0.075,
        delay,
      });
      hits.rush({
        from: f * 2.3,
        to: f * 1.8,
        q: 2,
        gain: 0.09,
        rise: 0.001,
        fall: 0.016,
        delay: delay + 0.03,
      });
    });
  }

  /** The conductor's pliers: the jaw closes, the die goes through the card. */
  punch(): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    hits.strike({ from: 330, to: 150, gain: 0.34, fall: 0.07 });
    hits.rush({ from: 1500, to: 700, q: 1.2, gain: 0.3, rise: 0.001, fall: 0.03 });
    hits.rush({
      from: 3600 * about(0.06),
      to: 2400,
      q: 2.2,
      gain: 0.32,
      rise: 0.001,
      fall: 0.03,
      delay: 0.052,
    });
    hits.strike({
      from: 1450 * about(0.03),
      to: 1380,
      gain: 0.05,
      fall: 0.14,
      delay: 0.052,
      type: 'triangle',
    });
  }

  /** The ticket is printed: a ratchet, a tear, the small bell of the machine. */
  printed(): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    for (let i = 0; i < 9; i++)
      hits.rush({
        from: 1700 * about(0.08),
        to: 1200,
        q: 2,
        gain: 0.13,
        rise: 0.001,
        fall: 0.022,
        delay: i * 0.052,
      });
    hits.rush({ from: 2400, to: 4600, q: 0.8, gain: 0.16, rise: 0.09, fall: 0.06, delay: 0.5 });
    for (const [f, gain] of [
      [1568, 0.12],
      [3951, 0.035],
      [6600, 0.012],
    ] as const)
      hits.strike({ from: f, to: f, gain, fall: 1.1, delay: 0.7 });
  }

  /** Somebody else is in there: two dull knocks on a door that stays shut. */
  refuse(): void {
    const { hits } = this;
    if (!this.on || !hits) return;
    for (const delay of [0, 0.15]) {
      hits.strike({ from: 210 * about(0.04), to: 120, gain: 0.3, fall: 0.13, delay });
      hits.rush({ from: 700, to: 420, q: 1, gain: 0.1, rise: 0.001, fall: 0.04, delay });
    }
  }
}
export const rails = new Rails();
