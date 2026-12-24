import { BufferAttribute, BufferGeometry, Color } from 'three';
import { normals } from './normals';
import { random } from './passing';

/**
 * A spruce grown branch by branch, for the few trees the camera passes closely. Every branch is a
 * bent, tapering blade that hangs under its load; snow lies along its spine, the sides stay dark.
 * One metre high: the instance gives it its size.
 */
export function spruce(whorls: number, seed: number, segs = 3, bushy = 1): BufferGeometry {
  const r = random(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const dark = new Color('#0e2018');
  const green = new Color('#1d3a2c');
  const snow = new Color('#c9d8d9');
  const c = new Color();
  const put = (x: number, y: number, z: number, white: number, light: number): number => {
    pos.push(x, y, z);
    c.copy(dark).lerp(green, light).lerp(snow, white);
    col.push(c.r, c.g, c.b);
    return pos.length / 3 - 1;
  };
  for (let w = 0; w < whorls; w++) {
    const h = 0.05 + 0.93 * (w / whorls) ** 0.92;
    const reach = 0.2 * (1 - h) ** 0.82 + 0.008;
    const n = Math.max(4, Math.round((5 + 9 * (1 - h)) * bushy));
    const start = r() * 6.283;
    for (let b = 0; b < n; b++) {
      const a = start + ((b + (r() - 0.5) * 0.7) * 6.283) / n;
      const long = reach * (0.62 + r() * 0.62);
      const wide = Math.min(0.045 / bushy, long * (segs === 1 ? 0.62 : 0.36)) * (0.8 + r() * 0.4);
      const [dx, dz] = [Math.cos(a), Math.sin(a)];
      const load = 0.35 + r() * 0.65;
      const rise = 0.1 + r() * 0.12;
      let prev: number[] | null = null;
      for (let k = 0; k <= segs; k++) {
        const u = k / segs;
        const x = long * u;
        // the branch leaves the trunk upwards, bends under the snow and lifts its tip again
        const y = h + long * (rise * u - 0.62 * u * u + 0.22 * Math.max(0, u - 0.66));
        const half =
          wide * (segs === 1 ? 0.8 - 0.35 * u : k === segs ? 0.12 : 0.35 + 0.9 * u * (1.25 - u));
        const fall = half * (0.75 + r() * 0.3);
        const white = load * (k === 0 ? 0.25 : 0.95);
        const row = [
          put(dx * x - dz * half, y - fall, dz * x + dx * half, white * 0.16 * r(), 0.25 + 0.5 * u),
          put(dx * x, y, dz * x, white, 0.8),
          put(dx * x + dz * half, y - fall, dz * x - dx * half, white * 0.16 * r(), 0.25 + 0.5 * u),
        ];
        if (prev)
          for (let q = 0; q < 2; q++) {
            const [p0 = 0, p1 = 0] = [prev[q], prev[q + 1]];
            const [n0 = 0, n1 = 0] = [row[q], row[q + 1]];
            idx.push(p0, n0, n1, p0, n1, p1);
          }
        prev = row;
      }
    }
  }
  // the shade between the branches, so that no sky shows through the middle of the tree
  for (let k = 0; k < 6; k++) {
    const [a, b] = [(k / 6) * 6.283, ((k + 1) / 6) * 6.283];
    idx.push(
      put(Math.cos(a) * 0.075, 0.07, Math.sin(a) * 0.075, 0, 0.1),
      put(0, 0.96, 0, 0, 0.1),
      put(Math.cos(b) * 0.075, 0.07, Math.sin(b) * 0.075, 0, 0.1),
    );
  }
  // a bare foot of the trunk
  for (let k = 0; k < 5; k++) {
    const [a, b] = [(k / 5) * 6.283, ((k + 1) / 5) * 6.283];
    const q = [a, b].flatMap((t) => [
      put(Math.cos(t) * 0.011, -0.03, Math.sin(t) * 0.011, 0, 0),
      put(Math.cos(t) * 0.009, 0.16, Math.sin(t) * 0.009, 0, 0),
    ]) as [number, number, number, number];
    idx.push(q[0], q[1], q[3], q[0], q[3], q[2]);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setIndex(idx);
  normals(g);
  return g;
}
