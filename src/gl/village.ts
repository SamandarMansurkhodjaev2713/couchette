import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Points,
  RGFormat,
  ShaderMaterial,
  Vector2,
  type IUniform,
} from 'three';
import { NOISE } from './glsl';
import { normals } from './normals';
import { random } from './passing';
import { Path, smooth } from './path';
import type { Job } from './slices';
import { POOL_HEAD } from './train';

type Point = readonly [number, number];
interface Road {
  way: Point[];
  /** half the width of what the plough has cleared, metres */
  half: number;
  /** metres between two street lamps */
  lamps?: number;
  /** houses stand on both sides between these two metres of the road's own length */
  homes?: Point;
}
interface Plan {
  roads: Road[];
  farms: Point[];
  church: readonly [number, number, number];
  station: Point;
}

// A village in the Alps has a reason for every house: the street, the church square, the station.
// Whatever stands alone is a farm, and a lane leads to it.
const WIDE: Plan = {
  roads: [
    {
      way: [
        [900, 300],
        [760, 268],
        [640, 240],
        [540, 222],
        [440, 203],
        [350, 186],
        [250, 178],
        [140, 190],
        [20, 222],
        [-120, 268],
        [-280, 320],
        [-460, 372],
        [-760, 440],
      ],
      half: 3.4,
      lamps: 36,
      homes: [150, 880],
    },
    {
      way: [
        [448, 204],
        [484, 244],
        [497, 292],
        [472, 334],
        [414, 350],
        [336, 366],
        [262, 398],
        [170, 402],
      ],
      half: 2.5,
      lamps: 46,
      homes: [20, 250],
    },
    {
      way: [
        [350, 186],
        [330, 226],
        [348, 270],
        [398, 296],
        [444, 292],
        [497, 292],
      ],
      half: 2.2,
      lamps: 44,
      homes: [20, 170],
    },
    {
      way: [
        [214, 181],
        [222, 220],
        [262, 252],
        [330, 246],
      ],
      half: 2.2,
      lamps: 50,
      homes: [20, 150],
    },
    {
      way: [
        [474, 108],
        [470, 150],
        [452, 203],
      ],
      half: 3,
      lamps: 30,
      homes: [34, 80],
    },
    {
      way: [
        [540, 222],
        [598, 176],
        [628, 118],
        [640, 60],
        [652, -30],
        [636, -120],
        [580, -190],
        [500, -232],
        [400, -262],
        [300, -296],
        [120, -262],
        [0, -244],
        [-130, -236],
        [-260, -216],
        [-380, -226],
        [-470, -264],
        [-530, -340],
        [-640, -430],
      ],
      half: 2.6,
      homes: [22, 95],
    },
    // the farm on the hill is the light behind the engine in the very first picture
    {
      way: [
        [-466, -262],
        [-458, -210],
        [-446, -156],
      ],
      half: 2,
    },
    {
      way: [
        [-262, -216],
        [-290, -290],
        [-300, -352],
      ],
      half: 2,
    },
  ],
  farms: [
    [-436, -130],
    [-296, -374],
    [506, -262],
    [286, -322],
    [-8, -268],
    [-250, -240],
    [-498, -276],
    [-96, 286],
    [176, 420],
  ],
  church: [410, 242, 0.42],
  station: [474, 87],
};
const TALL: Plan = {
  roads: [
    {
      way: [
        [-520, 214],
        [-400, 190],
        [-290, 166],
        [-180, 140],
        [-60, 131],
        [70, 136],
        [170, 152],
        [290, 130],
        [430, 90],
        [520, 70],
      ],
      half: 3.2,
      lamps: 34,
      homes: [170, 830],
    },
    {
      way: [
        [166, 152],
        [188, 200],
        [214, 252],
        [204, 318],
      ],
      half: 2.4,
      lamps: 42,
      homes: [22, 150],
    },
    {
      way: [
        [46, 106],
        [48, 133],
      ],
      half: 3.4,
    },
    {
      way: [
        [-520, -520],
        [-300, -452],
        [-120, -442],
        [40, -420],
        [200, -446],
        [420, -520],
        [520, -560],
      ],
      half: 2.6,
    },
    {
      way: [
        [520, -190],
        [360, -168],
        [240, -132],
        [204, -110],
      ],
      half: 2.2,
    },
    {
      way: [
        [-520, 600],
        [-300, 520],
        [-120, 476],
        [60, 486],
        [240, 540],
        [520, 600],
      ],
      half: 2.6,
      lamps: 60,
      homes: [330, 620],
    },
  ],
  farms: [
    [-214, -474],
    [86, -446],
    [262, -486],
    [190, -132],
    [-168, 500],
  ],
  church: [150, 196, 0.35],
  station: [46, 88],
};

