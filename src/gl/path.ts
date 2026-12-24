/** A railway line as a polyline measured in metres along its length. */
export interface Spot {
  x: number;
  z: number;
  /** heading in radians, counter-clockwise seen from above */
  a: number;
}

const ORIGIN = [0, 0] as const;

export class Path {
  readonly length: number;
  private readonly at0: Float32Array;

  constructor(readonly pts: readonly (readonly [number, number])[]) {
    this.at0 = new Float32Array(pts.length);
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1] ?? [0, 0], pts[i] ?? [0, 0]];
      this.at0[i] = (this.at0[i - 1] ?? 0) + Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    this.length = this.at0[pts.length - 1] ?? 0;
  }

  /** `into` lets the train ask sixty times per frame without leaving sixty objects behind. */
  at(s: number, into: Spot = { x: 0, z: 0, a: 0 }): Spot {
    const { at0, pts } = this;
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if ((at0[m] ?? 0) <= s) lo = m;
      else hi = m;
    }
    const p = pts[lo] ?? ORIGIN;
    const q = pts[hi] ?? p;
    const d = (at0[hi] ?? 0) - (at0[lo] ?? 0) || 1;
    // beyond either end the line simply runs on straight
    const k = (s - (at0[lo] ?? 0)) / d;
    into.x = p[0] + (q[0] - p[0]) * k;
    into.z = p[1] + (q[1] - p[1]) * k;
    into.a = Math.atan2(-(q[1] - p[1]), q[0] - p[0]);
    return into;
  }
}

type P2 = [number, number];
interface Letter {
  w: number;
  line: P2[];
  spurs: P2[][];
}
// Single-stroke letters a train could follow. Stems and bars that cannot join the line are sidings.
const L: Record<string, Letter> = {
  c: {
    w: 1.12,
    line: [],
    spurs: [
      [
        [0.9, 0.8],
        [0.74, 0.95],
        [0.5, 1],
        [0.24, 0.93],
        [0.05, 0.74],
        [0, 0.5],
        [0.05, 0.26],
        [0.22, 0.07],
        [0.48, 0],
        [0.8, 0],
      ],
    ],
  },
  o: {
    w: 1.16,
    line: [
      [0.5, 0],
      [0.75, 0.067],
      [0.933, 0.25],
      [1, 0.5],
      [0.933, 0.75],
      [0.75, 0.933],
      [0.5, 1],
      [0.25, 0.933],
      [0.067, 0.75],
      [0, 0.5],
      [0.067, 0.25],
      [0.25, 0.067],
      [0.52, 0],
    ],
    spurs: [],
  },
  u: {
    w: 1.06,
    line: [[0.44, 0]],
    spurs: [
      [
        [0.02, 1],
        [0.02, 0.75],
        [0.02, 0.45],
        [0.07, 0.22],
        [0.22, 0.05],
        [0.46, 0],
        [0.62, 0],
      ],
      [
        [0.28, 0],
        [0.44, 0],
        [0.66, 0.05],
        [0.82, 0.22],
        [0.88, 0.45],
        [0.88, 0.75],
        [0.88, 1],
      ],
    ],
  },
  h: {
    w: 1.12,
    line: [[0.45, 0]],
    spurs: [
      [
        [0.06, 1.78],
        [0.06, 1.2],
        [0.06, 0.6],
        [0.06, -0.1],
      ],
      [
        [0.06, 0.42],
        [0.1, 0.68],
        [0.24, 0.91],
        [0.48, 1],
        [0.71, 0.91],
        [0.84, 0.68],
        [0.87, 0.42],
        [0.92, 0.2],
        [1.03, 0.05],
        [1.22, 0],
        [1.36, 0],
      ],
    ],
  },
  e: {
    w: 1.12,
    line: [
      [0.02, 0.03],
      [0.22, 0.11],
      [0.48, 0.24],
      [0.76, 0.4],
      [0.92, 0.58],
      [0.94, 0.77],
      [0.8, 0.94],
      [0.55, 1],
      [0.27, 0.94],
      [0.08, 0.76],
      [0.01, 0.5],
      [0.07, 0.25],
      [0.25, 0.06],
      [0.5, 0],
    ],
    spurs: [],
  },
  t: {
    w: 0.72,
    line: [[0.34, 0]],
    spurs: [
      [
        [0.06, 1.52],
        [0.06, 1.1],
        [0.06, 0.45],
        [0.11, 0.22],
        [0.24, 0.06],
        [0.46, 0],
        [0.62, 0],
      ],
    ],
  },
};

