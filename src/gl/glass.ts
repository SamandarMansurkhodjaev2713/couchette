import {
  GLSL3,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
  type IUniform,
  type Texture,
  type Vector4,
} from 'three';
import { NOISE } from './glsl';

const VERT = /* glsl */ `
out vec2 vU;out vec3 vP;
void main(){vU=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const FRAG = /* glsl */ `
precision highp float;
in vec2 vU;in vec3 vP;out vec4 o;
uniform sampler2D uOut,uRef,uWipe;uniform vec2 uRes,uSize;uniform float uFog,uRefl,uLamp,uTime,uLod;uniform vec3 uEyeIn,uLampTint,uSky,uTwin;uniform vec3 uLampC[4];uniform vec4 uLampP[4];
${NOISE}
vec3 blur(vec2 s,float lod,float r){vec3 c=vec3(0);float a=h21(gl_FragCoord.xy)*6.283;
 for(int i=0;i<7;i++){float k=sqrt((float(i)+.5)/7.),t=a+float(i)*2.4;c+=textureLod(uOut,s+vec2(cos(t),sin(t)*uRes.x/uRes.y)*k*r,lod).rgb;}return c/7.;}
// beads of water: position, size and slope of the nearest one
vec3 beads(vec2 p,float cell,float dens,float seed){vec2 g=p/cell,i=floor(g),f=fract(g)-.5;float r=h21(i+seed);if(r>dens)return vec3(0);
 vec2 c=(h22(i+seed*2.)-.5)*.5;float R=(.10+.30*h21(i+seed+5.));vec2 d=(f-c)*vec2(1.,.86+.1*h21(i));float l=length(d);if(l>R)return vec3(0);
 float y=sqrt(1.-l*l/(R*R));return vec3(-d/R*(1.12-y*.6),smoothstep(R,R*.75,l));}
void main(){
 vec2 s=gl_FragCoord.xy/uRes;vec2 px=1./vec2(768.,768.*uSize.y/uSize.x);
 float w=texture(uWipe,vU).r;
 float wx=texture(uWipe,vU+vec2(px.x*3.,0)).r-texture(uWipe,vU-vec2(px.x*3.,0)).r,wy=texture(uWipe,vU+vec2(0,px.y*3.)).r-texture(uWipe,vU-vec2(0,px.y*3.)).r;
 vec2 e=min(vU,1.-vU)*uSize;float edge=min(e.x,e.y);
 float br=n2(vP.xy*5.+3.)*.6+n2(vP.xy*17.)*.25+n2(vP.xy*90.)*.15;
 float film=uFog*(.70+.42*br)+smoothstep(.20,.0,edge+.10*(br-.5))*.62;film=clamp(film,0.,1.)*(1.-w*.985);
 // pushed water collects along the border of a stroke
 float rim=clamp(length(vec2(wx,wy))*1.5,0.,1.)*step(.02,uFog+.2);
 vec3 b=beads(vP.xy,.010,.16+.5*rim+.12*uFog,1.);if(b.z<=0.)b=beads(vP.xy,.0046,.13+.45*rim+.25*uFog*(1.-w),7.);
 vec2 off=b.xy*b.z*.085+vec2(wx,wy)*.012;
 vec3 clear=textureLod(uOut,s+off*vec2(1.,uRes.x/uRes.y),b.z*1.2).rgb;
 vec3 soft=blur(s,uLod+3.,.030)*.62+blur(s,uLod+4.6,.075)*.38;
 // the film scatters whatever light falls on it, from both sides
 vec3 milk=uSky*.10+uLampTint*uLamp*.075+uTwin*.045+vec3(.004,.007,.0072);
 for(int i=0;i<4;i++){vec2 q=vP.xy-mix(uEyeIn.xy,uLampP[i].xy,uEyeIn.z/(uEyeIn.z-uLampP[i].z));milk+=uLampC[i]*.16*exp(-dot(q,q)*5.);}
 vec3 c=mix(clear,soft*.92+milk,film*(1.-b.z*.92));
 c+=b.z*(max(b.y,0.)*.20+.02)*(uSky*.35+uLampTint*uLamp*.16+uTwin*.25);
 vec3 V=normalize(uEyeIn-vP);float F=.16+.80*pow(1.-abs(V.z),5.); // two panes, four surfaces
 vec3 r=texture(uRef,s+off*.4).rgb;
 c=c*(1.-F)+r*F*uRefl*(1.-film*.75);
 c*=1.-.55*smoothstep(.030,.0,edge);
 o=vec4(c,1.);}
`;

/** One pane: outside picture, breath, water and the reflection of the room, joined in one place. */
export class Glass {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  readonly u: Record<'uOut' | 'uRef' | 'uWipe', IUniform<Texture | null>> & {
    uRes: IUniform<Vector2>;
    uSize: IUniform<Vector2>;
    uFog: IUniform<number>;
    uRefl: IUniform<number>;
    uLod: IUniform<number>;
  };

  constructor(win: Vector4, wipe: Texture, shared: Record<string, IUniform>) {
    const w = win.x * 2;
    const h = win.z - win.y;
    this.u = {
      uOut: { value: null },
      uRef: { value: null },
      uWipe: { value: wipe },
      uRes: { value: new Vector2(1, 1) },
      uSize: { value: new Vector2(w, h) },
      uFog: { value: 0 },
      uRefl: { value: 1 },
      uLod: { value: 0 },
    };
    const g = new PlaneGeometry(w, h);
    g.translate(0, (win.y + win.z) / 2, -0.004);
    const m = new ShaderMaterial({
      glslVersion: GLSL3,
      uniforms: { ...shared, ...this.u },
      vertexShader: VERT,
      fragmentShader: FRAG,
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
