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
 c*=uSoft>.5?.72+.5*n2(vP.xz*vec2(300.,300.)+vP.y*220.):.95+.08*n2(vP.xy*60.);
 vec3 col;
 if(inside&&abs(slot)<1.5){col=c*(vec3(1.,.72,.48)*on*(5.2*l/(1.+1.6*l)+.10)+uSky*(.10+.10*smoothstep(1.4,0.,vP.z))+vec3(.0016,.0026,.0026));col+=uEmit*vec3(1.,.74,.46)*(on*8.+.01);}
 else{ // lacquer outside: platform lamps above, a dark reflection of our own side below
  vec3 R=reflect(-V,N);float F=.05+.95*pow(1.-max(dot(N,V),0.),5.);
  col=c*(vec3(.80,.94,.88)*l*.42*uPlat+uSky*.5)+F*(uSky*1.6+vec3(.8,.94,.88)*uPlat*.55*smoothstep(.55,.75,R.y)*smoothstep(.95,.8,R.y));
  col+=vec3(.9,.98,.92)*uPlat*pow(max(dot(N,normalize(V+vec3(.1,1.4,.8))),0.),60.)*.10;}
 o=vec4(col,1.);}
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

  constructor(glb: Object3D, bake: Texture) {
    eachMesh(glb, (m, name) => {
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
    });
    // its side stands 2.3 m from our glass, on the next track
    this.group.position.set(0, 0, -2.3);
    this.group.scale.z = -1;
  }

  dispose(): void {
    this.trash.forEach((t) => t.dispose());
  }
}