const PLASTER = new Color('#8f887c');
const TIMBER = new Color('#46301f');
const DARK = new Color('#1c1712');
const SNOW = new Color('#d3dfdf');
const STONE = new Color('#6d6f6b');
const SLATE = new Color('#39464a');
const GLASS = new Color('#0b1416');

/** Cuts boards in the coordinates of one house and nails them to the valley. */
class Joiner {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  private readonly lit: number[] = [];
  private place = [0, 0, 0, 1, 0];

  stand(x: number, y: number, z: number, a: number): void {
    this.place = [x, y, z, Math.cos(a), Math.sin(a)];
  }
  /** Where a point of the house lies in the valley. */
  spot(x: number, y: number, z: number): [number, number, number] {
    const [px = 0, py = 0, pz = 0, c = 1, s = 0] = this.place;
    return [px + x * c + z * s, py + y, pz - x * s + z * c];
  }
  /** `flood` is light thrown on the wall from below, where somebody wants it to be seen at night. */
  tri(a: number[], b: number[], c: number[], col: Color, k = 1, flood = 0): void {
    for (const [x = 0, y = 0, z = 0] of [a, b, c]) {
      this.pos.push(...this.spot(x, y, z));
      this.col.push(col.r * k, col.g * k, col.b * k);
      this.lit.push(y, flood * Math.exp(-Math.max(0, y) * 0.075));
    }
  }
  quad(a: number[], b: number[], c: number[], d: number[], col: Color, k = 1, flood = 0): void {
    this.tri(a, b, c, col, k, flood);
    this.tri(a, c, d, col, k, flood);
  }
  /** A box between two corners, without its floor. */
  box(a: Vec3, b: Vec3, col: Color, top = col, flood = 0): void {
    const [x0, y0, z0] = a;
    const [x1, y1, z1] = b;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, 1, flood);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], col, 1, flood);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], col, 1, flood);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col, 1, flood);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, 1, 0);
  }
  /** A gabled roof along z: boards that reach over the walls, and half a metre of snow on them. */
  roof(w: number, d: number, eave: number, rise: number, over: number, snow: number): void {
    const [ox, oz] = [w + over, d + over];
    const low = eave - (rise / w) * over;
    const top = eave + rise;
    for (const s of [-1, 1]) {
      const e = (up: number, z: number): Vec3 => [s * ox, low + up, z * oz];
      const r = (up: number, z: number): Vec3 => [0, top + up, z * oz];
      this.quad(e(0, -1), e(0, 1), r(0, 1), r(0, -1), DARK);
      this.quad(e(snow, 1), e(snow, -1), r(snow, -1), r(snow, 1), SNOW);
      // the edge of the snow, in its own shade
      this.quad(e(0, 1), e(0, -1), e(snow, -1), e(snow, 1), SNOW, 0.8);
      for (const z of [-1, 1]) this.quad(r(0, z), e(0, z), e(snow, z), r(snow, z), SNOW, 0.8);
    }
  }
  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('aLit', new BufferAttribute(new Float32Array(this.lit), 2));
    normals(g);
    return g;
  }
}
type Vec3 = [number, number, number];

/** Reads the map of roads and lamps under any piece of the valley. */
export const TOWN = /* glsl */ `
uniform sampler2D uTown;uniform vec2 uTownS;
vec2 town(vec2 p){vec2 t=texture2D(uTown,p*uTownS+.5).rg;return vec2((t.r-.5)*16.,t.g*t.g*4.);}
const vec3 SODIUM=vec3(1.,.56,.25);
`;

/** Ploughed roads: hard grey snow with ruts, a bank on either side, and the light of the lamps on it. */
export const ROAD_COLOR = /* glsl */ `
 vec2 tw=town(vPool.xz);float rfw=clamp(fwidth(vPool.x)+fwidth(vPool.z),.02,4.);
 float worn=tw.x+.9*(n2(vPool.xz*.55)-.5)+.5*(n2(vPool.xz*2.3)-.5)*(1.-smoothstep(.3,1.2,rfw));
 float road=smoothstep(-.35-rfw*.4,.35+rfw*.4,worn),bank=smoothstep(-3.6,-.9,worn)*(1.-road);
 float rut=exp(-sq((tw.x-1.5)*2.6))*(1.-smoothstep(.25,.9,rfw));
 diffuseColor.rgb*=1.+.20*bank;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.225,.262,.268)*(.80+.45*n2(vPool.xz*vec2(1.7,1.3)))*(1.-.35*rut),road*.86);`;

