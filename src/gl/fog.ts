import { CanvasTexture, LinearFilter, Vector4 } from 'three';

type Dot = [number, number];
interface Drip {
  x: number;
  y: number;
  v: number;
  r: number;
  wait: number;
}

/** How many running drops the pane shader looks at. */
export const DROPS = 10;
/** Seconds between two breaths; one takes 1/255 off every trace, so a clear streak lives for half a minute. */
const BREATH = 0.13;

// Capitals as a finger draws them: strokes in a box one high, x to the right, y down.
const round = (cx: number, cy: number, rx: number, ry: number, from: number, to: number): Dot[] =>
  [...Array(13).keys()].map((i) => {
    const a = from + ((to - from) * i) / 12;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  });
const P: Dot[][] = [
  [
    [0.02, 1],
    [0, 0.04],
  ],
  [[0, 0.03], ...round(0.28, 0.28, 0.32, 0.27, -1.5, 1.6), [0, 0.57]],
];
// prettier-ignore
const HAND: Record<string, [number, Dot[][]]> = {
  W: [1, [[[0, 0], [0.24, 1], [0.5, 0.3], [0.76, 0.98], [1.02, -0.03]]]],
  I: [0.06, [[[0.02, 0], [0.04, 1]]]],
  P: [0.6, P],
  E: [0.6, [[[0.62, 0], [0.02, 0.02], [0, 1], [0.64, 0.97]], [[0.02, 0.48], [0.52, 0.47]]]],
  П: [0.72, [[[0, 1], [0.02, 0.02], [0.72, 0], [0.74, 1.02]]]],
  Р: [0.6, P],
  О: [0.8, [round(0.4, 0.5, 0.4, 0.5, -1.7, 4.75)]],
  Т: [0.76, [[[0, 0.02], [0.78, 0]], [[0.39, 0.01], [0.38, 1]]]],
  И: [0.72, [[[0, 0], [0.01, 1], [0.7, 0.02], [0.73, 1.01]]]],
};

/**
 * Breath on the glass. The canvas holds what a hand has cleared: white is clean glass, black is
 * untouched. The mist closes over every trace; water gathers under a stroke and runs.
 */
export class Fog {
  readonly texture: CanvasTexture;
  readonly height: number;
  /** x, y in 0..1 of the pane (y up), radius in metres; zero is no drop */
  readonly drops = Array.from({ length: DROPS }, () => new Vector4());
  private readonly w: number;
  private readonly c: CanvasRenderingContext2D;
  private last: Dot | null = null;
  private drips: Drip[] = [];
  private dirty = true;
  private breath = 0;
  private sweep = -1;
  private word = '';
  private marked = false;
  /** seconds since a hand was last on the glass */
  alone = 0;
  touched = false;

  constructor(
    aspect: number,
    private readonly tall: boolean,
    private readonly still: boolean,
  ) {
    this.w = tall ? 512 : 768;
    const cv = document.createElement('canvas');
    cv.width = this.w;
    cv.height = this.height = Math.round(this.w / aspect);
    const c = cv.getContext('2d');
    if (!c) throw new Error('2d context is missing');
    this.c = c;
    c.lineCap = c.lineJoin = 'round';
    c.fillStyle = '#000';
    c.fillRect(0, 0, this.w, this.height);
    this.texture = new CanvasTexture(cv);
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    if (still) for (let i = 0; i < 40; i++) this.arm(i / 40, (i + 1) / 40);
  }

