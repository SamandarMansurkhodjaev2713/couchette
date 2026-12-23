import {
  Color,
  Group,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  Vector4,
  type BufferGeometry,
  type Object3D,
} from 'three';
import type { Path } from './path';
import { eachMesh, metres } from './room';

export const CARS = 9;
const CAR = { length: 25.6, pivot: 9 };
const LOCO = { length: 18.2, pivot: 5.4 };
const GAP = 0.9;
const AXLE = 1.28;
const WHEEL = 0.46;

type Part = 'Car' | 'Loco' | 'Bogie' | 'Wheelset';
export type TrainParts = Record<
  Part,
  { geometry: BufferGeometry; material: MeshStandardMaterial }[]
>;

const PAINT: Record<string, [string, number, number]> = {
  body: ['#0f4f4b', 0.24, 0.1],
  roof: ['#6d7674', 0.7, 0],
  dark: ['#0f1314', 0.8, 0],
  window: ['#1a1410', 0.12, 0],
  frame: ['#b3bab8', 0.34, 0.8],
  band: ['#eda793', 0.32, 0],
  snow: ['#dfe8e8', 0.95, 0],
  wheel: ['#6a706f', 0.32, 0.8],
  head: ['#fff4dc', 0.3, 0],
  tail: ['#3a0c0a', 0.3, 0],
};

/** One set of materials for both outside views; the windows know which compartment they belong to. */
export function trainParts(glb: Object3D): TrainParts {
  const parts: TrainParts = { Car: [], Loco: [], Bogie: [], Wheelset: [] };
  const mats = new Map<string, MeshStandardMaterial>();
  const paint = (name: string): MeshStandardMaterial => {
    const known = mats.get(name);
    if (known) return known;
    const [c, roughness, metalness] = PAINT[name] ?? ['#888888', 0.6, 0];
    const m = new MeshStandardMaterial({
      color: new Color(c),
      roughness,
      metalness,
      vertexColors: true,
    });
    if (name === 'head') m.emissive.set('#ffe9c4').multiplyScalar(14);
    if (name === 'tail') m.emissive.set('#ff2a1a').multiplyScalar(3);
    if (name === 'window') {
      m.emissive.set('#ffffff');
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vObj;varying float vCar;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvObj=position;vCar=float(gl_InstanceID);',
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            '#include <common>\nvarying vec3 vObj;varying float vCar;float hw(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*4375.85);}',
          )
          .replace(
            '#include <emissivemap_fragment>',
            `float slot=floor((vObj.x+10.56)/1.92);float r=hw(vec2(slot,vCar*3.+sign(vObj.z)));
             float fx=fract((vObj.x+10.56)/1.92)-.5;float y=(vObj.y-1.98)/.88;
             // some sleep, some read, a few have drawn the curtain halfway
             float on=r<.34?.05:r<.6?.42:1.;float drawn=step(.78,hw(vec2(slot+4.,vCar)));
             float cur=mix(smoothstep(.20,.24,abs(fx)),smoothstep(-.02,.02,fx),drawn);
             vec3 inside=mix(vec3(1.,.60,.32),vec3(1.,.78,.54),y)*(.45+.75*y)*mix(1.,.55,smoothstep(.30,.0,y)*step(.04,abs(fx)));
             inside=mix(inside,vec3(.62,.17,.10)*(.7+.3*sin(fx*150.)),cur*.85);
             totalEmissiveRadiance=inside*on*3.1;`,
          );
      };
    }
    mats.set(name, m);
    return m;
  };
  eachMesh(glb, (m, name) => {
    let o: Object3D | null = m;
    while (o && !(o.name in parts)) o = o.parent;
    if (o) parts[o.name as Part].push({ geometry: metres(m), material: paint(name) });
  });
  return parts;
}

/** The whole train on one line: every bogie sits on the curve, every body hangs between two bogies. */
export class Consist {
  readonly group = new Group();
  /** centre x, z and heading (cos, sin) of each vehicle, for the light their windows throw on snow */
  readonly spots: Vector4[] = Array.from({ length: CARS + 1 }, () => new Vector4(1e6, 1e6, 1, 0));
  head = { x: 0, z: 0, a: 0 };
  private readonly sets: Record<Part, InstancedMesh[]>;
  private readonly m = new Matrix4();
  private readonly r = new Matrix4();

