import { BufferAttribute, type BufferGeometry } from 'three';

const add = (n: Float32Array, k: number, x: number, y: number, z: number): void => {
  n[k] = (n[k] as number) + x;
  n[k + 1] = (n[k + 1] as number) + y;
  n[k + 2] = (n[k + 2] as number) + z;
};

/**
 * Smooth normals weighted by area, the same as computeVertexNormals() in three.js. That one makes its
 * way through vector objects and takes a whole frame of a phone for a railway line; this one works on
 * the arrays themselves.
 */
export function normals(g: BufferGeometry): void {
  const p = g.getAttribute('position').array as Float32Array;
  const idx = g.index?.array;
  const n = new Float32Array(p.length);
  const count = idx ? idx.length : p.length / 3;
  for (let i = 0; i < count; i += 3) {
    const a = (idx ? (idx[i] as number) : i) * 3;
    const b = (idx ? (idx[i + 1] as number) : i + 1) * 3;
    const c = (idx ? (idx[i + 2] as number) : i + 2) * 3;
    const bx = p[b] as number;
    const by = p[b + 1] as number;
    const bz = p[b + 2] as number;
    const ux = (p[c] as number) - bx;
    const uy = (p[c + 1] as number) - by;
    const uz = (p[c + 2] as number) - bz;
    const vx = (p[a] as number) - bx;
    const vy = (p[a + 1] as number) - by;
    const vz = (p[a + 2] as number) - bz;
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    add(n, a, x, y, z);
    add(n, b, x, y, z);
    add(n, c, x, y, z);
  }
  for (let i = 0; i < n.length; i += 3) {
    const x = n[i] as number;
    const y = n[i + 1] as number;
    const z = n[i + 2] as number;
    const l = Math.sqrt(x * x + y * y + z * z) || 1;
    n[i] = x / l;
    n[i + 1] = y / l;
    n[i + 2] = z / l;
  }
  g.setAttribute('normal', new BufferAttribute(n, 3));
}
