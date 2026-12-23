import { CanvasTexture, LinearFilter } from 'three';
import { load, save } from '../state/store';

const W = 768;
const KEEP = 90;

interface Drip {
  x: number;
  y: number;
  v: number;
  r: number;
  wait: number;
}

/**
 * Breath on the glass. The canvas holds what a finger has cleared: white is clean glass, black is
 * untouched. Strokes are kept between visits; drops run from the lower edge of a stroke.
 */
export class Fog {
  readonly texture: CanvasTexture;
  readonly height: number;
  private readonly c: CanvasRenderingContext2D;
  private last: { x: number; y: number } | null = null;
  private strokes: number[][] = [];
  private drips: Drip[] = [];
  private dirty = true;
  private saveAt = 0;
  touched = false;

  constructor(
    aspect: number,
    private readonly key: string,
  ) {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = this.height = Math.round(W / aspect);
    const c = cv.getContext('2d');
    if (!c) throw new Error('2d context is missing');
    this.c = c;
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, this.height);
    this.texture = new CanvasTexture(cv);
    this.texture.minFilter = this.texture.magFilter = LinearFilter;
    this.texture.generateMipmaps = false;
    this.restore();
    if (!this.strokes.length) this.palm();
  }

  /** u, v in 0..1 across the glass, v downwards. */
  wipe(u: number, v: number, width = 0.052): void {
    const x = u * W;
    const y = v * this.height;
    const from = this.last;
    this.last = { x, y };
    if (!from || Math.hypot(x - from.x, y - from.y) < 2) return;
    this.line(from.x, from.y, x, y, width * W);
    this.touched = true;
    this.strokes.push([from.x, from.y, x, y, width * W].map(Math.round));
    if (this.strokes.length > KEEP) this.strokes.splice(0, this.strokes.length - KEEP);
    this.saveAt = 40;
    if (Math.random() < 0.1 && this.drips.length < 14)
      this.drips.push({
        x: x + (Math.random() - 0.5) * width * W,
        y: y + width * W * 0.42,
        v: 0,
        r: 1.6 + Math.random() * 2.4,
        wait: 0.3 + Math.random() * 1.4,
      });
  }

  lift(): void {
    this.last = null;
  }

  clear(): void {
    for (let i = 0; i < 9; i++) {
      const y = ((i + 0.5) / 9) * this.height;
      this.line(0, y, W, y + (Math.random() - 0.5) * 20, this.height / 7);
      this.strokes.push([0, y, W, y, this.height / 7].map(Math.round));
    }
    this.touched = true;
    this.saveAt = 1;
  }

  /** Drops gather, stick, then run. Returns true while something on the glass is still moving. */
  step(dt: number, shake: number): boolean {
    for (const d of this.drips) {
      d.wait -= dt * (1 + shake * 6);
      if (d.wait > 0) continue;
      d.v = Math.min(150, d.v + (60 + d.r * 40) * dt);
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
    if (this.saveAt > 0 && --this.saveAt === 0) save(this.key, JSON.stringify(this.strokes));
    if (this.dirty) {
      this.texture.needsUpdate = true;
      this.dirty = false;
    }
    return this.drips.length > 0 || this.saveAt > 0;
  }

  dispose(): void {
    this.texture.dispose();
  }

  private line(x0: number, y0: number, x1: number, y1: number, w: number): void {
    const c = this.c;
    c.lineCap = 'round';
    // a fingertip leaves a clean middle and a thinner film at the sides
    for (const [k, a] of [
      [1, 0.28],
      [0.82, 0.5],
      [0.6, 0.9],
    ] as const) {
      c.strokeStyle = `rgba(255,255,255,${a})`;
      c.lineWidth = w * k;
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    }
    this.dirty = true;
  }

  /** Somebody has already looked out: one sweep of a sleeve, so that the glass explains itself. */
  private palm(): void {
    const at = (t: number): [number, number] => [
      (0.13 + 0.74 * t) * W,
      (0.5 + 0.1 * Math.sin(t * 5.2 + 0.6)) * this.height,
    ];
    for (let i = 0; i < 26; i++)
      this.line(
        ...at(i / 26),
        ...at((i + 1) / 26),
        this.height * (0.36 + 0.05 * Math.sin(i * 1.3)),
      );
  }

  private restore(): void {
    try {
      const s: unknown = JSON.parse(load(this.key) ?? '[]');
      if (!Array.isArray(s)) return;
      for (const q of s.slice(-KEEP) as unknown[]) {
        if (!Array.isArray(q) || q.length !== 5 || !q.every((n) => typeof n === 'number')) continue;
        const [a, b, c, d, w] = q as [number, number, number, number, number];
        this.strokes.push([a, b, c, d, w]);
        this.line(a, b, c, d, w);
      }
    } catch {
      // a damaged record is the same as untouched glass
    }
  }
}
