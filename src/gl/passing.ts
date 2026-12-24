import {
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type IUniform,
  type Texture,
} from 'three';
import { NOISE, SKY } from './glsl';

/** Seeded, so the same wood stands in the same place every night. */
export function random(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const VERT = /* glsl */ `
in vec4 aPlace;in vec4 aKind;out vec2 vUv;out vec4 vK;out float vZ;out float vX;out float vH;flat out vec2 vCell;
uniform float uDist,uBlur,uCoast,uLake,uFull;uniform vec2 uDens;
void main(){
 float z=aPlace.y,s=aPlace.z;
 // where the cliff is close, only low scrub finds a foothold between the rails and the edge
 z=mix(z,-4.3-mod(-z,2.1),uFull);s*=mix(1.,.40,uFull);float span=-z*2.7+90.;
 float x=mod(aPlace.x*span-uDist,span)-span*.5;
 float w=12.*s,h=24.*s;
 // a spruce fills three quarters of its cell: the empty margins need not be drawn
 float trim=aKind.x<5.5||(aKind.x>13.5&&aKind.x<14.5)?.78:1.;
 float house=step(7.5,aKind.x)*step(aKind.x,11.5)+step(14.5,aKind.x);
 float dens=mix(uDens.x,uDens.y,house);
 // inland trees thin out where the lake or the cliff begins; the coast keeps bare trees and scrub only
 float spruce=step(aKind.x,5.5)+step(13.5,aKind.x)*step(aKind.x,14.5);
 if(uCoast>.5&&(spruce>.5||house>.5||-z>15.5))dens=0.;
 if(uFull>.5&&aKind.x<11.5)dens=0.;
 if(uLake>.5&&-z>30.)dens=0.;
 float on=step(aKind.y,dens);
 float g=mix(-2.5,-3.4,smoothstep(20.,120.,-z));
 vec3 p=vec3(x+position.x*(w*trim+uBlur*2.),g-.4*s+(position.y+.5)*h,z);
 vUv=vec2(position.x*(w*trim+uBlur*2.)/w,position.y+.5);
 vK=aKind;vCell=vec2(mod(aKind.x,8.),aKind.x<8.?1.:0.);vZ=-z;vX=p.x;vH=p.y;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 if(on<.5)gl_Position=vec4(2.,2.,2.,1.);
}
`;
const FRAG = /* glsl */ `
precision highp float;
in vec2 vUv;in vec4 vK;in float vZ;in float vX;in float vH;flat in vec2 vCell;out vec4 o;
uniform sampler2D uMap,uLit,uForm;uniform float uBlur,uOwn,uTown;uniform vec4 uLampP[4];uniform vec3 uLampC[4];
${NOISE}${SKY}
vec2 cell(vec2 p){return (vCell+clamp(p,.004,.996))/vec2(8.,2.);}
void main(){
 float bw=uBlur/12.;vec4 c=vec4(0);float l=0.;
 float flip=vK.z>.5?-1.:1.,near=smoothstep(110.,60.,vZ),close=smoothstep(46.,30.,vZ);
 vec2 p=vec2(vUv.x*flip+.5,vUv.y);
 vec2 px=vec2(textureSize(uMap,0))/vec2(8.,2.),dx=dFdx(vUv)*px,dy=dFdy(vUv)*px;float lod=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))-.3);
 // most of a tree's cell is air: ask a very small copy of the picture first
 if(textureLod(uMap,cell(p),5.).a<.004)discard;
 // The picture knows its own shape: how far every twig stands towards us. Follow the look into it, from the
 // nearest branches to the farthest, and the tree turns as it goes by. Far off the turn is less than a pixel.
 vec3 f=vec3(.5);
 if(close>0.){vec2 look=clamp(vec2(vX*flip,(vH-1.8)*.5)/vZ,-1.3,1.3)*close;float d=.36;
  // a slightly blurred depth keeps every bough whole; the last step lands between the two sides of its surface
  float was=d,gap=0.;for(int i=0;i<8;i++){float t=textureLod(uForm,cell(p-look*d),2.4).b-.5;if(t>=d){d=mix(d,was,clamp((t-d)/max(t-d+gap,1e-3),0.,1.));break;}gap=d-t;was=d;d-=.09;}
  p-=look*d;}
 if(near>0.)f=textureLod(uForm,cell(p),.6).rgb;
 float house=step(7.5,vK.x)*step(vK.x,11.5)+step(14.5,vK.x);
 // the shutter smears only what is near enough to move by more than a pixel while it is open
 int n=vZ<18.?7:vZ<46.?4:1;
 for(int i=0;i<n;i++){float u=p.x+(n>1?float(i)/float(n-1)-.5:0.)*bw*flip;if(u<.004||u>.996)continue;
  vec2 uv=cell(vec2(u,p.y));vec4 t=textureLod(uMap,uv,lod);c+=vec4(t.rgb*t.a,t.a);if(house>.5)l+=textureLod(uLit,uv,max(0.,lod-1.)).r*t.a;}
 c/=float(n);l/=float(n);if(c.a<.008)discard;
 vec3 a=c.rgb/c.a;
 vec3 hz=skyCol(normalize(vec3(.3,.02,-1.)));
 vec3 N=vec3((f.r*2.-1.)*flip,f.g*2.-1.,0.);N.z=sqrt(max(.04,1.-dot(N.xy,N.xy)));N=normalize(N);
 float moon=mix(1.,.34+1.15*max(0.,dot(N,normalize(vec3(-.75,.45,.5)))),near),sun=mix(1.,.55+.8*max(0.,dot(N,normalize(vec3(.6,.3,-.2)))),near);
 // what stands deeper in the crown gets less of the sky
 moon*=mix(1.,.62+.55*smoothstep(-.28,.22,f.b-.5),near);
 vec3 col=a*vec3(.30,.46,.47)*.62*(1.-uDay)*moon+a*vec3(1.0,.62,.44)*.42*uDay*sun;
 // our own windows reach the first trees, and every lamp we pass lights its neighbours
 col+=a*vec3(1.,.66,.38)*uOwn*exp(-(vZ-5.)*.13)*.30*(1.-uDay)*smoothstep(7.,1.,abs(vH-1.2))*mix(1.,.35+.9*N.z,near);
 for(int i=0;i<4;i++){vec3 q=vec3(vX,vH,-vZ)-uLampP[i].xyz;float qq=dot(q,q);col+=a*uLampC[i]*(2.6/(3.+qq))*mix(1.,.25+1.5*max(0.,dot(N,-q)/sqrt(qq+.01)),near);}
 col=mix(col,hz,1.-exp(-vZ/mix(620.,500.,uDay)));
 col+=l*house*vec3(1.,.63,.33)*2.4*(.55+.9*vK.w)*(1.-uDay)*step(.12,vK.w*uTown);
 o=vec4(ok(col),1.)*c.a;}
`;

/** Pictures standing at real distances. Only x ever changes, so one back-to-front order is enough. */
export class Passing {
  readonly scene = new Scene();
  private readonly geo = new InstancedBufferGeometry();
  private readonly mat: ShaderMaterial;

  constructor(
    map: Texture,
    lit: Texture,
    form: Texture,
    shared: Record<string, IUniform>,
    few: boolean,
  ) {
    const r = random(606);
    const rows: { z: number; x: number; s: number; k: number; d: number }[] = [];
    const put = (
      n: number,
      z0: number,
      z1: number,
      kinds: number[],
      s0: number,
      s1: number,
      bias = 1,
    ) => {
      for (let i = 0; i < n; i++) {
        const z = z0 + (z1 - z0) * r() ** bias;
        rows.push({
          z: -z,
          x: r(),
          s: s0 + (s1 - s0) * r(),
          k: kinds[Math.floor(r() * kinds.length)] ?? 0,
          d: r(),
        });
      }
    };
    const k = few ? 0.6 : 1;
    put(16 * k, 9, 17, [6, 7, 12, 13, 12, 13], 0.8, 1.15);
    put(26 * k, 11, 28, [0, 1, 2, 3, 4, 5, 6, 14, 14], 0.75, 1.05);
    put(120 * k, 34, 120, [0, 1, 2, 3, 4, 5, 6], 0.8, 1.15, 1.4);
    put(360 * k, 120, 620, [0, 1, 2, 3, 5, 5], 0.85, 1.25, 1.3);
    put(12, 24, 29, [9, 10], 1, 1);
    put(26, 34, 170, [8, 9, 10, 8, 9, 15, 11], 1, 1.1);
    rows.sort((a, b) => a.z - b.z);
    const place = new Float32Array(rows.length * 4);
    const kind = new Float32Array(rows.length * 4);
    rows.forEach((o, i) => {
      place.set([o.x, o.z, o.s, 0], i * 4);
      kind.set([o.k, o.d, o.k > 7 && o.k !== 14 ? 0 : r(), r()], i * 4);
    });
    const q = new PlaneGeometry(1, 1);
    this.geo.index = q.index;
    this.geo.setAttribute('position', q.getAttribute('position'));
    this.geo.setAttribute('aPlace', new InstancedBufferAttribute(place, 4));
    this.geo.setAttribute('aKind', new InstancedBufferAttribute(kind, 4));
    this.geo.instanceCount = rows.length;
    this.mat = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: {
        ...shared,
        uMap: { value: map },
        uLit: { value: lit },
        uForm: { value: form },
        uDens: { value: [0.8, 0.5] },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      premultipliedAlpha: true,
      depthTest: false,
      depthWrite: false,
    });
    const m = new Mesh(this.geo, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }

  density(trees: number, houses: number): void {
    const d = (this.mat.uniforms.uDens as IUniform<number[]>).value;
    d[0] = trees;
    d[1] = houses;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