  constructor(parts: TrainParts, shadows: boolean) {
    const make = (p: Part, n: number): InstancedMesh[] =>
      parts[p].map(({ geometry, material }) => {
        const im = new InstancedMesh(geometry, material, n);
        im.frustumCulled = false;
        im.castShadow = shadows;
        im.receiveShadow = shadows;
        this.group.add(im);
        return im;
      });
    this.sets = {
      Car: make('Car', CARS),
      Loco: make('Loco', 1),
      Bogie: make('Bogie', (CARS + 1) * 2),
      Wheelset: make('Wheelset', (CARS + 1) * 4),
    };
  }

  static readonly length = LOCO.length + CARS * (CAR.length + GAP);

  /** s is where the front of the engine stands on the line, y the height of the rail top. */
  place(path: Path, s: number, y: number): void {
    const set = (p: Part, i: number): void =>
      this.sets[p].forEach((im) => im.setMatrixAt(i, this.m));
    let front = s;
    for (let i = 0; i <= CARS; i++) {
      const v = i === 0 ? LOCO : CAR;
      const mid = front - v.length / 2;
      const f = path.at(mid + v.pivot);
      const b = path.at(mid - v.pivot);
      const a = Math.atan2(-(f.z - b.z), f.x - b.x);
      const x = (f.x + b.x) / 2;
      const z = (f.z + b.z) / 2;
      this.m.makeRotationY(a).setPosition(x, y, z);
      set(i === 0 ? 'Loco' : 'Car', i === 0 ? 0 : i - 1);
      this.spots[i]?.set(x, z, Math.cos(a), Math.sin(a));
      if (i === 0) this.head = { ...path.at(front), a };
      [f, b].forEach((q, k) => {
        this.m.makeRotationY(q.a).setPosition(q.x, y, q.z);
        set('Bogie', i * 2 + k);
        for (let w = 0; w < 2; w++) {
          const at = mid + (k ? -v.pivot : v.pivot) + (w ? -AXLE : AXLE);
          const p = path.at(at);
          // rolling without slipping: the angle is the distance over the radius
          this.r.makeRotationZ(-((at % (2 * Math.PI * WHEEL)) / WHEEL));
          this.m
            .makeRotationY(p.a)
            .setPosition(p.x, y + WHEEL, p.z)
            .multiply(this.r);
          set('Wheelset', i * 4 + k * 2 + w);
        }
      });
      front -= v.length + GAP;
    }
    for (const list of Object.values(this.sets))
      for (const im of list) im.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    for (const list of Object.values(this.sets)) for (const im of list) im.dispose();
  }
}

/** Light of the carriage windows and of the headlamps, added to any lit material that lies on snow. */
export const POOL_HEAD = /* glsl */ `
uniform vec4 uCars[${CARS + 1}];uniform vec3 uHeadP;uniform vec2 uHeadD;uniform float uGlow,uCarY;varying vec3 vPool;
vec3 pools(vec3 p){vec3 c=vec3(0);float dy=clamp((p.y-uCarY+14.)/14.,0.,1.);
 for(int i=1;i<${CARS + 1};i++){vec2 d=p.xz-uCars[i].xy;float u=d.x*uCars[i].z-d.y*uCars[i].w,v=abs(d.x*uCars[i].w+d.y*uCars[i].z);
  if(v>46.||abs(u)>30.)continue;float s=.5+v*.12;float bars=.72+.28*cos((u)*3.272)*exp(-v*.10);
  c+=vec3(1.,.62,.36)*smoothstep(12.8+s*3.,12.-s*2.,abs(u))*smoothstep(1.,2.4,v)*bars*(.95/(1.+pow(v*.17,2.2)));}
 vec3 h=p-uHeadP;float f=dot(h.xz,uHeadD),w=length(h.xz-uHeadD*f);
 if(f>0.)c+=vec3(1.,.90,.72)*smoothstep(.34,.0,w/(f+4.))*exp(-f*.012)*1.5/(1.+f*.018)*exp(-max(0.,h.y-1.)*.22);
 return c*dy*uGlow;}
`;
