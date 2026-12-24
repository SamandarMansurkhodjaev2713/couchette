import { BufferAttribute, BufferGeometry } from 'three';
import { normals } from './normals';
import { random } from './passing';
import type { Path, Spot } from './path';
import type { Job } from './slices';

/** Where the viaduct stands, in metres: the line it follows and the measures of one bay. */
export interface Site {
  path: Path;
  portal: number;
  length: number;
  span: number;
  pier: number;
  deep: number;
  spring: number;
  half: number;
  few: boolean;
}
/** s from, s to, o from, o to: s runs along the line, o away from its middle */
type Rect = [number, number, number, number];
type Corner = [number, number, number];
type P2 = [number, number];

/** Blocks laid in the measure of the line, so everything built of them follows the bend. */
class Blocks {
  private readonly pos: number[] = [];
  private readonly uv: number[] = [];
  /** where on its own face a point lies and how large that face is, metres: that is where the joints are */
  private readonly edge: number[] = [];
  /** every stone came out of the quarry with a tone of its own */
  private readonly own: number[] = [];
  private count = 0;
  private readonly p: Spot = { x: 0, z: 0, a: 0 };

  constructor(private readonly at: Site) {}

  private face(c: [Corner, Corner, Corner, Corner], side: 's' | 'o' | 'top', lift = 0): void {
    const long = (a: Corner, b: Corner): number =>
      Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const [w, h] = [long(c[0], c[1]), long(c[1], c[2])];
    const tone = (Math.abs(Math.sin(this.count * 12.9898)) * 43758.5453) % 1;
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [s, y, o] = c[i] as Corner;
      this.edge.push(i === 1 || i === 2 ? w : 0, i > 1 ? h : 0, w, h);
      this.own.push(tone);
      const p = this.at.path.at(this.at.portal + s, this.p);
      this.pos.push(p.x + Math.sin(p.a) * o, y, p.z + Math.cos(p.a) * o);
      this.uv.push(side === 'o' ? o : s, (side === 'top' ? o : y) + lift);
    }
  }

  /** A block may be wider at the foot than at the head. */
  add([b0, b1, p0, p1]: Rect, y0: number, [t0, t1, q0, q1]: Rect, y1: number): void {
    this.count++;
    this.face(
      [
        [b0, y0, p1],
        [b1, y0, p1],
        [t1, y1, q1],
        [t0, y1, q1],
      ],
      's',
    );
    this.face(
      [
        [b1, y0, p0],
        [b0, y0, p0],
        [t0, y1, q0],
        [t1, y1, q0],
      ],
      's',
    );
    this.face(
      [
        [b1, y0, p1],
        [b1, y0, p0],
        [t1, y1, q0],
        [t1, y1, q1],
      ],
      'o',
    );
    this.face(
      [
        [b0, y0, p0],
        [b0, y0, p1],
        [t0, y1, q1],
        [t0, y1, q0],
      ],
      'o',
    );
    this.face(
      [
        [t0, y1, q1],
        [t1, y1, q1],
        [t1, y1, q0],
        [t0, y1, q0],
      ],
      'top',
    );
  }

  straight(r: Rect, y0: number, y1: number): void {
    this.add(r, y0, r, y1);
  }

  /** A stone of the arch ring: its four corners in order in the plane of the wall, and how far it stands out. */
  wedge(c: [P2, P2, P2, P2], o0: number, o1: number): void {
    this.count++;
    const at = (i: number, o: number): Corner => {
      const [s, y] = c[i & 3] as P2;
      return [s, y, o];
    };
    // lifted out of the range where the wall shader lets snow settle: joints this narrow stay dark
    // the face looks away from the wall on either side of the bridge, so it is wound by that side
    const out: [Corner, Corner, Corner, Corner] =
      o1 > o0
        ? [at(1, o1), at(0, o1), at(3, o1), at(2, o1)]
        : [at(0, o1), at(1, o1), at(2, o1), at(3, o1)];
    this.face(out, 's', 40);
    for (let i = 0; i < 4; i++)
      this.face([at(i, o0), at(i + 1, o0), at(i + 1, o1), at(i, o1)], 's', 40);
  }

  done(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aEdge', new BufferAttribute(new Float32Array(this.edge), 4));
    g.setAttribute('aOwn', new BufferAttribute(new Float32Array(this.own), 1));
    normals(g);
    return g;
  }
}

