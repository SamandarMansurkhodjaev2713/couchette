import {
  AdditiveBlending,
  BufferAttribute,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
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
import { normals } from './normals';
import { NOISE } from './glsl';
import { random } from './passing';
import { lettering, Path } from './path';
import type { Job } from './slices';
import { spruce } from './spruce';
import { Consist, POOL_HEAD, sheen, type TrainParts } from './train';
import { slimShadow } from './shade';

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

/** A height field as one indexed mesh. Normals come from the heights themselves, row by row. */
export function* terrain(
  nx: number,
  nz: number,
  X: (i: number) => number,
  Z: (j: number) => number,
  height: (x: number, z: number) => number,
): Job<BufferGeometry> {
  const row = nx + 1;
  const pos = new Float32Array(row * (nz + 1) * 3);
  const nor = new Float32Array(pos.length);
  const idx = new Uint32Array(nx * nz * 6);
  let q = 0;
  for (let j = 0; j <= nz; j++) {
    yield;
    for (let i = 0; i <= nx; i++) {
      const a = j * row + i;
      pos[a * 3] = X(i);
      pos[a * 3 + 1] = height(X(i), Z(j));
      pos[a * 3 + 2] = Z(j);
      if (i === nx || j === nz) continue;
      idx[q++] = a;
      idx[q++] = a + row;
      idx[q++] = a + 1;
      idx[q++] = a + 1;
      idx[q++] = a + row;
      idx[q++] = a + row + 1;
    }
  }
  const at = (i: number, j: number): number => pos[(j * row + i) * 3 + 1] ?? 0;
  for (let j = 0; j <= nz; j++) {
    yield;
    for (let i = 0; i <= nx; i++) {
      const [l, r] = [Math.max(0, i - 1), Math.min(nx, i + 1)];
      const [t, b] = [Math.max(0, j - 1), Math.min(nz, j + 1)];
      const x = (at(l, j) - at(r, j)) / (X(r) - X(l));
      const z = (at(i, t) - at(i, b)) / (Z(b) - Z(t));
      const k = 1 / Math.hypot(x, 1, z);
      const a = (j * row + i) * 3;
      nor[a] = x * k;
      nor[a + 1] = k;
      nor[a + 2] = z * k;
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setIndex(new BufferAttribute(idx, 1));
  return g;
}

/** Cold air lies in a gorge. It is thickest at the river, thins upwards and swallows what is far. */
export const MIST = /* glsl */ `
vec3 mist(vec3 c,vec3 p,float far){float low=exp(-max(0.,p.y+64.)*.062);float curl=.55+.9*n2(p.xz*.011+vec2(p.y*.03,3.));
 float k=1.-exp(-far*(.0006+.0085*low*curl));return mix(c,mix(vec3(.034,.070,.074),vec3(.074,.128,.132),low),k);}
`;

/** Lambert ground with grain, slope-dependent rock and the light that the train throws on it. */
export function snowMaterial(
  shared: Record<string, IUniform>,
  grain?: Texture,
): MeshLambertMaterial {
  const rocky = grain !== undefined;
  const m = new MeshLambertMaterial({ color: '#ccdcdc' });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, shared, rocky ? { uGrain: { value: grain } } : {});
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vPool;varying vec3 vNw;${rocky ? 'attribute vec2 aBed;varying vec2 vBed;' : ''}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvPool=(modelMatrix*vec4(position,1.)).xyz;vNw=normal;${rocky ? 'vBed=aBed;' : ''}`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vNw;${NOISE}${POOL_HEAD}${
          rocky
            ? `${MIST}varying vec2 vBed;uniform sampler2D uGrain;
#define F(p) texture2D(uGrain,(p)*.0625).r
#define V(p) texture2D(uGrain,(p)*.0625).g
`
            : ''
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float gr=n2(vPool.xz*.9)*.5+n2(vPool.xz*.17)*.5;diffuseColor.rgb*=.84+.28*gr;
         ${
           rocky
             ? `float st=1.-normalize(vNw).y;float rn=F(vPool.xy*.055+vPool.z*.04)+.5*F(vPool.zy*.21)-.25;
         float fw=length(fwidth(vPool));
         // one noise seen from three sides and blended by where the rock looks: nothing is smeared down the slope
         vec3 aw=pow(abs(normalize(vNw)),vec3(3.));aw/=aw.x+aw.y+aw.z;
         float cr=F(vPool.zy*.17)*aw.x+F(vPool.xz*.17+.31)*aw.y+F(vPool.xy*.17+.57)*aw.z;
         float cf=mix(V(vPool.zy*1.1)*aw.x+V(vPool.xz*1.1+.31)*aw.y+V(vPool.xy*1.1+.57)*aw.z,.5,smoothstep(.12,.4,fw));
         float rk=smoothstep(.20-fw*.03,.44+fw*.05,st+(rn-.5)*.62+(cr-.5)*.20);rn*=.35+1.1*cr*cr+.35*cf;
         // snow keeps to the shelves cut into the ground; its edge is drawn here, finer than the net of the ground
         float bed=fract(vBed.x),torn=F(vPool.xz*.060+vPool.y*.03),rag=(cr-.47)*.10;
         // a round lip over the drop; towards the wall it thins out into dust
         float shelf=smoothstep(-.02,.20,bed+rag*.9+(cf-.5)*.05)*smoothstep(.30,-.06,bed+rag-.40*smoothstep(.36,.76,torn));
         rk=mix(rk,1.-shelf,smoothstep(.12,.42,vBed.y));
         float al=vPool.x*.62-vPool.z*.62,yy=vPool.y+al*.16+11.*(F(vec2(al*.026,vPool.y*.022))-.5)+3.*(cr-.5);
         float beds=mix(V(vec2(al*.045,yy*.34))*.60+V(vec2(al*.15,yy*1.05))*.40,.5,smoothstep(.7,2.,fw));
         // thin snow lies in the grain of the rock, so the way from white to stone runs along the beds
         rk=smoothstep(.16,.84,rk+((beds-.5)*.55+(cf-.5)*.28)*(1.-abs(2.*rk-1.)));
         float pack=F(vPool.xz*.13+vPool.y*.09),deep=1.-rk;diffuseColor.rgb*=mix(1.,(.60+.62*pack)*mix(.78,1.,smoothstep(.35,1.,deep)),smoothstep(.12,.42,vBed.y+st));
         diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.070,.080,.078)*(.30+1.5*rn)*(.55+.9*beds)*mix(.50,1.12,smoothstep(.34,.56,cr+(cf-.5)*.25))*(.72+.5*smoothstep(1.,.55,bed)),rk);
         diffuseColor.rgb*=mix(1.,.55,smoothstep(130.,430.,length(vViewPosition)));`
             : ''
         }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         ${
           rocky
             ? `// the rock has a body: beds and cracks catch the moon on one side and hold the dark on the other
         {float h=(cr*3.0+cf*.10+beds*1.5)*rk+(1.5*smoothstep(.0,.9,deep)+1.6*pack)*deep*smoothstep(.10,.40,st+vBed.y);vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
          vec3 r1=cross(dy,normal),r2=cross(normal,dx);float det=dot(dx,r1);vec3 gg=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);normal=normalize(abs(det)*normal-gg*.6);}`
             : ''
         }
         {vec2 q=vPool.xz*mat2(.86,.5,-.5,.86);float fw=fwidth(q.x)+fwidth(q.y);float k=(1.-smoothstep(.10,.55,fw))*smoothstep(.55,.85,normalize(vNw).y); // grain lies on snow that lies
         if(k>0.){vec2 a=q*vec2(1.1,3.4),b=q*vec2(6.,11.);float e=.06;
          vec2 g=vec2(n2(a+vec2(e*1.1,0.))-n2(a),n2(a+vec2(0.,e*3.4))-n2(a))*1.5+vec2(n2(b+vec2(e,0.))-n2(b),n2(b+vec2(0.,e))-n2(b))*.8;
          normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz*k*1.6);
          float gl=h21(floor(q*90.));diffuseColor.rgb*=1.+k*.9*step(.9965,gl)*(1.-smoothstep(.006,.02,fw));}}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight+=diffuseColor.rgb*pools(vPool);${rocky ? 'outgoingLight=mist(outgoingLight,vPool,length(vViewPosition));' : ''}\n#include <opaque_fragment>`,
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
  when?: (s: number) => number,
): BufferGeometry {
  const n = Math.ceil(path.length / step);
  const v = new Float32Array((n + 1) * 12);
  const w4 = new Float32Array((n + 1) * 8);
  const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = path.at((path.length * i) / n);
    const at = when?.((path.length * i) / n) ?? -1;
    for (let k = 0; k < 4; k++) {
      w4[(i * 4 + k) * 2] = at;
      w4[(i * 4 + k) * 2 + 1] = k === 0 ? -1 : k === 3 ? 1 : (k - 1.5) * 1.2;
    }
    const nx = Math.sin(p.a);
    const nz = Math.cos(p.a);
    const w = drop > 0.3 ? 1.6 : 0;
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
  g.setAttribute('aWhen', new BufferAttribute(w4, 2));
  g.setIndex(idx);
  normals(g);
  return g;
}

