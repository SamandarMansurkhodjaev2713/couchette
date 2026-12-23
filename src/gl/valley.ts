import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type IUniform,
  type Material,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { NOISE } from './glsl';
import { random } from './passing';
import { lettering, Path } from './path';
import { Consist, POOL_HEAD, type TrainParts } from './train';

export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const clamp = (x: number, a = 0, b = 1): number => Math.min(b, Math.max(a, x));
export const step3 = (a: number, b: number, x: number): number => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

/** Smooth value noise for building terrain on the processor. */
export function noiseField(seed: number): (x: number, y: number) => number {
  const r = random(seed);
  const t = new Float32Array(65536);
  for (let i = 0; i < t.length; i++) t[i] = r() * 2 - 1;
  const g = (x: number, y: number): number => t[((x & 255) << 8) | (y & 255)] ?? 0;
  return (x, y) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    let u = x - i;
    let v = y - j;
    u = u * u * u * (u * (u * 6 - 15) + 10);
    v = v * v * v * (v * (v * 6 - 15) + 10);
    return lerp(lerp(g(i, j), g(i + 1, j), u), lerp(g(i, j + 1), g(i + 1, j + 1), u), v);
  };
}

/** Lambert ground with grain, slope-dependent rock and the light that the train throws on it. */
export function snowMaterial(
  shared: Record<string, IUniform>,
  rocky: boolean,
): MeshLambertMaterial {
  const m = new MeshLambertMaterial({ color: '#ccdcdc' });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPool;varying vec3 vNw;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPool=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;',
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vNw;${NOISE}${POOL_HEAD}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float gr=n2(vPool.xz*.9)*.5+n2(vPool.xz*.17)*.5;diffuseColor.rgb*=.84+.28*gr;
         ${
           rocky
             ? `float st=1.-normalize(vNw).y;float rn=fbm(vPool.xy*.055+vPool.z*.04)+.5*fbm(vPool.zy*.21)-.25;
         float rk=smoothstep(.20,.42,st+(rn-.5)*.62);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.118,.112)*(.45+1.3*rn),rk);`
             : ''
         }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight+=diffuseColor.rgb*pools(vPool);\n#include <opaque_fragment>`,
      );
  };
  return m;
}

export function ribbon(
  path: Path,
  a: number,
  b: number,
  y: number,
  drop: number,
  step = 1,
): BufferGeometry {
  const n = Math.ceil(path.length / step);
  const v = new Float32Array((n + 1) * 12);
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = path.at((path.length * i) / n);
    const nx = Math.sin(p.a);
    const nz = Math.cos(p.a);
    const w = drop ? 1.6 : 0;
    [
      [a - w, y - drop],
      [a, y],
      [b, y],
      [b + w, y - drop],
    ].forEach(([o = 0, h = 0], k) => v.set([p.x + nx * o, h, p.z + nz * o], (i * 4 + k) * 3));
    if (i < n)
      for (let k = 0; k < 3; k++)
        idx.push(i * 4 + k, i * 4 + k + 1, i * 4 + k + 5, i * 4 + k, i * 4 + k + 5, i * 4 + k + 4);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Ballast, two rails and sleepers for any line. */
export function track(paths: Path[], y: number, shared: Record<string, IUniform>): Group {
  const g = new Group();
  const bed = new MeshLambertMaterial({ color: '#0d1213' });
  const steel = new MeshLambertMaterial({ color: '#9fb4b6' });
  const wood = new MeshLambertMaterial({ color: '#17130f' });
  const lit = (m: MeshLambertMaterial): void => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPool;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvec4 pw=vec4(position,1.);\n#ifdef USE_INSTANCING\npw=instanceMatrix*pw;\n#endif\nvPool=(modelMatrix*pw).xyz;',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${POOL_HEAD}`)
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*pools(vPool)*1.4;\n#include <opaque_fragment>',
        );
    };
  };
  [bed, steel, wood].forEach(lit);
  let count = 0;
  for (const p of paths) {
    const b = new Mesh(ribbon(p, -2.7, 2.7, y - 0.3, 0.9, 3), bed);
    b.receiveShadow = true;
    g.add(b);
    for (const s of [-1, 1])
      g.add(new Mesh(ribbon(p, s * 0.79 - 0.09, s * 0.79 + 0.09, y, 0, 3), steel));
    count += Math.floor(p.length / 1.2);
  }
  const tie = new BufferGeometry();
  tie.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array([-0.16, 0, -1.3, 0.16, 0, -1.3, 0.16, 0, 1.3, -0.16, 0, 1.3]),
      3,
    ),
  );
  tie.setAttribute(
    'normal',
    new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3),
  );
  tie.setIndex([0, 2, 1, 0, 3, 2]);
  const ties = new InstancedMesh(tie, wood, count);
  const m = new Matrix4();
  let i = 0;
  for (const p of paths)
    for (let k = 0; k < Math.floor(p.length / 1.2); k++) {
      const q = p.at(k * 1.2);
      ties.setMatrixAt(i++, m.makeRotationY(q.a).setPosition(q.x, y - 0.14, q.z));
    }
  ties.frustumCulled = false;
  g.add(ties);
  return g;
}