/** What a mason adds to a plain arch: stepped piers, buttresses, imposts, voussoirs, a cornice on corbels. */
export function* dressing(site: Site): Job<{ rubble: BufferGeometry; dressed: BufferGeometry }> {
  const { length, span, pier, deep, spring, half, few } = site;
  const wall = new Blocks(site);
  const w = new Blocks(site);
  const r = random(77);
  /** from just inside the wall to `out` metres in front of it, on the side s */
  const off = (s: number, out: number): P2 =>
    s > 0 ? [half - 0.1, half + out] : [-half - out, -half + 0.1];
  for (let x = 0, n = 0; x > -length; x -= span + pier, n++) {
    yield;
    const [a, b, m] = [x - pier, x, x - pier / 2];
    const all = (k: number): Rect => [a - k, b + k, -half - k, half + k];
    // the pier spreads towards the rock in two steps, each with a course that throws off the water
    wall.add(all(1.1), deep, all(0.7), -44);
    wall.add(all(0.5), -44, all(0.22), -29);
    w.straight(all(0.38), -29.5, -28.9);
    // the impost the centring once stood on
    w.add(all(0.16), spring - 1.1, all(0.34), spring - 0.75);
    w.straight(all(0.34), spring - 0.75, spring - 0.1);
    for (const s of [-1, 1]) {
      wall.add([m - 1.35, m + 1.35, ...off(s, 2.1)], deep, [m - 1.1, m + 1.1, ...off(s, 0.8)], -18);
      w.add([m - 1.1, m + 1.1, ...off(s, 0.8)], -18, [m - 1.1, m + 1.1, ...off(s, 0.1)], -16.2);
      wall.straight([m - 1.5, m + 1.5, ...off(s, 0.3)], spring - 0.1, -1.62);
      if (n % 2) continue;
      // a refuge for the man who walks the line when the train comes
      w.add([m - 1.1, m + 1.1, ...off(s, 0.35)], -3, [m - 1.5, m + 1.5, ...off(s, 1.35)], -1.3);
      w.straight([m - 1.5, m + 1.5, ...off(s, 1.45)], -1.3, 0.66);
    }
    // voussoirs, long and short by turns, the keystone longest
    const c = x - pier - span / 2;
    const count = 37;
    for (let k = 0; k < count; k++) {
      const key = k === (count - 1) / 2;
      const long = span / 2 + (key ? 1.95 : k % 2 ? 1.05 : 1.4) + r() * 0.08;
      const out = (key ? 0.3 : 0.13) + r() * 0.05;
      const at = (t: number, R: number): P2 => [
        c + Math.cos((t / count) * Math.PI) * R,
        spring + Math.sin((t / count) * Math.PI) * R,
      ];
      for (const s of [-half, half])
        w.wedge(
          [
            at(k + 0.03, span / 2 - 0.05),
            at(k + 0.97, span / 2 - 0.05),
            at(k + 0.98, long),
            at(k + 0.02, long),
          ],
          s,
          s + Math.sign(s) * out,
        );
    }
  }
  // the parapet: a course of dressed blocks under a coping of long slabs that throw the water off
  for (let s = 0, n = 0; s > -length; n++) {
    if (n % 16 === 0) yield;
    const l = 1.15 + r() * 0.5;
    for (const q of [-2.55, 2.55]) {
      const [o, y] = [0.33 + r() * 0.02, 0.44 + r() * 0.03];
      w.add(
        [s - l + 0.02, s, q - o, q + o],
        y,
        [s - l + 0.03, s - 0.01, q - o + 0.06, q + o - 0.06],
        y + 0.2,
      );
    }
    s -= l;
  }
  for (let s = 0, n = 0; s > -length; n++) {
    if (n % 16 === 0) yield;
    const l = 1.7 + r() * 0.9;
    for (const q of [-2.55, 2.55]) {
      const o = 0.23 + r() * 0.025;
      w.straight([s - l + 0.035, s, q - o, q + o], -0.86, 0.46);
    }
    s -= l;
  }
  const step = few ? 1.6 : 1.15;
  for (let s = 0, n = 0; s > -length; s -= step, n++) {
    if (n % 16 === 0) yield;
    for (const q of [-1, 1]) {
      w.add([s - 0.44, s, ...off(q, 0.16)], -1.62, [s - 0.44, s, ...off(q, 0.42)], -1.2);
      w.straight([s - step, s, ...off(q, 0.52)], -1.2, -0.86);
    }
  }
  return { rubble: wall.done(), dressed: w.done() };
}