/** Ballast, two rails and sleepers for any line. */
export function* track(
  paths: Path[],
  y: number,
  shared: Record<string, IUniform>,
  when?: (p: Path, s: number) => number,
  walled = false,
): Job<Group> {
  const g = new Group();
  const bed = new MeshLambertMaterial({ color: '#0d1213' });
  const steel = new MeshLambertMaterial({ color: '#b4c6c8' });
  const wood = new MeshLambertMaterial({ color: '#17130f' });
  // crushed stone with the snow blown out of its middle and lying on its shoulders
  const GROUND = `#include <color_fragment>
   {vec2 q=vPool.xz;float far=smoothstep(.10,.5,sqrt(fwidth(q.x)*fwidth(q.y))*2.);float st=mix(n2(q*13.)*.6+n2(q*29.)*.55,.55,far);
    diffuseColor.rgb*=.35+1.5*st*st;
    float edge=abs(vWhen.y)+.55*(n2(q*.7)-.5)+.35*(n2(q*4.1)-.5)*(1.-far);edge+=.16*(n2(q*17.)-.5)*(1.-far);float sn=smoothstep(.62,1.02,edge+(.55-st)*.45*(1.-far)); // it lies between the stones, and they stand out of it
    sn=max(sn,smoothstep(.44,.90,n2(q*2.1)*.62+(1.-st)*.42)*.72*(1.-far));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.71,.72),sn);}`;
  // a rail is bright only where the wheels run; its sides are rust
  const STEEL = `#include <color_fragment>
   {float side=smoothstep(.62,.72,abs(vWhen.y));diffuseColor.rgb=mix(diffuseColor.rgb*(.85+.25*n2(vPool.xz*3.)),vec3(.085,.060,.046)*(.7+.6*n2(vPool.xz*9.)),side);}`;
  const WOOD = `#include <color_fragment>
   {vec2 q=vPool.xz;float far=smoothstep(.12,.6,fwidth(q.x)+fwidth(q.y));diffuseColor.rgb*=.6+.8*n2(q*vec2(7.,7.));
    float sn=smoothstep(.36,.74,n2(q*3.3)*.7+.3*n2(q*17.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.71,.72),sn*mix(.9,.25,far));}`;
  const lit = (m: MeshLambertMaterial, i: number): void => {
    // three materials, one patch function: without its own key the first program would serve them all
    m.customProgramCacheKey = () => `track-${i}`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vPool;attribute vec2 aWhen;varying vec2 vWhen;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvec4 pw=vec4(position,1.);\n#ifdef USE_INSTANCING\npw=instanceMatrix*pw;\n#endif\nvPool=(modelMatrix*pw).xyz;vWhen=aWhen;',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nuniform float uWrite,uKeep;varying vec2 vWhen;${NOISE}${POOL_HEAD}`,
        )
        .replace('#include <color_fragment>', [GROUND, STEEL, WOOD][i] ?? '')
        .replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(vWhen.x>uWrite&&uKeep<.5)discard;',
        )
        .replace(
          '#include <opaque_fragment>',
          // the end that has just been laid is still hot from the hammer
          `outgoingLight+=diffuseColor.rgb*pools(vPool)*1.4;
           {float d=max(uWrite-vWhen.x,0.);outgoingLight+=vec3(1.,.56,.24)*(.04+diffuseColor.rgb*1.6)*exp(-d*mix(1100.,70.,uKeep))*mix(5.,9.,uKeep)*step(vWhen.x,uWrite)*step(uWrite,1.19)*smoothstep(0.,.1,uWrite);}
           #include <opaque_fragment>`,
        );
    };
  };
  [bed, steel, wood].forEach(lit);
  let count = 0;
  for (const p of paths) {
    yield;
    const at = when && ((s: number): number => when(p, s));
    // on a bridge the stone walls hold the ballast, elsewhere it falls away on both sides
    const b = new Mesh(
      walled
        ? ribbon(p, -2.3, 2.3, y - 0.3, 0.2, 3, at)
        : ribbon(p, -2.7, 2.7, y - 0.3, 0.9, 3, at),
      bed,
    );
    b.receiveShadow = true;
    g.add(b);
    for (const s of [-1, 1]) {
      yield;
      g.add(new Mesh(ribbon(p, s * 0.79 - 0.05, s * 0.79 + 0.05, y, 0.15, 3, at), steel));
    }
    count += Math.floor(p.length / 1.2);
  }
  const tie = new BoxGeometry(0.27, 0.12, 2.6);
  const ties = new InstancedMesh(tie, wood, count);
  const m = new Matrix4();
  const late = new Float32Array(count * 2);
  let i = 0;
  for (const p of paths)
    for (let k = 0; k < Math.floor(p.length / 1.2); k++) {
      if (k % 128 === 0) yield;
      const q = p.at(k * 1.2);
      late[i * 2] = when?.(p, k * 1.2) ?? -1;
      ties.setMatrixAt(i++, m.makeRotationY(q.a).setPosition(q.x, y - 0.2, q.z));
    }
  tie.setAttribute('aWhen', new InstancedBufferAttribute(late, 2));
  ties.frustumCulled = false;
  g.add(ties);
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
  normals(g);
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
  uWrite: IUniform<number>;
  /** 1: the name lies there from the start and only a light runs along it */
  uKeep: IUniform<number>;
}

