import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  GLSL3,
  Group,
  InterleavedBufferAttribute,
  Matrix3,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  Vector4,
  type IUniform,
  type MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { NOISE, SKY } from './glsl';
import type { Job } from './slices';

/** What a packed number has to be divided by to become 0..1 or -1..1 again. */
const FULL: Record<string, number> = {
  Int8Array: 127,
  Uint8Array: 255,
  Int16Array: 32767,
  Uint16Array: 65535,
};

// prettier-ignore
type Twelve = [number, number, number, number, number, number, number, number, number, number, number, number];

/** Unpacks quantised attributes so that shaders can read real metres. */
export function metres(mesh: Mesh): BufferGeometry {
  mesh.updateWorldMatrix(true, false);
  const w = mesh.matrixWorld.elements;
  const place = [w[0], w[1], w[2], w[4], w[5], w[6], w[8], w[9], w[10], w[12], w[13], w[14]];
  const turn = [...new Matrix3().getNormalMatrix(mesh.matrixWorld).elements, 0, 0, 0];
  const g = new BufferGeometry();
  const src = mesh.geometry as BufferGeometry;
  for (const name of ['position', 'normal', 'uv', 'color']) {
    const a = src.getAttribute(name);
    if (!a) continue;
    const n = name === 'color' ? 3 : a.itemSize;
    const out = new Float32Array(a.count * n);
    // straight from the packed numbers: asking for every component by name takes ten times as long
    const { array } = a;
    const wide = a instanceof InterleavedBufferAttribute;
    const [step, from] = wide ? [a.data.stride, a.offset] : [a.itemSize, 0];
    const top = a.normalized ? (FULL[array.constructor.name] ?? 1) : 1;
    const bend = name === 'position' ? place : name === 'normal' ? turn : null;
    if (bend) {
      const [a0, a1, a2, b0, b1, b2, c0, c1, c2, d0, d1, d2] = bend as Twelve;
      for (let i = 0, o = 0, q = from; i < a.count; i++, o += 3, q += step) {
        const x = (array[q] ?? 0) / top;
        const y = (array[q + 1] ?? 0) / top;
        const z = (array[q + 2] ?? 0) / top;
        const [X, Y, Z] = [
          a0 * x + b0 * y + c0 * z + d0,
          a1 * x + b1 * y + c1 * z + d1,
          a2 * x + b2 * y + c2 * z + d2,
        ];
        const k = bend === turn ? 1 / (Math.hypot(X, Y, Z) || 1) : 1;
        out[o] = X * k;
        out[o + 1] = Y * k;
        out[o + 2] = Z * k;
      }
    } else
      for (let i = 0; i < a.count; i++)
        for (let k = 0; k < n; k++) out[i * n + k] = (array[i * step + from + k] ?? 0) / top;
    g.setAttribute(name, new BufferAttribute(out, n));
  }
  g.setIndex(src.index);
  return g;
}

export const eachMesh = (root: Object3D, fn: (m: Mesh, name: string) => void): void =>
  root.traverse((o) => {
    if (o instanceof Mesh) fn(o, (o.material as MeshStandardMaterial).name);
  });