/** Snow lying on the parapet and on the cornice: thick, rounded, thinner where the wind gets at it, sagging over the edge. */
export function* drifts(site: Site): Job<BufferGeometry> {
  const { path, portal, half, length, few } = site;
  const pos: number[] = [];
  const idx: number[] = [];
  /** how much of the light from the carriage windows is hidden from a point: the outer cheek of a drift sees none */
  const shade: number[] = [];
  const p: Spot = { x: 0, z: 0, a: 0 };
  const hash = (n: number): number => Math.abs(Math.sin(n * 91.17) * 4375.85) % 1;
  const wave = (x: number, seed: number): number => {
    const i = Math.floor(x);
    const f = x - i;
    return hash(i + seed) + (hash(i + 1 + seed) - hash(i + seed)) * f * f * (3 - 2 * f);
  };
  const smooth = (a: number, b: number, x: number): number => {
    const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return k * k * (3 - 2 * k);
  };
  const ROUND = 7;
  for (const q of [-1, 1])
    for (const [o, y, wide, high] of [
      [2.55, 0.64, 0.3, 0.3],
      [half + 0.3, -0.86, 0.27, 0.17],
    ] as const) {
      const seed = q * 40 + o * 7;
      let row = 0;
      for (let s = 2; s > -length; s -= s > -170 ? (few ? 0.8 : 0.42) : 1.6, row++) {
        if (row % 12 === 0) yield;
        path.at(portal + s, p);
        // the wind through the gorge has swept some stones bare
        const bare = 0.62 * wave(s * 0.17, seed + 21) + 0.38 * wave(s * 0.83, seed + 27);
        const kept = o > 2.6 ? 0.35 + 0.65 * smooth(0.2, 0.42, bare) : smooth(0.3, 0.46, bare);
        const h = high * kept * (0.35 + 0.6 * wave(s * 0.21, seed) + 0.4 * wave(s * 1.1, seed + 9));
        const slump = [wave(s * 0.9, seed + 3), wave(s * 0.9, seed + 5)];
        for (let k = 0; k < ROUND; k++) {
          const t = (k / (ROUND - 1)) * Math.PI;
          const c = Math.cos(t);
          const hang = k === 0 || k === ROUND - 1 ? (slump[k ? 1 : 0] ?? 0) ** 3 : 0;
          const side =
            q * o +
            c * wide * (0.72 + 0.28 * kept) * (1 + 0.14 * wave(s * 2.3, seed + k) + 0.12 * hang);
          shade.push(o > 2.6 ? 1 : smooth(-0.5, 0.6, c * q));
          pos.push(
            p.x + Math.sin(p.a) * side,
            y + h * Math.sin(t) ** 0.55 - 0.02 - (1 - kept) * 0.09 - hang * kept * 0.3,
            p.z + Math.cos(p.a) * side,
          );
          if (!row || !k) continue;
          const v = pos.length / 3 - 1;
          idx.push(v, v - 1, v - ROUND, v - 1, v - ROUND - 1, v - ROUND);
        }
      }
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('aShade', new BufferAttribute(new Float32Array(shade), 1));
  g.setIndex(idx);
  normals(g);
  return g;
}

/** A forged handrail along both parapets. */
export function* railing(site: Site): Job<BufferGeometry> {
  const w = new Blocks(site);
  for (let s = 0, n = 0; s > -site.length; s -= 2.4, n++) {
    if (n % 8 === 0) yield;
    for (const q of [-2.55, 2.55]) {
      w.straight([s - 0.04, s + 0.04, q - 0.04, q + 0.04], 0.6, 1.7);
      for (const y of [1.15, 1.65]) w.straight([s - 2.4, s, q - 0.022, q + 0.022], y, y + 0.045);
    }
  }
  return w.done();
}

/** Meltwater freezes under the cornice, thickest over the piers where the drains come out. */
export function* icicles(site: Site): Job<BufferGeometry> {
  const { length, span, pier, half, few } = site;
  const w = new Blocks(site);
  const r = random(19);
  const bay = span + pier;
  let n = 0;
  for (let s = 0; s > -length; s -= few ? 0.5 : 0.27) {
    if (n++ % 24 === 0) yield;
    const from = Math.abs(((-s - pier / 2 + bay / 2) % bay) - bay / 2);
    const thick = 0.16 + 0.84 * Math.max(0, 1 - from / 5);
    for (const q of [-1, 1]) {
      if (r() > thick) continue;
      const o = q * (half + 0.3 + r() * 0.18);
      const l = (0.35 + 1.9 * r() * r()) * thick;
      const k = 0.03 + 0.035 * r();
      w.add([s, s + 0.006, o, o + 0.006], -1.2 - l, [s - k, s + k, o - k, o + k], -1.18);
    }
  }
  return w.done();
}
