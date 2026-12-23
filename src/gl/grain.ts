import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  RGFormat,
} from 'three';
import { random } from './passing';
import type { Job } from './slices';

const SIZE = 512;
const CELLS = 16;

/**
 * Four octaves of noise (red) and a single one (green) that repeat every sixteen units, drawn once.
 * The rock of the pass asks for noise ten times per pixel; reading it costs a tenth of computing it,
 * and what is far away comes ready blurred.
 */
export function* grain(): Job<DataTexture> {
  const r = random(19);
  const lattice = new Float32Array(65536).map(() => r());
  const smooth = (t: number): number => t * t * (3 - 2 * t);
  /** Value noise whose lattice wraps after `n` cells. */
  const noise = (x: number, y: number, n: number, seed: number): number => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [smooth(x - i), smooth(y - j)];
    const at = (a: number, b: number): number =>
      lattice[((((b % n) << 8) | (a % n)) + seed) & 65535] ?? 0;
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * u;
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * u;
    return top + (low - top) * v;
  };
  const data = new Uint8Array(SIZE * SIZE * 2);
  for (let y = 0; y < SIZE; y++) {
    if (y % 8 === 0) yield;
    for (let x = 0; x < SIZE; x++) {
      const [px, py] = [(x / SIZE) * CELLS, (y / SIZE) * CELLS];
      let sum = 0;
      for (let o = 0, a = 0.5, f = 1; o < 4; o++, a *= 0.5, f *= 2)
        sum += a * noise(px * f, py * f, CELLS * f, 7919 * (o + 1));
      const q = (y * SIZE + x) * 2;
      data[q] = Math.round(sum * 255);
      data[q + 1] = Math.round(noise(px, py, CELLS, 4001) * 255);
    }
  }
  const t = new DataTexture(data, SIZE, SIZE, RGFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