const VERT = /* glsl */ `
out vec3 vP;out vec3 vN;out vec2 vL;out vec3 vW;
uniform float uTime,uSwing;
#ifdef SHELL
uniform float uShell;
#endif
void main(){vec3 p=position;
#ifdef SHELL
 p+=normal*uShell;
#endif
#ifdef CLOTH
 // the hem swings with the body of the carriage, the rail it hangs from does not
 float k=smoothstep(2.12,1.1,p.y);p.x+=uSwing*k*k*.9+sin(uTime*1.3+p.x*9.)*.0025*k;p.z+=sin(uTime*1.9+p.x*24.)*.0035*k+abs(uSwing)*k*.15;
#endif
 vP=p;vN=normal;vL=uv;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}
`;
const FRAG = /* glsl */ `
precision highp float;
in vec3 vP;in vec3 vN;in vec2 vL;in vec3 vW;out vec4 o;
uniform sampler2D uBake;uniform vec3 uCol;uniform float uRough,uMetal;
uniform vec3 uSky,uLampTint;uniform float uLamp,uAmb,uFlash;uniform vec4 uWin;uniform vec4 uLampP[4];uniform vec3 uLampC[4];
#ifdef SHELL
uniform float uShell;
#endif
#ifdef PLATE
uniform sampler2D uPlate;
#endif
uniform vec3 uTwin,uMoon;uniform float uTwinX;uniform vec3 uEyeIn;uniform vec3 uBulb;
${NOISE}${SKY}
float sdWin(vec2 p){vec2 c=vec2(0.,(uWin.y+uWin.z)*.5),h=vec2(uWin.x,(uWin.z-uWin.y)*.5);vec2 q=abs(p-c)-h+uWin.w;return length(max(q,0.))+min(max(q.x,q.y),0.)-uWin.w;}
// Twill: threads p metres wide crossing on a diagonal. Fades out before it can shimmer.
float twill(vec2 q,float p){q/=p;float f=1.-smoothstep(.25,.7,max(fwidth(q.x),fwidth(q.y)));
 float r=floor(q.y);float over=step(.5,fract((floor(q.x)+r)*.25));
 float warp=sin(3.14159*fract(q.x)),weft=sin(3.14159*fract(q.y));return mix(.62,mix(warp*(.55+.45*weft),weft*(.55+.45*warp),over),f);}
void main(){
 vec3 N=normalize(vN);vec3 V=normalize(uEyeIn-vP);if(dot(N,V)<0.)N=-N;
 vec3 col=uCol;float rough=uRough;vec3 P=vP;
#if KIND==1 // laminate: fine speckle, wiped streaks
 float s=n2(P.zy*420.)*.5+n2(P.zy*130.)*.5;col*=.93+.14*s;rough+=.16*(n2(P.zy*vec2(3.,9.))-.4);
#elif KIND==2 // brushed metal, dulled where hands and luggage have been
 float s=n2(vec2(P.x*14.+P.z*9.,P.y*900.));col*=.90+.16*s;rough+=.12*(s-.5);
 {vec2 q=vec2(P.x+P.z*.7,P.y+P.z*.4);float sc=0.;for(int i=0;i<3;i++){float a=float(i)*1.9+.5;vec2 u=mat2(cos(a),sin(a),-sin(a),cos(a))*q*vec2(1.);float ln=n2(vec2(u.x*22.+float(i)*7.,u.y*2600.));float fw=fwidth(u.y*2600.);
   sc+=smoothstep(.90,.97,ln)*smoothstep(.5,.7,n2(u*31.+float(i)*3.))*(1.-smoothstep(.8,2.2,fw));}
  float hand=smoothstep(.42,.75,n2(q*9.+2.));rough+=.16*hand+.18*sc;col*=1.-.14*hand+.22*sc;}
#elif KIND==3 // wool blanket: twill under a raised nap
 vec2 q=vec2(P.x,P.z-P.y*.8);float tw=twill(q,.0042);float w=n2(q*vec2(900.,520.))*.55+n2(q*170.)*.45;
 col*=(.50+.62*tw)*(.72+.52*w)*(.90+.2*n2(q*9.));N=normalize(N+vec3(w-.5,0.,n2(q*vec2(520.,900.))-.5)*.03);
 // fibres standing off the surface catch light at a glancing angle
 col*=1.+.9*pow(1.-max(dot(N,V),0.),3.);
#elif KIND==4 // linen: plain weave and pressed-in creases
 vec2 q=vec2(P.x,P.z-P.y*.8);float tw=twill(q,.0016);col*=(.80+.26*tw)*(.95+.10*(n2(q*vec2(38.,19.))-.5));
 float e=.004;float h0=n2(q*vec2(21.,34.)),hx=n2((q+vec2(e,0.))*vec2(21.,34.)),hy=n2((q+vec2(0.,e))*vec2(21.,34.));N=normalize(N+vec3(h0-hx,0.,h0-hy)*1.3);
#elif KIND==5 // lacquered steel, orange peel
 rough+=.10*(n2(P.xy*160.)-.5)+.10*n2(P.xy*7.);col*=.96+.08*n2(P.xy*5.);
 // hand-painted steel is never flat: long shallow waves bend what it reflects
 {vec2 q=P.xy*vec2(5.,8.)+P.z*6.;float h0=n2(q);N=normalize(N+vec3(h0-n2(q+vec2(.05,0.)),h0-n2(q+vec2(0.,.08)),0.)*.55);}
#elif KIND==6 // curtain
 vec2 q=vec2(vL.x*2.2,P.y);float tw=twill(q,.0034);col*=(.52+.60*tw)*(.86+.28*n2(vec2(q.x*900.,P.y*300.)))*(.9+.2*n2(vec2(q.x*30.,P.y*4.)));
#elif KIND==7
 col*=.80+.30*n2(P.xz*260.);
#elif KIND==10 // wool yarn, two strands twisted together
 col*=.74+.34*sin((P.x+P.z*1.3+P.y)*2600.)*(1.-smoothstep(.0003,.0009,fwidth(P.x+P.z)))+.2*n2(P.xz*700.);
#elif KIND==8 // enamelled plate: letters a hair above the ground, chipped corners
 {vec4 pl=texture(uPlate,vL);if(pl.a<.5)discard;col=pl.rgb;float e=.0004;N=normalize(N+vec3(n2(P.xy*60.)-.5,n2(P.xy*60.+9.)-.5,0.)*.05);rough+=.1*n2(P.xy*400.);}
#endif
 vec2 t=clamp(vL,.0005,.9995);t.x/=3.;
 float sk=texture(uBake,t).r,lp=texture(uBake,t+vec2(1./3.,0)).r,ao=texture(uBake,t+vec2(2./3.,0)).r;sk*=sk*4.;lp*=lp*4.;ao*=ao;
#if KIND==8
 sk=.30;lp=.30;ao=.95;
#endif
#ifdef SHELL
 // the nap: tufts stand on the twill, thinner towards their tips
 float nap;{vec2 q=vec2(P.x,P.z-P.y*.8)/.00115;q+=vec2(n2(q*.23),n2(q*.23+5.))*1.4*uShell/.004;float fw=max(fwidth(q.x),fwidth(q.y));vec2 c=floor(q);float h=h21(c),k=uShell/.0042;
  vec2 f=fract(q)-.5-(h22(c+3.)-.5)*.5;nap=smoothstep(.42*(1.-k*.6),.10,length(f))*step(k*.92,h);nap=mix(nap,.30*(1.-k),smoothstep(.45,1.1,fw));
  ao*=.78+.3*k;}
#endif
 float open=.25+.75*ao;
 vec3 L=uSky*sk+uLampTint*uLamp*lp*1.5+vec3(.0045,.0085,.0085)*uAmb*ao;
 // Lamps outside: a ray from this point to the lamp either passes through the glass or it does not.
 vec3 sp=vec3(0);float bounce=0.;
 for(int i=0;i<4;i++){vec3 C=uLampC[i];if(max(C.r,max(C.g,C.b))<.0005)continue;
  vec3 l=uLampP[i].xyz-P;float k=P.z/(P.z-uLampP[i].z);vec2 h=mix(P.xy,uLampP[i].xy,k);
  float soft=.010+.10*k/(1.-k*.8);float m=smoothstep(soft,-soft,sdWin(h));
  float d2=dot(l,l);vec3 ld=l/sqrt(d2);float nl=max(dot(N,ld),0.);
#if KIND==3||KIND==4||KIND==10
  nl=max(dot(N,ld)+.12,0.)/1.12; // light grazing along cloth sinks into it and does not break into flecks
#endif
#ifdef THIN
  nl=nl*.7+.38*max(-dot(N,ld),0.)+.10;
#endif
  L+=C*m*nl*open*34./(d2+14.);bounce+=max(C.r,C.g)*smoothstep(12.,1.,abs(uLampP[i].x));
  vec3 H=normalize(ld+V);float a=rough*rough+.02;float nh=max(dot(N,H),0.);sp+=C*m*pow(nh,2./(a*a)*.5+1.)*(.12/a)*step(.0,nl)*5./(d2+6.);}
 L+=vec3(.9,.72,.55)*bounce*.035*ao;
 // the moon stands high on the right and draws the window across the blanket
 {const vec3 M=vec3(.42,.40,-.82);float t=P.z/-M.z;float m=smoothstep(.014,-.014,sdWin(P.xy+M.xy*t));L+=uMoon*m*max(dot(N,M)*1.05,0.)*open;}
 // the lit train alongside is a wide soft source
 {float k=P.z/(P.z+2.3);vec2 h=mix(P.xy,vec2(uTwinX,1.55),k);float m=smoothstep(.34,-.30,sdWin(h));vec3 l=normalize(vec3(uTwinX*.6,1.55,-2.3)-P);L+=uTwin*m*(max(dot(N,l),0.)*.8+.12)*open;}
 vec3 dif=col*(1.-uMetal*.88)*L;
 // what a polished edge can see: the window, the lamp, or the dark
 vec3 R=reflect(-V,N);float F=mix(.045,.62,uMetal);F+=(1.-F)*pow(1.-max(dot(N,V),0.),5.)*(1.-rough*.8);
 vec3 env=vec3(.0025,.004,.004)+uLampTint*uLamp*.10*smoothstep(-.4,1.,R.y)+uTwin*.05;
 // chrome has no colour of its own: the lit ceiling above, the blanket below, the dark door between them
 env+=uMetal*uLamp*(uLampTint*.34*smoothstep(.08,.40,R.y)*smoothstep(1.05,.55,R.y)+vec3(.20,.045,.026)*smoothstep(-.05,-.5,R.y));
 if(R.z<-.02){float k=P.z/-R.z;vec2 h=P.xy+R.xy*k;env+=(uSky*.55+skyCol(normalize(vec3(R.xy,-abs(R.z))))*uAmb*.8+uTwin*.5)*smoothstep(rough*.5+.02,-rough*.5-.02,sdWin(h));}
 vec3 bl=uBulb-P;vec3 bd=normalize(bl);float bh=max(dot(R,bd),0.);env+=uLampTint*uLamp*pow(bh,2./(pow(rough,3.)+.002))*2.4;
#if KIND==3||KIND==4||KIND==6||KIND==7||KIND==10
 env*=.08;sp*=.1; // cloth scatters, it does not mirror the bulb
#endif
 vec3 c=dif+env*F*mix(vec3(1),col*1.4,uMetal)*(.35+.65*ao)+sp*F*2.;
#if KIND==9 // the bulb itself
 c=uLampTint*(uLamp*9.+.02)*step(P.x,0.)+uLampTint*.02;
#endif
 c+=uFlash*vec3(1.,.93,.86)*(sk*1.6+.02);
#ifdef SHELL
 o=vec4(c*(1.+uShell*70.),nap*.85);
#else
 o=vec4(c,1.);
#endif
}
`;