function conifer(): BufferGeometry {
  const v: number[] = [];
  const col: number[] = [];
  const dark = new Color('#12241c');
  const snow = new Color('#c2d2d2');
  const seg = 9;
  for (let k = 0; k < 6; k++) {
    const z0 = 0.1 + k * 0.145;
    const r = 0.25 * (1 - k * 0.145);
    const pt = (j: number): [number, number, number] => {
      const a = (j / seg) * 6.283 + k * 0.6;
      const rr = r * (1 + 0.2 * (((j * 7 + k * 3) % 3) - 1));
      return [Math.cos(a) * rr, z0 + 0.035 * ((j + k) % 2), Math.sin(a) * rr];
    };
    for (let j = 0; j < seg; j++) {
      const a = pt(j);
      const b = pt((j + 1) % seg);
      const top: [number, number, number] = [0, z0 + 0.29, 0];
      // the snow lies on the upper half of a tier, the skirt stays dark
      const mid = (p: [number, number, number], h: number): [number, number, number] => [
        p[0] * (1 - h),
        p[1] + (top[1] - p[1]) * h,
        p[2] * (1 - h),
      ];
      const h = 0.3 + 0.25 * ((j * 5 + k * 2) % 4 === 0 ? 1 : 0);
      const [a2, b2] = [mid(a, h), mid(b, h)];
      v.push(...a, ...b2, ...b, ...a, ...a2, ...b2, ...a2, ...top, ...b2);
      for (let q = 0; q < 9; q++) {
        const c = q < 6 ? dark : snow;
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.computeVertexNormals();
  return g;
}

/** Snow village houses: walls, a thick white roof, windows that are lit. */
function hut(windows: boolean): BufferGeometry {
  const v: number[] = [];
  const c: number[] = [];
  const tri = (p: number[][], col: Color): void => {
    if (windows === (col === lit)) p.forEach((q) => (v.push(...q), c.push(col.r, col.g, col.b)));
  };
  const quad = (a: number[], b: number[], d: number[], e: number[], col: Color): void =>
    tri([a, b, d, a, d, e], col);
  const wall = new Color('#4a3529');
  const snow = new Color('#d3dfdf');
  const lit = new Color(5, 2.9, 1.45);
  const [w, d, h, r] = [5, 6.5, 5.2, 3];
  quad([-w, 0, d], [w, 0, d], [w, h, d], [-w, h, d], wall);
  quad([w, 0, -d], [-w, 0, -d], [-w, h, -d], [w, h, -d], wall);
  quad([w, 0, d], [w, 0, -d], [w, h, -d], [w, h, d], wall);
  quad([-w, 0, -d], [-w, 0, d], [-w, h, d], [-w, h, -d], wall);
  tri(
    [
      [-w, h, d],
      [w, h, d],
      [0, h + r, d],
    ],
    wall,
  );
  tri(
    [
      [w, h, -d],
      [-w, h, -d],
      [0, h + r, -d],
    ],
    wall,
  );
  const [ow, od, t] = [w + 1.2, d + 1.2, 0.7];
  quad([-ow, h - 0.7, od], [0, h + r, od], [0, h + r, -od], [-ow, h - 0.7, -od], snow);
  quad([0, h + r, od], [ow, h - 0.7, od], [ow, h - 0.7, -od], [0, h + r, -od], snow);
  quad(
    [-ow, h - 0.7 + t, od],
    [0, h + r + t, od],
    [0, h + r + t, -od],
    [-ow, h - 0.7 + t, -od],
    snow,
  );
  quad(
    [0, h + r + t, od],
    [ow, h - 0.7 + t, od],
    [ow, h - 0.7 + t, -od],
    [0, h + r + t, -od],
    snow,
  );
  for (const s of [-1, 1])
    for (const y of [1.2, 3.6])
      for (const x of [-3, 0, 3]) {
        if ((x + y * 5 + s) % 4 > 2.4) continue;
        const z = s * (d + 0.06);
        quad(
          [x - 0.65 * s, y, z],
          [x + 0.65 * s, y, z],
          [x + 0.65 * s, y + 1.4, z],
          [x - 0.65 * s, y + 1.4, z],
          lit,
        );
        quad(
          [s * (w + 0.06), y, -x * s * 1.4 + 0.65 * s],
          [s * (w + 0.06), y, -x * s * 1.4 - 0.65 * s],
          [s * (w + 0.06), y + 1.4, -x * s * 1.4 - 0.65 * s],
          [s * (w + 0.06), y + 1.4, -x * s * 1.4 + 0.65 * s],
          lit,
        );
      }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(c), 3));
  g.computeVertexNormals();
  return g;
}

/** Warm light lying on the snow round a house. */
const halo = (): ShaderMaterial =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: AdditiveBlending,
    vertexShader:
      'varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 v;void main(){float r=length(v)*2.;gl_FragColor=vec4(vec3(1.,.58,.30)*(.16*pow(max(0.,1.-r),2.2)),1.);}',
  });