export function outsideUniforms(train: Consist, y: number): OutsideUniforms {
  return {
    uCars: { value: train.spots },
    uHeadP: { value: new Vector3() },
    uHeadD: { value: new Vector2(1, 0) },
    uGlow: { value: 0.9 },
    uCarY: { value: y },
    // how much of the line has been laid, 0..1 along the word; far beyond 1 it is simply there
    uWrite: { value: 1e3 },
    uKeep: { value: 0 },
  };
}

const UNIT = 122;
const TALL_SPAN = [545, 1240] as const;
const WIDE_SPAN = [1345, 640] as const;

/** 21:04. A snowed-in valley where the line itself writes the name. */
export class Valley {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(30, 1, 4, 9000);
  readonly train: Consist;
  private readonly lines: Path[];
  private readonly moon = new DirectionalLight('#d6efea', 2.1);
  private readonly u: OutsideUniforms;
  private readonly tall: boolean;
  private speeds = new Float32Array(1);
  private readonly rails: Path[];
  /** seconds since the brakes came off; the couplings take up their slack one after another */
  private age = 99;
  /** front of the engine along the current line, metres */
  s = 0;
  v = 0;
  private row = 0;
  private readonly look = new Vector3();
  private readonly aim = new Vector3();
  private from = 0;
  /** where the front of the engine stood when it was let go */
  private s0 = 0;