interface Look {
  kind: number;
  rough: number;
  metal?: number;
  thin?: boolean;
  tint?: string;
}
const LOOKS: Record<string, Look> = {
  lacquer: { kind: 5, rough: 0.3, tint: '#0d4a47' },
  laminate: { kind: 1, rough: 0.46, tint: '#c07f70' },
  ceiling: { kind: 1, rough: 0.7, tint: '#cfcbbd' },
  alu: { kind: 2, rough: 0.36, metal: 1, tint: '#a9b0ae' },
  steel: { kind: 2, rough: 0.16, metal: 1, tint: '#c9cfcd' },
  rubber: { kind: 0, rough: 0.8, tint: '#0c0f0f' },
  linen: { kind: 4, rough: 0.95, tint: '#d6d4cb' },
  wool: { kind: 3, rough: 1, tint: '#a5402f' },
  mattress: { kind: 7, rough: 1, tint: '#14504c' },
  floor: { kind: 7, rough: 0.8, tint: '#33251f' },
  net: { kind: 7, rough: 0.9, thin: true, tint: '#d9d0bd' },
  paper: { kind: 0, rough: 0.9, tint: '#e6a896' },
  bottle: { kind: 0, rough: 0.08, tint: '#1f4f3f' },
  bulb: { kind: 9, rough: 0.5, tint: '#ffe2b8' },
  yarn: { kind: 10, rough: 1, tint: '#d9bf98' },
  curtain: { kind: 6, rough: 1, thin: true, tint: '#c2523f' },
};