/** The banks are as high as a man; which side of them is lit tells where the road lies. */
export const ROAD_NORMAL = /* glsl */ `
 if(tw.x>-6.&&tw.x<1.5){vec2 g=vec2(town(vPool.xz+vec2(1.6,0.)).x-town(vPool.xz-vec2(1.6,0.)).x,town(vPool.xz+vec2(0.,1.6)).x-town(vPool.xz-vec2(0.,1.6)).x)/3.2;
  float slope=smoothstep(-5.2,-2.6,tw.x)*smoothstep(-1.2,-2.6,tw.x)*.9-smoothstep(-1.8,-.6,tw.x)*smoothstep(1.,-.1,tw.x)*1.3;
  normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*slope*.7);}`;

export class Village {
  readonly group = new Group();
  readonly u = {
    uTown: { value: null as DataTexture | null },
    uTownS: { value: new Vector2() },
    uClock: { value: 0 },
  } satisfies Record<string, IUniform>;
  private readonly plan: Plan;
  private readonly paths: { p: Path; road: Road }[];
  private readonly halls: { x: number; z: number; r: number }[] = [];
  private readonly lamps: { x: number; z: number; y: number }[] = [];
  /** metres inside the edge of the nearest road, one texel for every two metres */
  private edge = { w: 0, h: 0, d: new Float32Array(0) };
  private readonly glow: { x: number; z: number; r: number; i: number }[] = [];

  constructor(
    tall: boolean,
    /** half the size of the valley */
    private readonly ex: Point,
  ) {
    this.plan = tall ? TALL : WIDE;
    this.paths = this.plan.roads.map((road) => ({ road, p: new Path(smooth(road.way, 4)) }));
    this.u.uTownS.value.set(0.5 / ex[0], 0.5 / ex[1]);
  }

  /** A road is cut into the slope: its own height is the slope's, evened out along sixty metres. */
  *grade(
    height: (x: number, z: number) => number,
    cell: number,
    nx: number,
    nz: number,
  ): Job<(i: number, j: number, h: number) => number> {
    const near = new Float32Array((nx + 1) * (nz + 1)).fill(1e4);
    const level = new Float32Array(near.length);
    const reach = Math.ceil(30 / cell);
    for (const { p } of this.paths) {
      yield;
      const n = Math.ceil(p.length / 4);
      let h = [...Array(n + 1).keys()].map((i) => {
        const q = p.at(i * 4);
        return height(q.x, q.z);
      });
      for (let pass = 0; pass < 2; pass++)
        h = h.map((_, i) => {
          let [sum, c] = [0, 0];
          for (let k = Math.max(0, i - 7); k <= Math.min(n, i + 7); k++, c++) sum += h[k] ?? 0;
          return sum / c;
        });
      for (let i = 0; i <= n; i++) {
        if (i % 24 === 0) yield;
        const q = p.at(i * 4);
        const [ci, cj] = [
          Math.round((q.x + this.ex[0]) / cell),
          Math.round((q.z + this.ex[1]) / cell),
        ];
        for (let b = Math.max(0, cj - reach); b <= Math.min(nz, cj + reach); b++)
          for (let a = Math.max(0, ci - reach); a <= Math.min(nx, ci + reach); a++) {
            const d = Math.hypot(a * cell - this.ex[0] - q.x, b * cell - this.ex[1] - q.z);
            const at = b * (nx + 1) + a;
            if (d >= (near[at] ?? 0)) continue;
            near[at] = d;
            level[at] = h[i] ?? 0;
          }
      }
    }
    return (i, j, h) => {
      const at = j * (nx + 1) + i;
      const k = Math.min(1, Math.max(0, (30 - (near[at] ?? 1e4)) / 22));
      return h + ((level[at] ?? 0) - h) * k * k * (3 - 2 * k);
    };
  }

