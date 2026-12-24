import {
  Color,
  DoubleSide,
  GLSL3,
  Group,
  Mesh,
  ShaderMaterial,
  Vector3,
  type Object3D,
  type Texture,
} from 'three';
import { NOISE } from './glsl';
import { eachMesh, metres } from './room';
import type { Job } from './slices';

const VERT = /* glsl */ `
out vec3 vP;out vec3 vN;out vec2 vL;out vec3 vW;
void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);vL=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}
`;
const FRAG = /* glsl */ `
precision highp float;
in vec3 vP;in vec3 vN;in vec2 vL;in vec3 vW;out vec4 o;
uniform sampler2D uBake;uniform vec3 uCol,uOn,uSky;uniform float uEmit,uRough,uSoft,uPlat;uniform vec3 uEyeW;
${NOISE}
void main(){
 vec3 N=normalize(vN),V=normalize(uEyeW-vW);if(dot(N,V)<0.)N=-N;
 float l=texture(uBake,vL).r;l*=l*6.;
 bool inside=vP.z>.035;float slot=floor(vP.x/2.12+.5);
 float on=slot<-.5?uOn.x:slot>.5?uOn.z:uOn.y;
 vec3 c=uCol;
 // the side of a carriage that has done this run all winter: seams, rivets, streaks below the windows, salt from below
 float dirt=0.,ice=0.;
 if(!inside&&uRough<.45){
  float px=max(fwidth(vP.x),fwidth(vP.y));
  float sx=(fract(vP.x/2.12+.5)-.5)*2.12;float seam=abs(abs(sx)-1.06+.0);
  vec2 g=vec2(seam-.03,(fract(vP.y/.055)-.5)*.055);float rv=smoothstep(.0085+px,.0085-px,length(g))*step(vP.y,2.5);
  vec2 g2=vec2((fract(vP.x/.07)-.5)*.07,vP.y-.84);rv=max(rv,smoothstep(.008+px,.008-px,length(g2)));
  float lip=length(g)/.0085;N=normalize(N+rv*vec3(g/.0085,0.)*.8);
  c*=1.-.65*smoothstep(.004+px,.0,seam);c*=1.-.35*smoothstep(1.7,1.,lip)*(1.-rv);
  float streak=n2(vec2(vP.x*34.,vP.y*1.2))*.6+n2(vec2(vP.x*9.,vP.y*.6))*.5;
  float under=smoothstep(.945,.92,vP.y)*smoothstep(-.1,.9,vP.y)*smoothstep(.84,.5,abs(sx));
  dirt=clamp(under*smoothstep(.45,.85,streak)*.75+smoothstep(.9,-.35,vP.y+.35*n2(vP.xy*vec2(3.,2.)))*(.45+.5*n2(vP.xy*vec2(23.,31.))),0.,1.);
  ice=smoothstep(.55,.8,n2(vec2(vP.x*5.,1.))+.25*n2(vP.xy*40.)-.2)*smoothstep(.940,.946,vP.y)*smoothstep(.975+.03*n2(vec2(vP.x*22.,3.)),.960,vP.y)*step(abs(sx),.8);
  c=mix(c,vec3(.20,.215,.205)*(.6+.5*streak),dirt*.62);c=mix(c,vec3(.80,.88,.90),ice);}
 c*=uSoft>.5?.72+.5*n2(vP.xz*vec2(300.,300.)+vP.y*220.):.95+.08*n2(vP.xy*60.);
 vec3 col;
 if(inside&&abs(slot)<1.5){col=c*(vec3(1.,.72,.48)*on*(4.9*l/(1.+2.1*l)+.10)+uSky*(.10+.10*smoothstep(1.4,0.,vP.z))+vec3(.0016,.0026,.0026));col+=uEmit*vec3(1.,.74,.46)*(on*8.+.01);}
 else{ // lacquer outside: platform lamps above, a dark reflection of our own side below
  vec3 R=reflect(-V,N);float F=(.05+.95*pow(1.-clamp(dot(N,V),0.,1.),5.))*(1.-.8*dirt)*(1.-ice);
  col=c*(vec3(.80,.94,.88)*l*.42*uPlat+uSky*.5)+F*(uSky*1.6+vec3(.8,.94,.88)*uPlat*.55*smoothstep(.55,.75,R.y)*smoothstep(.95,.8,R.y));
  col+=vec3(.9,.98,.92)*uPlat*pow(max(dot(N,normalize(V+vec3(.1,1.4,.8))),0.),60.)*.10;}
 o=vec4(ok(col),1.);}
`;
const TINT: Record<string, [string, number, boolean]> = {
  lacquer: ['#0c4643', 0.3, false],
  laminate: ['#c98775', 0.5, false],
  ceiling: ['#d5d1c4', 0.6, false],
  alu: ['#a6adab', 0.3, false],
  steel: ['#c5ccca', 0.2, false],
  linen: ['#dddbd2', 0.9, true],
  wool: ['#a5402f', 0.9, true],
  mattress: ['#174f4b', 0.9, true],
  seat: ['#b84f3b', 0.9, true],
  rubber: ['#0d1010', 0.8, false],
  floor: ['#33251f', 0.8, false],
  bulb: ['#ffe2b8', 0.4, false],
  band: ['#eda793', 0.4, false],
  mirror: ['#6f8a86', 0.1, false],
  china: ['#e8ece8', 0.2, false],
};

/** The carriage that stands beside ours. Each compartment dims on its own: uOn is seat, couchette, sleeper. */
export class Twin {
  readonly group = new Group();
  readonly on = new Vector3(0.12, 1, 0.12);
  readonly sky = new Color(0.02, 0.04, 0.042);
  readonly eye = new Vector3();
  private readonly platform = { value: 1 };
  private readonly trash: { dispose(): void }[] = [];

  static *build(glb: Object3D, bake: Texture): Job<Twin> {
    const twin = new Twin();
    const all: [Mesh, string][] = [];
    eachMesh(glb, (m, name) => all.push([m, name]));
    for (const [m, name] of all) {
      yield;
      twin.dress(m, name, bake);
    }
    // its side stands 2.3 m from our glass, on the next track
    twin.group.position.set(0, 0, -2.3);
    twin.group.scale.z = -1;
    return twin;
  }

  private dress(m: Mesh, name: string, bake: Texture): void {
    const [tint, rough, soft] = TINT[name] ?? ['#888888', 0.5, false];
    const g = metres(m);
    const mat = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: VERT,
      fragmentShader: FRAG,
      side: DoubleSide,
      uniforms: {
        uBake: { value: bake },
        uCol: { value: new Color(tint) },
        uOn: { value: this.on },
        uSky: { value: this.sky },
        uEmit: { value: name === 'bulb' ? 1 : 0 },
        uRough: { value: rough },
        uSoft: { value: soft ? 1 : 0 },
        uPlat: this.platform,
        uEyeW: { value: this.eye },
      },
    });
    const mesh = new Mesh(g, mat);
    this.group.add(mesh);
    this.trash.push(g, mat);
  }

  dispose(): void {
    this.trash.forEach((t) => t.dispose());
  }
}
