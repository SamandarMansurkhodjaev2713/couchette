import {
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Vector4,
  type BufferGeometry,
  type Object3D,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import { NOISE } from './glsl';
import type { Path, Spot } from './path';
import type { Job } from './slices';
import { eachMesh, metres } from './room';

export const CARS = 9;
const CAR = { length: 25.6, pivot: 9 };
const LOCO = { length: 18.2, pivot: 5.4 };
const GAP = 0.9;
const AXLE = 1.28;
const WHEEL = 0.46;
const SLACK = 0.17;

type Part = 'Car' | 'Loco' | 'Bogie' | 'Wheelset';
export type TrainParts = Record<
  Part,
  { geometry: BufferGeometry; material: MeshStandardMaterial }[]
>;

const PAINT: Record<string, [string, number, number]> = {
  body: ['#0f4f4b', 0.24, 0.1],
  roof: ['#6d7674', 0.7, 0],
  dark: ['#0f1314', 0.8, 0],
  window: ['#1a1410', 0.2, 0],
  frame: ['#b3bab8', 0.34, 0.8],
  band: ['#eda793', 0.32, 0],
  snow: ['#dfe8e8', 0.95, 0],
  wheel: ['#6a706f', 0.32, 0.8],
  head: ['#fff4dc', 0.3, 0],
  tail: ['#3a0c0a', 0.3, 0],
};

/** A polished edge far away can answer the moon with a single blinding pixel. Its brightness is held, its colour kept. */
const TAME =
  'float sum=dot(outgoingLight,vec3(.3,.6,.1));outgoingLight=sum<1e4?max(outgoingLight,0.)*min(1.,2.6/max(sum,1e-4)):vec3(0.);\n#include <opaque_fragment>';

/** How much of the open sky the paint mirrors: little in the valley, more above the gorge. */
export const sheen = { value: 0.5 };
/** The night sky as a formula instead of a picture: the paint asks it directly and nothing has to be prepared. */
const SHEEN = `
uniform float uSheen;
vec3 nightSky(vec3 d,float r){return mix(vec3(.05,.10,.105),vec3(.012,.03,.034),smoothstep(-.6*r,.6+.5*r,d.y))+vec3(.084,.105,.10)*smoothstep(.5*r,-.12-.5*r,d.y);}`;
const MIRROR = `#include <lights_fragment_maps>
 {vec3 up=inverseTransformDirection(geometryNormal,viewMatrix),ray=inverseTransformDirection(normalize(mix(reflect(-geometryViewDir,geometryNormal),geometryNormal,material.roughness*material.roughness)),viewMatrix);
 irradiance+=3.1416*nightSky(up,1.)*uSheen;radiance+=nightSky(ray,material.roughness)*uSheen;}`;

/** At the rim of a thin triangle the colour of its corners is guessed beyond both of them and may come out negative. */
const RIM = 'diffuseColor=clamp(diffuseColor,0.,1.);';

/** Forty winters: salt and snow dust thrown up from the track, rain lines down the sides, snow on the ledges. */
const weather = (s: WebGLProgramParametersWithUniforms): void => {
  s.uniforms.uSheen = sheen;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vObj,vObN;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;vObN=normal;');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vObj,vObN;${NOISE}${SHEEN}`)
    .replace('#include <lights_fragment_maps>', MIRROR)
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
       ${RIM}
       {vec3 q=vObj;float up=abs(normalize(vObN).y);float a=n2(vec2(q.x*1.7,q.y*2.6)+q.z*3.),b=n2(vec2(q.x*9.+q.z*5.,q.y*4.));
        float salt=smoothstep(2.1,.75,q.y+.5*(a-.5)+.25*(b-.5))*.52;
        float rain=smoothstep(.58,.86,n2(vec2(q.x*7.+q.z*2.,q.y*.45)))*.16*(1.-up);
        float drift=smoothstep(.72,.92,up)*smoothstep(.30,.55,a)*step(1.,q.y);
        diffuseColor.rgb*=1.-rain;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.34,.33),salt*(.55+.6*b));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.72,.73),drift*.9);}`,
    )
    .replace('#include <opaque_fragment>', TAME)
    .replace(
      '#include <roughnessmap_fragment>',
      '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.35*n2(vObj.xy*3.1)*smoothstep(3.,1.,vObj.y),0.,1.);',
    );
};

/** One set of materials for both outside views; the windows know which compartment they belong to. */
export function* trainParts(glb: Object3D): Job<TrainParts> {
  const parts: TrainParts = { Car: [], Loco: [], Bogie: [], Wheelset: [] };
  const mats = new Map<string, MeshStandardMaterial>();
  const paint = (name: string, open: boolean): MeshStandardMaterial => {
    const key = open ? `open-${name}` : name;
    const known = mats.get(key);
    if (known) return known;
    const [c, roughness, metalness] = PAINT[name] ?? ['#888888', 0.6, 0];
    const m = new MeshStandardMaterial({
      color: new Color(c),
      roughness,
      metalness,
      vertexColors: true,
    });
    // these sheets were folded in the workshop with either face outwards; the card turns the normal
    if (open) m.side = DoubleSide;
    if (!['window', 'head', 'tail', 'snow'].includes(name)) m.onBeforeCompile = weather;
    if (name === 'head') m.emissive.set('#ffe9c4').multiplyScalar(14);
    if (name === 'tail') {
      // only the end of the train carries red
      m.emissive.set('#ff2a1a');
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vLast;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>\nvLast=step(${CARS - 1.5},float(gl_InstanceID))*step(position.x,0.);`,
          );
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vLast;')
          .replace(
            '#include <emissivemap_fragment>',
            'totalEmissiveRadiance*=vLast*5.;\n#include <emissivemap_fragment>',
          );
      };
    }
    if (name === 'window') {
      m.emissive.set('#ffffff');
      m.onBeforeCompile = (s) => {
        s.uniforms.uSheen = sheen;
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vObj;varying float vCar;')
          .replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nvObj=position;vCar=float(gl_InstanceID);',
          );
        s.fragmentShader = s.fragmentShader
          .replace(
            '#include <common>',
            `#include <common>\nvarying vec3 vObj;varying float vCar;float hw(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*4375.85);}${SHEEN}`,
          )
          .replace('#include <lights_fragment_maps>', MIRROR)
          .replace('#include <opaque_fragment>', TAME)
          .replace('#include <color_fragment>', `#include <color_fragment>\n${RIM}`)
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
    mats.set(key, m);
    return m;
  };
  const all: [Mesh, string][] = [];
  eachMesh(glb, (m, name) => all.push([m, name]));
  for (const [m, name] of all) {
    yield;
    let o: Object3D | null = m;
    while (o && !(o.name in parts)) o = o.parent;
    if (o)
      parts[o.name as Part].push({
        geometry: metres(m),
        // a carriage also has an uncut shell two millimetres in front of its glass: that one stays culled
        material: paint(
          name,
          name === 'roof' || name === 'frame' || (name === 'body' && o.name === 'Loco'),
        ),
      });
  }
  return parts;
}