  private constructor(parts: TrainParts, tall: boolean) {
    this.tall = tall;
    const word = tall
      ? lettering(['cou', 'che', 'tte'], 2.55, UNIT)
      : lettering(['couchette'], 0, UNIT);
    const flip = (p: [number, number][]): Path => new Path(p.map(([x, y]) => [x, -y] as const));
    this.lines = word.mains.map(flip);
    const spurs = word.spurs.map(flip);
    this.rails = [...this.lines, ...spurs];
    this.train = new Consist(parts);
    this.scene.add(this.train.group);
    this.u = outsideUniforms(this.train, 1.6);
    this.s = tall ? 640 : 1010;
  }

  static *build(parts: TrainParts, tall: boolean, few: boolean): Job<Valley> {
    const v = new Valley(parts, tall);
    yield* v.raise(few);
    return v;
  }

  /** Where on the written word a metre of track lies, 0 at the first letter and 1 at the last. */
  private pen(): (p: Path, s: number) => number {
    const edge = this.tall ? 240 : 610;
    const rows = this.lines.map((line) => {
      let a = 0;
      let b = line.length;
      for (let s = 0; s < line.length; s += 6) {
        const { x } = line.at(s);
        if (x < -edge) a = s;
        if (x < edge) b = s;
      }
      return { line, a, b };
    });
    const n = rows.length;
    const main = (r: number, s: number): number => {
      const { a, b } = rows[r] ?? { a: 0, b: 1 };
      return s < a ? -1 : (r + Math.min(1.05, (s - a) / (b - a))) / n;
    };
    const start = new Map<Path, number>();
    for (const p of this.rails) {
      if (this.lines.includes(p)) continue;
      // a siding is drawn when the pen passes the point where it leaves the line
      const ends = [p.at(0), p.at(p.length)];
      let best = 1e9;
      let at = 0;
      rows.forEach(({ line, a, b }, r) => {
        for (let s = a; s < b; s += 12) {
          const q = line.at(s);
          const d = Math.min(...ends.map((e) => Math.hypot(e.x - q.x, e.z - q.z)));
          if (d < best) {
            best = d;
            at = main(r, s);
          }
        }
      });
      start.set(p, at);
    }
    const run = (rows[0]?.b ?? 1) - (rows[0]?.a ?? 0);
    return (p, s) => {
      const r = this.lines.indexOf(p);
      return r >= 0 ? main(r, s) : (start.get(p) ?? 0) + s / run / n;
    };
  }