export interface RoomUniforms extends Record<string, IUniform> {
  uSky: IUniform<Color>;
  uLampTint: IUniform<Color>;
  uLamp: IUniform<number>;
  uAmb: IUniform<number>;
  uFlash: IUniform<number>;
  uWin: IUniform<Vector4>;
  uTwin: IUniform<Color>;
  uTwinX: IUniform<number>;
  uMoon: IUniform<Color>;
  uEyeIn: IUniform<Vector3>;
  uBulb: IUniform<Vector3>;
  uSwing: IUniform<number>;
}

/** The compartment: baked bounce light, plus outside lamps projected through the real window hole. */
export class Room {
  readonly group = new Group();
  readonly u: RoomUniforms;
  private readonly trash: { dispose(): void }[] = [];

  private constructor(shared: Record<string, IUniform>, win: Vector4, bulb: Vector3) {
    this.u = {
      ...shared,
      uSky: { value: new Color(0.1, 0.17, 0.18) },
      uLampTint: { value: new Color(1, 0.68, 0.42) },
      uLamp: { value: 0 },
      uAmb: { value: 1 },
      uFlash: { value: 0 },
      uWin: { value: win },
      uTwin: { value: new Color(0, 0, 0) },
      uTwinX: { value: 0 },
      uMoon: { value: new Color(0, 0, 0) },
      uEyeIn: { value: new Vector3() },
      uBulb: { value: bulb },
      uSwing: { value: 0 },
    };
  }