  /** Somebody has written on the pane before you. A word stays only while no hand has been there. */
  say(word: string): void {
    if (this.still || this.touched || this.sweep >= 0 || word === this.word) return;
    this.word = word;
    const { c, w, height } = this;
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, height);
    this.drips = [];
    const letters = [...word].map((l) => HAND[l]).filter((l) => l !== undefined);
    const { tall } = this;
    const gap = tall ? 0.24 : 0.36;
    // a tall pane gets tall letters, low enough for a thumb
    const long = tall ? 1.45 : 1;
    const wide = letters.reduce((n, [a]) => n + a + gap, -gap);
    const size = Math.min(height * (tall ? 0.14 : 0.32), (w * (tall ? 0.74 : 0.52)) / wide);
    let x = tall ? (w - wide * size) / 2 : w * 0.11;
    letters.forEach(([a, strokes], i) => {
      const y = height * (tall ? 0.47 : 0.2) + size * 0.07 * Math.sin(i * 2.3);
      const k = size * (1 + 0.06 * Math.sin(i * 4.1));
      for (const s of strokes) {
        this.curve(
          s.map(([p, q]): Dot => [x + (p - q * 0.05) * k, y + q * k * long]),
          size * (tall ? 0.19 : 0.15),
        );
        const end = s[s.length - 1];
        if (end && end[1] > 0.9)
          this.drop(x + end[0] * k, y + k * long * 1.03, 2.2 + (i % 3) * 0.7, 0.4 + i);
      }
      x += (a + gap) * size;
    });
  }

  /** The pane is new again: whatever was drawn or wiped before belongs to another hour. */
  close(): void {
    if (!this.marked) return;
    this.c.fillStyle = '#000';
    this.c.fillRect(0, 0, this.w, this.height);
    this.drips = [];
    this.word = '';
    this.marked = false;
    this.dirty = true;
  }

  /** u, v in 0..1 across the glass, v downwards. */
  wipe(u: number, v: number, width: number): void {
    const x = u * this.w;
    const y = v * this.height;
    const from = this.last;
    this.last = [x, y];
    this.alone = 0;
    this.sweep = -1;
    if (!from || Math.hypot(x - from[0], y - from[1]) < 2) return;
    this.line(from[0], from[1], x, y, width * this.w);
    this.touched = true;
    if (Math.random() < 0.13)
      this.drop(
        x + (Math.random() - 0.5) * width * this.w,
        y + width * this.w * 0.44,
        1.8 + Math.random() * 2.6,
        0.2 + Math.random(),
      );
  }

  lift(): void {
    this.last = null;
  }

  /** The other way to wipe, for a keyboard: one sweep of the sleeve. */
  sleeve(): void {
    this.alone = 0;
    if (this.sweep < 0) this.sweep = 0;
  }

  /** Drops gather, stick, then run; the mist comes back. */
  step(dt: number, shake: number): void {
    if (this.still) return this.send();
    this.alone += dt;
    if (this.sweep >= 0) {
      const from = this.sweep;
      this.sweep = Math.min(1, from + dt / 1.25);
      const e = (t: number): number => t * t * (3 - 2 * t);
      const n = Math.max(1, Math.ceil((e(this.sweep) - e(from)) * 40));
      for (let i = 0; i < n; i++)
        this.arm(
          e(from) + ((e(this.sweep) - e(from)) * i) / n,
          e(from) + ((e(this.sweep) - e(from)) * (i + 1)) / n,
        );
      if (this.sweep === 1) this.sweep = -1;
    }
    this.breath += dt;
    if (this.breath > BREATH) {
      this.breath %= BREATH;
      const { c } = this;
      c.globalCompositeOperation = 'difference';
      c.fillStyle = 'rgb(1,1,1)';
      c.fillRect(0, 0, this.w, this.height);
      c.globalCompositeOperation = 'source-over';
      this.dirty = true;
    }
    for (const d of this.drips) {
      d.wait -= dt * (1 + shake * 6);
      if (d.wait > 0) continue;
      d.v = Math.min(170, d.v + (60 + d.r * 40) * dt);
      const y = d.y + d.v * dt;
      const x = d.x + Math.sin(y * 0.045 + d.r * 9) * 0.5;
      this.line(d.x, d.y, x, y, d.r * 2.1);
      d.x = x;
      d.y = y;
      d.r -= dt * 0.22;
      if (Math.random() < dt * 0.7) {
        d.wait = 0.2 + Math.random() * 1.2;
        d.v = 0;
      }
    }
    this.drips = this.drips.filter((d) => d.r > 0.8 && d.y < this.height + 8);
    this.send();
  }

  dispose(): void {
    this.texture.dispose();
  }

  private send(): void {
    this.drops.forEach((o, i) => {
      const d = this.drips[i];
      if (d) o.set(d.x / this.w, 1 - d.y / this.height, d.r * 0.0014, clampDown(d.v / 120));
      else o.z = 0;
    });
    if (this.dirty) this.texture.needsUpdate = true;
    this.dirty = false;
  }

  private drop(x: number, y: number, r: number, wait: number): void {
    if (this.drips.length < DROPS) this.drips.push({ x, y, v: 0, r, wait });
  }

  private line(x0: number, y0: number, x1: number, y1: number, w: number): void {
    this.curve(
      [
        [x0, y0],
        [x1, y1],
      ],
      w,
    );
  }

  /** A fingertip leaves a clean middle and a thinner film at the sides. */
  private curve(p: Dot[], w: number): void {
    const { c } = this;
    for (const [k, a] of [
      [1, 0.28],
      [0.82, 0.5],
      [0.6, 0.9],
    ] as const) {
      c.strokeStyle = `rgba(255,255,255,${a})`;
      c.lineWidth = w * k;
      c.beginPath();
      p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke();
    }
    this.dirty = this.marked = true;
  }

  /** One stretch of a sleeve that goes over the pane there and back. */
  private arm(a: number, b: number): void {
    const { tall, w, height } = this;
    const at = (t: number): Dot => [
      w * (0.5 + (tall ? 0.36 : 0.4) * Math.sin(t * 5.6 - 1.45)),
      height * ((tall ? 0.22 : 0.3) + (tall ? 0.34 : 0.32) * t),
    ];
    this.curve([at(a), at(b)], height * (tall ? 0.15 : 0.3));
    if (b > 0.5 && Math.random() < 0.16)
      this.drop(
        at(b)[0],
        at(b)[1] + height * (tall ? 0.07 : 0.14),
        2 + Math.random() * 2.4,
        Math.random() * 1.5,
      );
  }
}

const clampDown = (x: number): number => Math.min(1, x);