  /** Stands the train still at the end of a line that is not finished yet. */
  arrive(): void {
    this.age = 0;
    this.v = 0;
    this.s0 = this.s;
    this.u.uWrite.value = this.from;
    this.u.uKeep.value = this.tall ? 1 : 0;
  }

  private *raise(few: boolean): Job<void> {
    const { tall } = this;
    const all = this.rails;
    const ex: [number, number] = tall ? [520, 980] : [1180, 760];
    const cell = few ? 9 : 7;
    const nx = Math.round((ex[0] * 2) / cell);
    const nz = Math.round((ex[1] * 2) / cell);
    // distance to the nearest rail, by a two-pass sweep over the grid
    const D = new Float32Array((nx + 1) * (nz + 1)).fill(1e4);
    for (const p of all) {
      yield;
      for (let s = 0; s < p.length; s += 4) {
        const q = p.at(s);
        const i = Math.round((q.x + ex[0]) / cell);
        const j = Math.round((q.z + ex[1]) / cell);
        if (i >= 0 && i <= nx && j >= 0 && j <= nz) D[j * (nx + 1) + i] = 0;
      }
    }
    const relax = (i: number, j: number, di: number, dj: number, w: number): void => {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || a > nx || b < 0 || b > nz) return;
      const k = j * (nx + 1) + i;
      D[k] = Math.min(D[k] ?? 0, (D[b * (nx + 1) + a] ?? 0) + w * cell);
    };
    for (let j = 0; j <= nz; j++) {
      yield;
      for (let i = 0; i <= nx; i++) {
        relax(i, j, -1, 0, 1);
        relax(i, j, 0, -1, 1);
        relax(i, j, -1, -1, 1.414);
        relax(i, j, 1, -1, 1.414);
      }
    }
    for (let j = nz; j >= 0; j--) {
      yield;
      for (let i = nx; i >= 0; i--) {
        relax(i, j, 1, 0, 1);
        relax(i, j, 0, 1, 1);
        relax(i, j, 1, 1, 1.414);
        relax(i, j, -1, 1, 1.414);
      }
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
    const g = yield* terrain(
      nx,
      nz,
      (i) => i * cell - ex[0],
      (j) => j * cell - ex[1],
      height,
    );
    const ground = new Mesh(g, snowMaterial(this.u));
    ground.receiveShadow = ground.castShadow = true;
    yield;
    const pen = this.pen();
    this.from = Math.max(0, pen(this.lines[0] as Path, this.s)) + 0.012;
    yield;
    this.scene.add(ground, yield* track(all, 1.6, this.u, pen));
    yield;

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
    lam.side = DoubleSide;
    const wood = new InstancedMesh(spruce(few ? 10 : 12, 9, 1, 0.46), lam, goal);
    // where the arrival is filmed from: open snow around the engine, grown trees at its edge
    const first = this.lines[0] as Path;
    const spot = first.at(this.s - 6);
    const eye = first.at(this.s + 60);
    const close = few ? 90 : 110;
    yield;
    const big = new InstancedMesh(spruce(few ? 17 : 26, 5), lam, close);
    let grown = 0;
    const m = new Matrix4();
    const up = new Vector3(0, 1, 0);
    let k = 0;
    for (let tries = 0; k < goal && tries < 90000; tries++) {
      if (tries % 64 === 0) yield;
      const x = (r() * 2 - 1) * ex[0] * 0.98;
      const z = (r() * 2 - 1) * ex[1] * 0.98;
      const f =
        n(x * 0.0037 + 9, z * 0.0037) +
        0.5 * n(x * 0.01, z * 0.01 + 4) +
        0.75 * Math.max(0, Math.abs(z) / ex[1] - 0.36) +
        0.12;
      if (f < 0.08 + r() * 0.42 || dist(x, z) < 20) continue;
      const s = 17 + r() * 17;
      const away = Math.min(Math.hypot(x - spot.x, z - spot.z), Math.hypot(x - eye.x, z - eye.z));
      if (away < 62) continue;
      const fine = away < (few ? 170 : 260) && grown < close;
      (fine ? big : wood).setMatrixAt(
        fine ? grown++ : k++,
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
    big.count = grown;
    big.castShadow = true;
    big.frustumCulled = false;
    this.scene.add(wood, big);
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
    slimShadow(this.moon, few ? 1920 : 3072, few ? 1480 : 2364);
    this.moon.shadow.normalBias = 2.5;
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
    // nothing but the train ever moves here
    this.scene.updateMatrixWorld(true);
    this.scene.traverse((o) => (o.matrixAutoUpdate = false));
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** intro 0..1 pulls back from the engine while the word is laid; dive 0..1 goes down to a lit window. */
  update(dt: number, intro: number, dive: number, still: boolean): void {
    this.age += dt;
    sheen.value = 0.5;
    this.u.uWrite.value =
      intro >= 1 ? 1e3 : lerp(this.tall ? 0 : this.from, 1.2, step3(0.04, 0.9, intro));
    const line = this.lines[this.row] ?? (this.lines[0] as Path);
    const limit = this.tall ? 11 : (this.speeds[Math.max(0, Math.round((this.s - 60) / 4))] ?? 10);
    if (!still) {
      this.v += clamp(limit - this.v, -0.6 * dt, (this.age < 4 ? 1.5 : 0.45) * dt);
      this.s += this.v * dt;
      if (this.s > line.length + Consist.length) {
        this.s = 0;
        this.row = (this.row + 1) % this.lines.length;
      }
    }
    this.train.place(line, this.s, 1.6, this.age < 6 ? this.s - this.s0 : 1e3);
    const h = this.train.head;
    this.u.uHeadP.value.set(h.x, 2.6, h.z);
    this.u.uHeadD.value.set(Math.cos(h.a), -Math.sin(h.a));

    const cam = this.camera;
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const [wide, high] = this.tall ? TALL_SPAN : WIDE_SPAN;
    const D = Math.max(
      wide / (2 * half * cam.aspect),
      high / (2 * half * (this.tall ? 0.94 : 1.0)),
    );
    const car = this.train.spots[2] ?? this.train.spots[0];
    // a phone begins with the whole name and stays above it
    const near = this.tall ? 0 : 1 - intro;
    // Distance shrinks by a constant factor per unit of time, so the approach feels even.
    const e = Math.max(near, dive);
    const ahead = this.tall ? -6 : 7;
    const target =
      near > dive
        ? this.aim.set(
            h.x + Math.cos(h.a) * ahead,
            this.tall ? 0.2 : 2.2,
            h.z - Math.sin(h.a) * ahead,
          )
        : this.aim.set(car?.x ?? 0, 3, car?.y ?? 0);
    const reach = near > dive ? (this.tall ? 56 : 46) : this.tall ? 46 : 32;
    const dist =
      Math.exp(lerp(Math.log(D), Math.log(reach), e)) * (this.tall ? 1 + 0.05 * (1 - intro) : 1);
    // the arrival looks exactly where it is told to; the dive only leans that way
    const glide = near > dive ? (1 - dist / D) / (1 - reach / D) : 1 - dist / D;
    this.look.set(
      lerp(0, target.x, glide),
      lerp(0, target.y, glide),
      lerp(this.tall ? 100 : 62, target.z, glide),
    );
    const pitch = lerp(
      this.tall ? 1.16 : 0.92,
      near > dive ? 0.09 : this.tall ? 0.34 : 0.16,
      step3(0.35, 1, e),
    );
    // half in front of the buffers, on the side the picture opens to
    const front = Math.atan2(Math.cos(h.a), -Math.sin(h.a));
    const yaw =
      near > dive ? (front - Math.sign(front) * 0.72) * step3(0.1, 1, e) : 0.25 * step3(0.4, 1, e);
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