/** Centripetal Catmull-Rom through the control points, resampled to equal steps. */
export function smooth(src: readonly (readonly [number, number])[], step: number): P2[] {
  const P = [src[0] as P2, ...src, src[src.length - 1] as P2];
  const raw: P2[] = [];
  const mix = (a: P2, b: P2, t0: number, t1: number, u: number): P2 => {
    const k = (u - t0) / (t1 - t0);
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  for (let i = 1; i < P.length - 2; i++) {
    const p = P.slice(i - 1, i + 3) as [P2, P2, P2, P2];
    const t = [0, 0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const [a, b] = [p[k] as P2, p[k + 1] as P2];
      t[k + 1] = (t[k] ?? 0) + Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])));
    }
    const [t0, t1, t2, t3] = t as [number, number, number, number];
    for (let k = 0; k < 24; k++) {
      const u = t1 + ((t2 - t1) * k) / 24;
      const a1 = mix(p[0], p[1], t0, t1, u);
      const a2 = mix(p[1], p[2], t1, t2, u);
      const a3 = mix(p[2], p[3], t2, t3, u);
      raw.push(mix(mix(a1, a2, t0, t2, u), mix(a2, a3, t1, t3, u), t1, t2, u));
    }
  }
  raw.push(src[src.length - 1] as P2);
  const line = new Path(raw.map(([x, y]) => [x, -y] as const));
  const n = Math.max(2, Math.round(line.length / step));
  return Array.from({ length: n + 1 }, (_, i) => {
    const q = line.at((line.length * i) / n);
    return [q.x, -q.z];
  });
}

export interface Lettering {
  mains: P2[][];
  spurs: P2[][];
}

/** The word written by rails, centred, in metres; y points up the page. */
export function lettering(rows: string[], leading: number, unit: number): Lettering {
  const mains: P2[][] = [];
  const spurs: P2[][] = [];
  let width = 0;
  rows.forEach((row, ri) => {
    const y = -ri * leading;
    let x = rows.length > 1 && ri === 2 ? 0.12 : 0;
    let bar: number | null = null;
    let end = 0;
    const cu = row[0] === 'c' || row[0] === 'u';
    const q: P2[] = cu
      ? [
          [x - 3.6, y - 1.05],
          [x - 2.5, y - 0.72],
          [x - 1.4, y - 0.34],
          [x - 0.5, y - 0.08],
        ]
      : [
          [x - 3.4, y - 0.5],
          [x - 2, y - 0.24],
          [x - 1, y - 0.06],
          [x - 0.4, y],
        ];
    for (const ch of row) {
      const l = L[ch];
      if (!l) continue;
      const line: P2[] = l.line.length ? l.line : [[0.48, 0]];
      q.push(...line.map(([a, b]): P2 => [x + a, y + b]));
      spurs.push(...l.spurs.map((s) => s.map(([a, b]): P2 => [x + a, y + b])));
      if (ch === 't') {
        bar ??= x;
        end = x;
      }
      x += l.w;
    }
    if (bar !== null)
      spurs.push([
        [bar - 0.14, y + 1],
        [bar + 0.1, y + 1],
        [end + 0.2, y + 1],
        [end + 0.44, y + 1],
      ]);
    q.push(
      [x + 0.15, y],
      [x + 0.8, y + 0.1],
      [x + 1.8, y + 0.42],
      [x + 3, y + 0.85],
      [x + 3.8, y + 1.05],
    );
    mains.push(q);
    width = Math.max(width, x - 0.1);
  });
  const cy = (1 - (rows.length - 1) * leading) / 2 + 0.12;
  const place = (p: P2[]): P2[] =>
    smooth(
      p.map(([a, b]): P2 => [(a - width / 2) * unit, (b - cy) * unit]),
      3,
    );
  return { mains: mains.map(place), spurs: spurs.map(place) };
}