/** The whole train on one line: every bogie sits on the curve, every body hangs between two bogies. */
export class Consist {
  readonly group = new Group();
  /** centre x, z and heading (cos, sin) of each vehicle, for the light their windows throw on snow */
  readonly spots: Vector4[] = Array.from({ length: CARS + 1 }, () => new Vector4(1e6, 1e6, 1, 0));
  readonly head: Spot = { x: 0, z: 0, a: 0 };
  private readonly f: Spot = { x: 0, z: 0, a: 0 };
  private readonly b: Spot = { x: 0, z: 0, a: 0 };
  private readonly w: Spot = { x: 0, z: 0, a: 0 };
  private readonly all: InstancedMesh[];
  private readonly sets: Record<Part, InstancedMesh[]>;
  private readonly m = new Matrix4();
  private readonly r = new Matrix4();

  constructor(parts: TrainParts, shaded = false) {
    const make = (p: Part, n: number): InstancedMesh[] =>
      parts[p].map(({ geometry, material }) => {
        const im = new InstancedMesh(geometry, material, n);
        im.frustumCulled = false;
        im.receiveShadow = shaded;
        this.group.add(im);
        return im;
      });
    this.sets = {
      Car: make('Car', CARS),
      Loco: make('Loco', 1),
      Bogie: make('Bogie', (CARS + 1) * 2),
      Wheelset: make('Wheelset', (CARS + 1) * 4),
    };
    this.all = Object.values(this.sets).flat();
  }