  /** True where a tree would stand on a road, in a yard or in a kitchen. */
  taken(x: number, z: number): boolean {
    const [ex, ez] = this.ex;
    const { w, h, d } = this.edge;
    const i = Math.floor(((x + ex) / (2 * ex)) * w);
    const j = Math.floor(((z + ez) / (2 * ez)) * h);
    return (
      (d[j * w + i] ?? -8) > -6 || this.halls.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 4)
    );
  }
  /** Metres from the nearest cleared edge. */
  private off(x: number, z: number): number {
    let best = 1e4;
    for (const { p, road } of this.paths)
      for (let s = 0; s < p.length; s += 6) {
        const q = p.at(s, this.at);
        best = Math.min(best, Math.hypot(q.x - x, q.z - z) - road.half);
      }
    return best;
  }
  private readonly at = { x: 0, z: 0, a: 0 };

  *raise(
    ground: (x: number, z: number) => number,
    rails: (x: number, z: number) => number,
    shared: Record<string, IUniform>,
  ): Job<void> {
    const r = random(17);
    const solid = new Joiner();
    const panes = new Joiner();
    const smoke: number[] = [];
    const warm = new Color();
    const base = (x: number, z: number, reach: number): number =>
      Math.min(
        ...[
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([a = 0, b = 0]) => ground(x + a * reach, z + b * reach)),
      );
    const pane = (a: Vec3, b: Vec3, c: Vec3, d: Vec3, on: number): void => {
      if (r() > on) return solid.quad(a, b, c, d, GLASS);
      // a kitchen, a lamp behind a curtain, a candle: never the same light twice
      const k = 0.35 + 0.8 * r();
      panes.quad(a, b, c, d, warm.setRGB(5.2 * k, (2.5 + r()) * k, (0.9 + r() * 0.9) * k));
    };

    const house = (x: number, z: number, a: number, w: number, d: number, h: number): void => {
      const y = base(x, z, 5) - 0.2;
      solid.stand(x, y, z, a);
      panes.stand(x, y, z, a);
      this.halls.push({ x, z, r: Math.hypot(w, d) * 0.86 });
      const rise = w * 0.56;
      const floor = 2.7;
      solid.box([-w, -4, -d], [w, floor, d], PLASTER);
      solid.box([-w - 0.08, floor, -d - 0.08], [w + 0.08, h, d + 0.08], TIMBER);
      for (const s of [-1, 1])
        solid.tri([-w * s, h, d * s], [w * s, h, d * s], [0, h + rise, d * s], TIMBER);
      solid.roof(w, d, h, rise, 1.25, 0.5);
      // the balcony under the gable, with wood stacked below it
      solid.box([-w + 0.3, floor - 0.12, d], [w - 0.3, floor + 0.06, d + 1.25], DARK, SNOW);
      solid.box([-w + 0.3, floor + 0.55, d + 1.15], [w - 0.3, floor + 1, d + 1.25], TIMBER, SNOW);
      solid.box([-w - 0.7, -1, -d * 0.6], [-w, 1.5, d * 0.1], TIMBER, SNOW);
      const cx = w * (r() < 0.5 ? 0.34 : -0.34);
      const cz = -d * (0.1 + r() * 0.35);
      const ct = h + rise + 1.1;
      solid.box([cx - 0.5, h, cz - 0.6], [cx + 0.5, ct, cz + 0.6], STONE, SNOW);
      if (r() < 0.36) smoke.push(...solid.spot(cx, ct, cz), r());
      const [hw, hh] = [0.56, 0.62];
      for (const [row, up] of [1.5, floor + 1.45].entries()) {
        for (const s of [-1, 1]) {
          const zz = (d + (row ? 0.14 : 0.05)) * s;
          for (const u of [-0.58, 0, 0.58]) {
            // the door is in the middle of the street side
            if (!row && s > 0 && !u) continue;
            const c = u * w * s;
            const g = hw * s;
            pane(
              [c - g, up - hh, zz],
              [c + g, up - hh, zz],
              [c + g, up + hh, zz],
              [c - g, up + hh, zz],
              s > 0 ? 0.72 : 0.45,
            );
          }
          const xx = (w + (row ? 0.14 : 0.05)) * s;
          for (const u of [-0.5, 0.05, 0.56]) {
            const c = u * d;
            const g = hw * s;
            pane(
              [xx, up - hh, c + g],
              [xx, up - hh, c - g],
              [xx, up + hh, c - g],
              [xx, up + hh, c + g],
              0.5,
            );
          }
        }
      }
      solid.quad(
        [-0.55, -0.4, d + 0.05],
        [0.55, -0.4, d + 0.05],
        [0.55, 1.9, d + 0.05],
        [-0.55, 1.9, d + 0.05],
        TIMBER,
      );
      const [gx, , gz] = solid.spot(0, 0, d + 2.2);
      this.glow.push({ x: gx, z: gz, r: 5.5, i: 1.15 });
      const [sx, , sz] = solid.spot(w + 1.4, 0, 0);
      this.glow.push({ x: sx, z: sz, r: 4.6, i: 0.45 });
    };
    const barn = (x: number, z: number, a: number): void => {
      const y = base(x, z, 6) - 0.2;
      solid.stand(x, y, z, a);
      this.halls.push({ x, z, r: 10 });
      const [w, d, h] = [5.4, 8.6, 4.4];
      solid.box([-w, -4, -d], [w, 1.4, d], STONE);
      solid.box([-w, 1.4, -d], [w, h, d], TIMBER);
      for (const s of [-1, 1])
        solid.tri([-w * s, h, d * s], [w * s, h, d * s], [0, h + 3.2, d * s], TIMBER);
      solid.roof(w, d, h, 3.2, 1, 0.55);
    };

    this.church(solid, panes, base);
    this.station(solid, panes, ground);
    yield;
    const free = (x: number, z: number, need: number): boolean =>
      rails(x, z) > 21 &&
      this.off(x, z) > need &&
      !this.halls.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + need + 1.5);
    for (const { p, road } of this.paths) {
      if (!road.homes) continue;
      const [from, to] = road.homes;
      for (const side of [-1, 1])
        for (let s = from + r() * 9; s < Math.min(to, p.length - 4);) {
          yield;
          const q = p.at(s);
          const [w, d] = [3.7 + r() * 1.6, 4.8 + r() * 2.4];
          const gable = r() < 0.66;
          const away = road.half + 3.6 + r() * r() * 11 + (gable ? d : w);
          const x = q.x + Math.sin(q.a) * away * side;
          const z = q.z + Math.cos(q.a) * away * side;
          // the gable with the balcony looks at the street
          const a = q.a + (side > 0 ? Math.PI : 0) + (gable ? 0 : Math.PI / 2) + (r() - 0.5) * 0.3;
          // the middle is dense, and towards both ends the village lets the fields in
          const out = ((2 * s - from - to) / (to - from)) ** 2;
          if (r() < 0.12 + 0.55 * out) s += 14 + r() * 12;
          else if (free(x, z, (w + d) / 2 + 1)) {
            if (r() < 0.13 && free(x, z, 9)) barn(x, z, a);
            else house(x, z, a, w, d, 4.9 + r() * 1.3);
            s += (gable ? w : d) * 2 + 3.5 + r() * 12;
          } else s += 5;
        }
    }
    for (const [x, z] of this.plan.farms) {
      yield;
      const a = r() * 0.8 - 0.4;
      house(x, z, a, 4.6, 6.4, 5.5);
      barn(x + 19, z + 5 - r() * 8, a + 1.45);
    }
    // the lamps of the street stand on one side of it, a little irregular, as they do everywhere
    for (const { p, road } of this.paths) {
      yield;
      if (!road.lamps) continue;
      const [from, to] = road.homes ?? [0, p.length];
      for (let s = from; s < Math.min(to + 20, p.length); s += road.lamps * (0.88 + r() * 0.24)) {
        const q = p.at(s);
        const away = road.half + 0.8;
        this.post(solid, q.x + Math.sin(q.a) * away, q.z + Math.cos(q.a) * away, ground, 6.4);
      }
    }
    yield;
    yield* this.draw();
    yield;
    this.add(solid, panes, smoke, shared);
  }

  private post(
    solid: Joiner,
    x: number,
    z: number,
    ground: (x: number, z: number) => number,
    h: number,
  ): void {
    const y = ground(x, z);
    solid.stand(x, y, z, 0);
    solid.box([-0.07, -1, -0.07], [0.07, h, 0.07], DARK);
    this.lamps.push({ x, y: y + h, z });
    this.glow.push({ x, z, r: 8.5, i: 1.9 });
  }

  private church(
    solid: Joiner,
    panes: Joiner,
    base: (x: number, z: number, r: number) => number,
  ): void {
    const [x, z, a] = this.plan.church;
    const y = base(x, z, 8);
    this.halls.push({ x, z, r: 20 });
    solid.stand(x, y, z, a);
    panes.stand(x, y, z, a);
    const wall = new Color('#b3ac9e');
    const glass = new Color(4.6, 2.3, 0.9);
    const [w, d, h] = [5.4, 12, 9];
    solid.box([-w, -4, -d], [w, h, d], wall, wall, 0.5);
    for (const s of [-1, 1])
      solid.tri([-w * s, h, d * s], [w * s, h, d * s], [0, h + 7.4, d * s], wall, 1, 0.4);
    solid.roof(w, d, h, 7.4, 0.7, 0.35);
    for (const s of [-1, 1])
      for (const c of [-8, -4, 0, 4, 8]) {
        const xx = (w + 0.06) * s;
        const g = 0.6 * s;
        panes.quad([xx, 2.4, c + g], [xx, 2.4, c - g], [xx, 6.6, c - g], [xx, 6.6, c + g], glass);
        panes.tri([xx, 6.6, c + g], [xx, 6.6, c - g], [xx, 7.6, c], glass);
      }
    // the tower stands at the street end; its needle is the highest thing in the valley
    const [t, top, tip] = [3.2, 23, 45];
    const tz = d + 1.5;
    solid.box([-t, -4, tz - t], [t, top, tz + t], wall, wall, 1.5);
    for (const s of [-1, 1])
      for (const q of [0, 1]) {
        // the clock, and under it the louvres of the bells
        const c = (k: number, up: number): number[] =>
          q ? [k * s, up, tz + (t + 0.07) * s] : [(t + 0.07) * s, up, tz - k * s];
        panes.quad(c(-1.1, 17), c(1.1, 17), c(1.1, 19.2), c(-1.1, 19.2), glass, 0.42);
        solid.quad(c(-0.9, 11.6), c(0.9, 11.6), c(0.9, 15), c(-0.9, 15), GLASS);
      }
    for (let k = 0; k < 8; k++) {
      const q = (i: number, rad: number, up: number): number[] => [
        Math.cos((i * Math.PI) / 4 + 0.39) * rad,
        up,
        tz + Math.sin((i * Math.PI) / 4 + 0.39) * rad,
      ];
      // snow holds on to the weather side only
      const col = k > 3 && k < 7 ? SNOW : SLATE;
      solid.quad(
        q(k + 1, 4.5, top - 0.3),
        q(k, 4.5, top - 0.3),
        q(k, 1.9, top + 5),
        q(k + 1, 1.9, top + 5),
        col,
        0.8,
      );
      solid.tri(q(k + 1, 1.9, top + 5), q(k, 1.9, top + 5), [0, tip, tz], col, 0.8);
    }
    const [gx, , gz] = solid.spot(0, 0, tz + 5);
    this.glow.push({ x: gx, z: gz, r: 14, i: 1.7 });
    for (const s of [-1, 1])
      for (const c of [-7, 0, 7]) {
        const [lx, , lz] = solid.spot((w + 3) * s, 0, c);
        this.glow.push({ x: lx, z: lz, r: 6, i: 0.8 });
      }
  }

  /** A long house with a canopy and two lamps too many: this is where the night begins. */
  private station(solid: Joiner, panes: Joiner, ground: (x: number, z: number) => number): void {
    const [x, z] = this.plan.station;
    const y = Math.max(1.4, ground(x, z));
    this.halls.push({ x: x - 9, z: z + 3, r: 13 }, { x: x + 9, z: z + 3, r: 13 });
    solid.stand(x, y, z, -Math.PI / 2);
    panes.stand(x, y, z, -Math.PI / 2);
    solid.box([-9, -3, -62], [-4.6, 0.75, 62], STONE, SNOW);
    solid.box([-3.4, -3, -15], [4, 5.6, 15], PLASTER);
    for (const s of [-1, 1])
      solid.tri(
        [-3.7 * s + 0.3, 5.6, 15 * s],
        [3.7 * s + 0.3, 5.6, 15 * s],
        [0.3, 8.6, 15 * s],
        TIMBER,
      );
    solid.roof(4, 15, 5.6, 2.8, 1, 0.45);
    // the canopy over the platform
    solid.box([-8.4, 3.7, -24], [-3.4, 3.9, 24], DARK, DARK);
    solid.box([-8.5, 3.9, -24.1], [-3.4, 4.3, 24.1], SNOW);
    const lamp = new Color(4.6, 2.9, 1.5);
    for (let k = -13; k <= 13; k += 3.25)
      for (const s of [-1, 1]) {
        const xx = s < 0 ? -3.46 : 4.06;
        const g = 0.75 * s;
        panes.quad([xx, 0.9, k + g], [xx, 0.9, k - g], [xx, 3.1, k - g], [xx, 3.1, k + g], lamp);
      }
    for (let k = -56; k <= 56; k += 16) {
      const [lx, , lz] = solid.spot(-5.2, 0, k);
      this.lamps.push({ x: lx, y: y + 4.6, z: lz });
      this.glow.push({ x: lx, z: lz, r: 7, i: 2.2 });
    }
  }

  /**
   * The map of the village as the ground needs it: how far the edge of the ploughed road is, and how
   * much lamplight arrives. Two bytes for four square metres; distances stay sharp when enlarged.
   */
  private *draw(): Job<void> {
    const [ex, ez] = this.ex;
    const [w, h] = [Math.round(ex), Math.round(ez)];
    const edge = new Float32Array(w * h).fill(-8);
    const light = new Float32Array(w * h);
    const px = (x: number): number => ((x + ex) / (2 * ex)) * w - 0.5;
    const pz = (z: number): number => ((z + ez) / (2 * ez)) * h - 0.5;
    const around = (
      x: number,
      z: number,
      reach: number,
      f: (at: number, d: number) => void,
    ): void => {
      const [cx, cz] = [px(x), pz(z)];
      const n = reach / 2;
      for (let j = Math.max(0, Math.ceil(cz - n)); j <= Math.min(h - 1, cz + n); j++)
        for (let i = Math.max(0, Math.ceil(cx - n)); i <= Math.min(w - 1, cx + n); i++)
          f(j * w + i, Math.hypot(i - cx, j - cz) * 2);
    };
    const line = (p: Path, half: number): void => {
      for (let s = 0; s <= p.length; s += 1) {
        const q = p.at(s, this.at);
        around(q.x, q.z, half + 8, (at, d) => {
          if (half - d > (edge[at] ?? 0)) edge[at] = half - d;
        });
      }
    };
    for (const { p, road } of this.paths) {
      yield;
      line(p, road.half);
    }
    // the square before the church and the forecourt of the station
    const [cx, cz, ca] = this.plan.church;
    const [sx, sz] = this.plan.station;
    for (const [x, z, half] of [
      [cx + Math.sin(ca) * 21, cz + Math.cos(ca) * 21, 9],
      [sx, sz + 12, 7],
    ] as const)
      line(
        new Path([
          [x - 6, z],
          [x + 6, z],
        ]),
        half,
      );
    for (const { x, z, r, i } of this.glow) {
      yield;
      around(x, z, r * 5, (at, d) => {
        const k = Math.max(0, 1 - d / (r * 5));
        light[at] = (light[at] ?? 0) + (i * k * k) / (1 + (d / r) ** 2) ** 1.25;
      });
    }
    this.edge = { w, h, d: edge };
    const data = new Uint8Array(w * h * 2);
    for (let i = 0; i < w * h; i++) {
      if (i % 40000 === 0) yield;
      data[i * 2] = Math.min(255, Math.max(0, (0.5 + (edge[i] ?? 0) / 16) * 255));
      data[i * 2 + 1] = Math.min(255, Math.sqrt((light[i] ?? 0) / 4) * 255);
    }
    const t = new DataTexture(data, w, h, RGFormat);
    t.magFilter = LinearFilter;
    t.minFilter = LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
    this.u.uTown.value = t;
  }

  private add(
    solid: Joiner,
    panes: Joiner,
    smoke: number[],
    shared: Record<string, IUniform>,
  ): void {
    const wall = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    wall.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, this.u);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vPool;varying vec2 vLit;attribute vec2 aLit;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPool=(modelMatrix*vec4(position,1.)).xyz;vLit=aLit;',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vLit;${POOL_HEAD}${TOWN}`)
        .replace(
          '#include <opaque_fragment>',
          `// lamplight stays near the ground; the snow under the eaves throws some of it back up
           outgoingLight+=diffuseColor.rgb*(pools(vPool)*.7+SODIUM*(town(vPool.xz).y*exp(-max(vLit.x,0.)*.20)*.8+vLit.y));
           #include <opaque_fragment>`,
        );
    };
    const homes = new Mesh(solid.geometry(), wall);
    homes.castShadow = homes.receiveShadow = true;
    const lit = new Mesh(
      panes.geometry(),
      new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }),
    );

    // a street lamp is smaller than a pixel from up here, and still the first thing one sees
    const dots = new BufferGeometry();
    dots.setAttribute(
      'position',
      new BufferAttribute(new Float32Array(this.lamps.flatMap((l) => [l.x, l.y, l.z])), 3),
    );
    const lamps = new Points(
      dots,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {},
        vertexShader:
          'varying float vK;void main(){vec4 p=modelViewMatrix*vec4(position,1.);float s=1500./-p.z;gl_PointSize=clamp(s,2.6,26.);vK=clamp(s/2.6,.55,1.);gl_Position=projectionMatrix*p;}',
        fragmentShader:
          'varying float vK;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.25,r);gl_FragColor=vec4(vec3(4.4,2.5,1.15)*vK,a);}',
      }),
    );
    this.group.add(homes, lit, lamps, this.chimneys(smoke));
    for (const o of this.group.children) o.frustumCulled = false;
  }

  /** Wood smoke in still, cold air: straight up at first, then all of it leans the same way. */
  private chimneys(at: number[]): Mesh {
    const n = at.length / 4;
    const g = new InstancedBufferGeometry();
    const seg = 14;
    const v: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= seg; i++) {
      v.push(-1, i / seg, 0, 1, i / seg, 0);
      const k = i * 2;
      if (i < seg) idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(v), 3));
    g.setIndex(idx);
    // every plume is there twice: as smoke, and as the shadow the moon gives it on the snow
    g.setAttribute('aAt', new InstancedBufferAttribute(new Float32Array([...at, ...at]), 4));
    g.setAttribute(
      'aShade',
      new InstancedBufferAttribute(new Float32Array(2 * n).fill(1, 0, n), 1),
    );
    g.instanceCount = 2 * n;
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      uniforms: { uClock: this.u.uClock },
      vertexShader: /* glsl */ `
attribute vec4 aAt;attribute float aShade;uniform float uClock;varying vec4 v;
vec3 path(float t){float s=aAt.w,L=52.+34.*fract(s*7.3);vec2 w=vec2(.93,.37);
 vec3 p=aAt.xyz;p.y+=L*.44*(1.-exp(-3.*t));
 p.xz+=w*L*pow(t,1.5)+vec2(-w.y,w.x)*(sin(t*4.6-uClock*.42+s*9.)*3.4*t+sin(t*10.-uClock*.8+s*5.)*1.1*t);
 if(aShade>.5){p.xz+=(p.y-aAt.y+6.)*vec2(1.,.57)*1.7;p.y=aAt.y-6.;}return p;}
void main(){float t=position.y;vec3 p=path(t),d=path(t+.03)-p;vec3 e=cameraPosition-p;
 vec3 side=aShade>.5?vec3(-d.z,0.,d.x):cross(d,e);side/=max(length(side),1e-4);
 float w=.55+8.5*pow(t,.85);v=vec4(position.x,t,aAt.w,aShade);gl_Position=projectionMatrix*viewMatrix*vec4(p+side*position.x*w,1.);}`,
      fragmentShader: /* glsl */ `
uniform float uClock;varying vec4 v;${NOISE}
void main(){float t=clamp(v.y,0.,1.);vec2 q=vec2(v.x*(.5+1.1*t),t*7.-uClock*.34+v.z*31.);
 float n=n2(q*1.6)*.6+n2(q*3.9+7.)*.4;
 float body=smoothstep(1.,.15,abs(v.x)+.75*(n-.5));
 float a=body*smoothstep(0.,.035,t)*pow(1.-t,1.25)*(.45+.75*n);
 // the moon stands behind it on the left: that edge is silver, the foot is still warm from the lamps
 vec3 c=mix(vec3(.145,.196,.205),vec3(.47,.58,.59),smoothstep(.55,-.8,v.x+.8*(n-.5)))+vec3(.34,.17,.07)*exp(-t*13.);
 gl_FragColor=ok(v.w>.5?vec4(vec3(.006,.020,.025),a*.5):vec4(c,a*.92));}`,
    });
    return new Mesh(g, m);
  }

  dispose(): void {
    this.u.uTown.value?.dispose();
  }
}