  static *build(
    glb: Object3D,
    bakes: Record<string, Texture>,
    shared: Record<string, IUniform>,
    win: Vector4,
    bulb: Vector3,
    few: boolean,
  ): Job<Room> {
    const room = new Room(shared, win, bulb);
    const all: [Mesh, string][] = [];
    eachMesh(glb, (m, name) => all.push([m, name]));
    for (const [m, name] of all) {
      yield;
      room.dress(m, name, bakes, few);
    }
    room.group.add(room.plate(win));
    return room;
  }

  /** Gives one piece of the model its cloth, steel or lacquer. */
  private dress(m: Mesh, name: string, bakes: Record<string, Texture>, few: boolean): void {
    const look = LOOKS[name];
    if (!look) return;
    const isCloth = name === 'curtain';
    let owner: Object3D | null = m;
    while (owner && !(owner.name in bakes)) owner = owner.parent;
    const g = metres(m);
    const mat = new ShaderMaterial({
      glslVersion: GLSL3,
      defines: {
        KIND: look.kind,
        ...(look.thin ? { THIN: 1 } : {}),
        ...(isCloth ? { CLOTH: 1 } : {}),
      },
      uniforms: {
        ...this.u,
        uBake: { value: bakes[owner?.name ?? 'Room'] },
        uCol: { value: new Color(look.tint) },
        uRough: { value: look.rough },
        uMetal: { value: look.metal ?? 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: DoubleSide,
    });
    const out = new Mesh(g, mat);
    out.frustumCulled = false;
    this.group.add(out);
    this.trash.push(g, mat);
    if (name !== 'wool') return;
    // four thin skins over the blanket carry the tips of its fibres
    const skins = few ? 2 : 4;
    for (let i = 1; i <= skins; i++) {
      const fur = mat.clone();
      fur.uniforms = { ...mat.uniforms, uShell: { value: (0.0042 * i) / skins } };
      fur.defines = { ...mat.defines, SHELL: 1 };
      fur.transparent = true;
      fur.depthWrite = false;
      const skin = new Mesh(g, fur);
      skin.frustumCulled = false;
      skin.renderOrder = i;
      this.group.add(skin);
      this.trash.push(fur);
    }
  }

  /** The enamel plate every old carriage has under its window, and one line that only ours has. */
  private plate(win: Vector4): Mesh {
    const c = document.createElement('canvas');
    [c.width, c.height] = [1024, 128];
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    const draw = (): void => {
      const g = c.getContext('2d');
      if (!g) return;
      g.clearRect(0, 0, 1024, 128);
      g.fillStyle = '#e4e8df';
      g.beginPath();
      g.roundRect(2, 2, 1020, 124, 16);
      g.fill();
      g.strokeStyle = '#123f3d';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(13, 13, 998, 102, 9);
      g.stroke();
      g.fillStyle = '#123f3d';
      g.textAlign = 'center';
      g.font = '760 33px Overpass, Arial, sans-serif';
      g.fillText('Nicht hinauslehnen. È pericoloso sporgersi. Не высовываться.', 512, 56, 920);
      g.font = '640 30px Overpass, Arial, sans-serif';
      g.fillText('The cows have seen it all before.', 512, 97, 900);
      for (const x of [34, 990]) {
        g.fillStyle = '#7c8784';
        g.beginPath();
        g.arc(x, 64, 11, 0, 7);
        g.fill();
        g.fillStyle = '#1b2523';
        g.fillRect(x - 9, 62, 18, 4);
      }
      t.needsUpdate = true;
    };
    draw();
    void document.fonts.load('760 33px Overpass', 'Нe').then(draw);
    const w = 0.3;
    const g = new PlaneGeometry(w, w / 8);
    g.translate(Math.max(-0.42, -win.x + 0.17), win.z + 0.092, 0.1006);
    const mat = new ShaderMaterial({
      glslVersion: GLSL3,
      defines: { KIND: 8, PLATE: 1 },
      uniforms: {
        ...this.u,
        uBake: { value: null },
        uPlate: { value: t },
        uCol: { value: new Color('#ffffff') },
        uRough: { value: 0.22 },
        uMetal: { value: 0 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: DoubleSide,
    });
    this.trash.push(g, mat, t);
    return new Mesh(g, mat);
  }

  dispose(): void {
    this.trash.forEach((t) => t.dispose());
  }
}