  static readonly length = LOCO.length + CARS * (CAR.length + GAP);

  /**
   * s is where the front of the engine stands on the line, y the height of the rail top.
   * `pulled` is how far the engine has moved since it stood still: every coupling has a hand's
   * width of slack, so the carriages start one after another and each gets its own knock.
   */
  place(path: Path, s: number, y: number, pulled = 1e3): void {
    let front = s;
    for (let i = 0; i <= CARS; i++) {
      const v = i === 0 ? LOCO : CAR;
      const tight = pulled - i * SLACK;
      const late =
        tight < 0 ? -tight : tight < 1 ? 0.05 * Math.exp(-tight * 5) * Math.sin(tight * 21) : 0;
      const mid = front - v.length / 2 + late;
      path.at(mid + v.pivot, this.f);
      path.at(mid - v.pivot, this.b);
      const { f, b } = this;
      const a = Math.atan2(-(f.z - b.z), f.x - b.x);
      const x = (f.x + b.x) / 2;
      const z = (f.z + b.z) / 2;
      this.m.makeRotationY(a).setPosition(x, y, z);
      if (i === 0) this.set('Loco', 0);
      else this.set('Car', i - 1);
      this.spots[i]?.set(x, z, Math.cos(a), Math.sin(a));
      if (i === 0) {
        path.at(front, this.head);
        this.head.a = a;
      }
      for (let k = 0; k < 2; k++) {
        const q = k ? b : f;
        this.m.makeRotationY(q.a).setPosition(q.x, y, q.z);
        this.set('Bogie', i * 2 + k);
        for (let w = 0; w < 2; w++) {
          const at = mid + (k ? -v.pivot : v.pivot) + (w ? -AXLE : AXLE);
          const p = path.at(at, this.w);
          // rolling without slipping: the angle is the distance over the radius
          this.r.makeRotationZ(-((at % (2 * Math.PI * WHEEL)) / WHEEL));
          this.m
            .makeRotationY(p.a)
            .setPosition(p.x, y + WHEEL, p.z)
            .multiply(this.r);
          this.set('Wheelset', i * 4 + k * 2 + w);
        }
      }
      front -= v.length + GAP;
    }
    for (const im of this.all) im.instanceMatrix.needsUpdate = true;
  }

  private set(p: Part, i: number): void {
    for (const im of this.sets[p]) im.setMatrixAt(i, this.m);
  }

  dispose(): void {
    for (const im of this.all) im.dispose();
  }
}

/** Light of the carriage windows and of the headlamps, added to any lit material that lies on snow. */
export const POOL_HEAD = /* glsl */ `
uniform vec4 uCars[${CARS + 1}];uniform vec3 uHeadP;uniform vec2 uHeadD;uniform float uGlow,uCarY;varying vec3 vPool;
vec3 pools(vec3 p){vec3 c=vec3(0);float dy=clamp((p.y-uCarY+14.)/14.,0.,1.)*smoothstep(12.,3.,p.y-uCarY);
 for(int i=1;i<${CARS + 1};i++){vec2 d=p.xz-uCars[i].xy;float u=d.x*uCars[i].z-d.y*uCars[i].w,v=abs(d.x*uCars[i].w+d.y*uCars[i].z);
  if(v>46.||abs(u)>30.)continue;float s=.5+v*.12;float bars=.72+.28*cos((u)*3.272)*exp(-v*.10);
  c+=vec3(1.,.62,.36)*smoothstep(12.8+s*3.,12.-s*2.,abs(u))*smoothstep(1.,2.4,v)*bars*(.95/(1.+pow(v*.17,2.2)));}
 vec3 h=p-uHeadP;float f=dot(h.xz,uHeadD),w=length(h.xz-uHeadD*f);
 if(f>0.)c+=vec3(1.,.90,.72)*smoothstep(.34,.0,w/(f+4.))*exp(-f*.012)*1.5/(1.+f*.018)*exp(-max(0.,h.y-1.)*.22);
 return c*dy*uGlow;}
`;