export interface OutsideUniforms extends Record<string, IUniform> {
  uCars: IUniform;
  uHeadP: IUniform<Vector3>;
  uHeadD: IUniform<Vector2>;
  uGlow: IUniform<number>;
  uCarY: IUniform<number>;
}

export function outsideUniforms(train: Consist, y: number): OutsideUniforms {
  return {
    uCars: { value: train.spots },
    uHeadP: { value: new Vector3() },
    uHeadD: { value: new Vector2(1, 0) },
    uGlow: { value: 0.9 },
    uCarY: { value: y },
  };
}

const UNIT = 122;

/** 21:04. A snowed-in valley where the line itself writes the name. */
export class Valley {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 4, 9000);
  readonly train: Consist;
  private readonly lines: Path[];
  private readonly moon = new DirectionalLight('#d6efea', 2.1);
  private readonly u: OutsideUniforms;
  private readonly tall: boolean;
  private readonly speeds: Float32Array;
  /** front of the engine along the current line, metres */
  s = 0;
  v = 0;
  private row = 0;
  private readonly look = new Vector3();

  constructor(parts: TrainParts, env: Texture, tall: boolean, few: boolean) {
    this.tall = tall;
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.5;
    const word = tall
      ? lettering(['cou', 'che', 'tte'], 2.55, UNIT)
      : lettering(['couchette'], 0, UNIT);
    const flip = (p: [number, number][]): Path => new Path(p.map(([x, y]) => [x, -y] as const));
    this.lines = word.mains.map(flip);
    const spurs = word.spurs.map(flip);
    const all = [...this.lines, ...spurs];
    this.train = new Consist(parts, false);
    this.scene.add(this.train.group);
    this.u = outsideUniforms(this.train, 1.6);

    const ex: [number, number] = tall ? [520, 980] : [1180, 760];
    const cell = few ? 9 : 7;
    const nx = Math.round((ex[0] * 2) / cell);
    const nz = Math.round((ex[1] * 2) / cell);
    // distance to the nearest rail, by a two-pass sweep over the grid
    const D = new Float32Array((nx + 1) * (nz + 1)).fill(1e4);
    for (const p of all)
      for (let s = 0; s < p.length; s += 4) {
        const q = p.at(s);
        const i = Math.round((q.x + ex[0]) / cell);
        const j = Math.round((q.z + ex[1]) / cell);
        if (i >= 0 && i <= nx && j >= 0 && j <= nz) D[j * (nx + 1) + i] = 0;
      }
    const relax = (i: number, j: number, di: number, dj: number, w: number): void => {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || a > nx || b < 0 || b > nz) return;
      const k = j * (nx + 1) + i;
      D[k] = Math.min(D[k] ?? 0, (D[b * (nx + 1) + a] ?? 0) + w * cell);
    };
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        relax(i, j, -1, 0, 1);
        relax(i, j, 0, -1, 1);
        relax(i, j, -1, -1, 1.414);
        relax(i, j, 1, -1, 1.414);
      }
    for (let j = nz; j >= 0; j--)
      for (let i = nx; i >= 0; i--) {
        relax(i, j, 1, 0, 1);
        relax(i, j, 0, 1, 1);
        relax(i, j, 1, 1, 1.414);
        relax(i, j, -1, 1, 1.414);
      }
    const dist = (x: number, z: number): number =>
      D[Math.round((z + ex[1]) / cell) * (nx + 1) + Math.round((x + ex[0]) / cell)] ?? 1e4;
    const n = noiseField(tall ? 7 : 4);
    const height = (x: number, z: number): number => {
      const d = dist(x, z);
      const k = step3(16, 120, d);
      const e =
        Math.max(0, Math.abs(z) / ex[1] - 0.5) * 1.7 +
        Math.max(0, Math.abs(x) / ex[0] - 0.72) * 1.5;
      const h =
        (n(x * 0.004, z * 0.004) * 1.1 + n(x * 0.013, z * 0.013) * 0.4 + 0.55) * 26 +
        e * 210 * (0.7 + n(x * 0.0028 + 5, z * 0.0028)) +
        n(x * 0.045, z * 0.045) * 3.2 +
        n(x * 0.11, z * 0.11) * 1.1;
      return Math.max(-6, h) * k;
    };
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
    const idx: number[] = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = i * cell - ex[0];
        const z = j * cell - ex[1];
        pos.set([x, height(x, z), z], (j * (nx + 1) + i) * 3);
        if (i < nx && j < nz) {
          const a = j * (nx + 1) + i;
          idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
        }
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const ground = new Mesh(g, snowMaterial(this.u, false));
    ground.receiveShadow = ground.castShadow = true;
    this.scene.add(ground, track(all, 1.6, this.u));

    const r = random(tall ? 71 : 41);
    const goal = few ? 1500 : 3400;
    const lam = new MeshLambertMaterial({ vertexColors: true });
    lam.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPool;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPool=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${POOL_HEAD}`)
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*pools(vPool)*.7;\n#include <opaque_fragment>',
        );
    };
    const wood = new InstancedMesh(conifer(), lam, goal);
    const m = new Matrix4();
    const up = new Vector3(0, 1, 0);
    let k = 0;
    for (let tries = 0; k < goal && tries < 90000; tries++) {
      const x = (r() * 2 - 1) * ex[0] * 0.98;
      const z = (r() * 2 - 1) * ex[1] * 0.98;
      const f =
        n(x * 0.0037 + 9, z * 0.0037) +
        0.5 * n(x * 0.01, z * 0.01 + 4) +
        0.75 * Math.max(0, Math.abs(z) / ex[1] - 0.36) +
        0.12;
      if (f < 0.08 + r() * 0.42 || dist(x, z) < 20) continue;
      const s = 17 + r() * 17;
      wood.setMatrixAt(
        k++,
        m.compose(
          new Vector3(x, height(x, z) - 0.6, z),
          new Quaternion().setFromAxisAngle(up, r() * 6.28),
          new Vector3(s * 1.05, s * (0.95 + r() * 0.35), s * 1.05),
        ),
      );
    }
    wood.count = k;
    wood.castShadow = true;
    wood.frustumCulled = false;
    this.scene.add(wood);
    const homes = new InstancedMesh(
      hut(false),
      new MeshLambertMaterial({ vertexColors: true }),
      44,
    );
    const panes = new InstancedMesh(hut(true), new MeshBasicMaterial({ vertexColors: true }), 44);
    const glow = new InstancedMesh(new PlaneGeometry(64, 64).rotateX(-Math.PI / 2), halo(), 44);
    const at: [number, number][] = [];
    k = 0;
    for (let tries = 0; k < 44 && tries < 9000; tries++) {
      const near = k < 26;
      const x = near ? (tall ? 60 : 420) + (r() - 0.5) * 420 : (r() * 2 - 1) * ex[0] * 0.8;
      const z = near ? (tall ? 60 : 215) + (r() - 0.5) * 240 : (r() * 2 - 1) * ex[1] * 0.7;
      if (dist(x, z) < 30 || at.some(([a, b]) => Math.hypot(a - x, b - z) < 24)) continue;
      at.push([x, z]);
      m.compose(
        new Vector3(x, height(x, z) - 0.8, z),
        new Quaternion().setFromAxisAngle(up, (r() < 0.5 ? 0 : 1.57) + r() * 0.4),
        new Vector3(1, 1, 1).multiplyScalar(1.05 + r() * 0.5),
      );
      homes.setMatrixAt(k, m);
      panes.setMatrixAt(k, m);
      glow.setMatrixAt(k++, m.setPosition(x, height(x, z) + 4, z));
    }
    homes.castShadow = true;
    for (const h of [homes, panes, glow]) {
      h.count = k;
      h.frustumCulled = false;
      this.scene.add(h);
    }

    this.scene.add(new HemisphereLight('#3f7d86', '#0f2a2e', 0.34), this.moon, this.moon.target);
    this.moon.position.set(-980, 520, -560);
    this.moon.castShadow = true;
    const c = this.moon.shadow.camera;
    [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-1300, 1300, 1000, -1000, 10, 3200];
    this.moon.shadow.mapSize.set(few ? 1920 : 3072, few ? 1480 : 2364);
    this.moon.shadow.normalBias = 2.5;
    this.moon.shadow.autoUpdate = false;
    this.moon.shadow.needsUpdate = true;
    // Speed limit of a curve: v = sqrt(a·r) with 1.1 m/s² sideways; brakes and motors blend the steps.
    const line = this.lines[0] as Path;
    this.speeds = new Float32Array(Math.ceil(line.length / 4) + 1);
    for (let i = 0; i < this.speeds.length; i++) {
      const a = line.at(i * 4 - 8);
      const b = line.at(i * 4 + 8);
      const turn = Math.abs(Math.atan2(Math.sin(b.a - a.a), Math.cos(b.a - a.a))) / 16;
      this.speeds[i] = Math.min(17, Math.sqrt(1.1 / Math.max(turn, 0.0012)));
    }
    for (let i = this.speeds.length - 2; i >= 0; i--)
      this.speeds[i] = Math.min(
        this.speeds[i] ?? 9,
        Math.sqrt((this.speeds[i + 1] ?? 9) ** 2 + 2 * 0.35 * 4),
      );
    this.s = tall ? 640 : 1010;
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** intro 0..1 pulls back from the engine; dive 0..1 goes down to a lit window. */
  update(dt: number, intro: number, dive: number, still: boolean): void {
    const line = this.lines[this.row] ?? (this.lines[0] as Path);
    const limit = this.tall ? 11 : (this.speeds[Math.max(0, Math.round((this.s - 60) / 4))] ?? 10);
    if (!still) {
      this.v += clamp(limit - this.v, -0.6 * dt, 0.45 * dt);
      this.s += this.v * dt;
      if (this.s > line.length + Consist.length) {
        this.s = 0;
        this.row = (this.row + 1) % this.lines.length;
      }
    }
    this.train.place(line, this.s, 1.6);
    const h = this.train.head;
    this.u.uHeadP.value.set(h.x, 2.6, h.z);
    this.u.uHeadD.value.set(Math.cos(h.a), -Math.sin(h.a));

    const cam = this.camera;
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const span = this.tall ? [545, 1240] : [1345, 640];
    const D = Math.max(
      (span[0] ?? 0) / (2 * half * cam.aspect),
      (span[1] ?? 0) / (2 * half * (this.tall ? 0.94 : 1.0)),
    );
    const car = this.train.spots[2] ?? this.train.spots[0];
    const near = 1 - intro;
    // Distance shrinks by a constant factor per unit of time, so the approach feels even.
    const e = Math.max(near, dive);
    const target =
      near > dive ? new Vector3(h.x, 5, h.z) : new Vector3(car?.x ?? 0, 3, car?.y ?? 0);
    const reach = near > dive ? 58 : 30;
    const dist = Math.exp(lerp(Math.log(D), Math.log(reach), e));
    const glide = 1 - dist / D;
    this.look.set(
      lerp(0, target.x, glide),
      lerp(0, target.y, glide),
      lerp(this.tall ? 100 : 62, target.z, glide),
    );
    const pitch = lerp(this.tall ? 1.16 : 0.92, near > dive ? 0.22 : 0.13, step3(0.35, 1, e));
    const yaw = near > dive ? -0.85 * step3(0.2, 1, e) : 0.25 * step3(0.4, 1, e);
    cam.position.set(
      this.look.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      this.look.y + Math.sin(pitch) * dist,
      this.look.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    cam.lookAt(this.look);
  }

  dispose(): void {
    this.train.dispose();
    this.moon.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      (o.material as Material).dispose();
    });
  }
}
