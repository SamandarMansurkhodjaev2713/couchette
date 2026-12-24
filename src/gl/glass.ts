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
import { DROPS, type Fog } from './fog';
import { NOISE } from './glsl';

const VERT = /* glsl */ `
out vec2 vU;out vec3 vP;
void main(){vU=uv;vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const FRAG = /* glsl */ `
precision highp float;
in vec2 vU;in vec3 vP;out vec4 o;
uniform sampler2D uOut,uRef,uWipe;uniform vec2 uRes,uSize;uniform float uTop,uFog,uRefl,uLamp,uTime,uLod;uniform vec3 uEyeIn,uLampTint,uSky,uTwin;uniform vec3 uLampC[4];uniform vec4 uLampP[4];uniform vec4 uDrop[DROPS];uniform float uBlow,uGust,uDry,uDay;uniform vec2 uSun;
${NOISE}
vec3 blur(vec2 s,float lod,float r){vec3 c=vec3(0);float a=h21(gl_FragCoord.xy)*6.283;
 for(int i=0;i<7;i++){float k=sqrt((float(i)+.5)/7.),t=a+float(i)*2.4;c+=textureLod(uOut,s+vec2(cos(t),sin(t)*uRes.x/uRes.y)*k*r,lod).rgb;}return c/7.;}
// Drops of condensation. xy is the slope of the water, z how much of the pixel it covers, w its dark upper rim.
// A drop hangs: it is flat at the top, full at the bottom, and never quite round.
vec4 beads(vec2 p,float cell,float dens,float seed){vec2 g=p/cell,i=floor(g),f=fract(g)-.5;float r=h21(i+seed);if(r>dens)return vec4(0);
 vec2 c=(h22(i+seed*2.)-.5)*.42;float R=(.12+.30*pow(h21(i+seed+5.),1.6))*(.84+.32*n2(f*5.+i*3.1));vec2 d=f-c;d.y*=d.y>0.?1.18:.90;d.x*=1.+.35*max(d.y,0.)/R;
 float l=length(d);if(l>R)return vec4(0);float q=l/R,y=sqrt(1.-q*q);return vec4(-d/R*(1.15-y*.55),smoothstep(1.,.80,q),smoothstep(.55,1.,q)*smoothstep(-.3,.9,d.y/R));}
// a drop that grew too heavy: it has run down a little, waits, and has left a clean wavering path with crumbs of water
vec4 run(vec2 p,out float path){path=0.;float cw=.052,i=floor(p.x/cw);float r=h11(i*1.31+4.);if(r>.42)return vec4(0);
 float x=p.x-(i+.3+.4*h11(i+9.))*cw+.0035*sin(p.y*31.+i*4.)*n1(p.y*9.+i)+.0012*sin(p.y*140.+i);
 float top=uTop-.02-.25*h11(i+2.),creep=fract(uTime*.0045*(.4+r)+h11(i+31.));creep=floor(creep*9.)/9.+smoothstep(.0,.22,fract(creep*9.))/9.;
 float head=top-.62*uSize.y*creep;float w=.0019+.0012*h11(i+7.);
 if(p.y<top&&p.y>head){path=smoothstep(w,w*.55,abs(x));vec4 b=beads(vec2(x+.5*.0042,p.y*.8+i),.0042,.34,i+3.);b.xy+=vec2(-x/w*.35,0.)*path;return vec4(b.xy*max(b.z,path*.35),max(b.z,path*.35),b.w)*step(abs(x),w);}
 vec2 d=vec2(x,(p.y-head)*(p.y>head?.55:1.))/(w*1.5);float l=length(d);if(l>1.)return vec4(0);return vec4(-d*(1.15-sqrt(1.-l*l)*.55),smoothstep(1.,.8,l),smoothstep(.6,1.,l)*step(0.,d.y));}
void main(){
 vec2 s=gl_FragCoord.xy/uRes;vec2 px=1./vec2(768.,768.*uSize.y/uSize.x);
 float w=texture(uWipe,vU).r;
 float wx=texture(uWipe,vU+vec2(px.x*3.,0)).r-texture(uWipe,vU-vec2(px.x*3.,0)).r,wy=texture(uWipe,vU+vec2(0,px.y*3.)).r-texture(uWipe,vU-vec2(0,px.y*3.)).r;
 vec2 e=min(vU,1.-vU)*uSize;float edge=min(e.x,e.y);
 float br=n2(vP.xy*5.+3.)*.6+n2(vP.xy*17.)*.25+n2(vP.xy*90.)*.15;
 // the wind of a train going the other way tears the mist off in long rags
 float rag=n2(vec2(vP.x*3.,vP.y*34.))*.5+n2(vec2(vP.x*9.,vP.y*130.))*.3+br*.2;
 float gone=uGust*smoothstep(.0,.16,vU.x-uBlow+.42*(rag-.5));
 // the sun dries the pane from where it stands: the mist draws back in lobes, single drops stay the longest
 float dq=uDry*1.95-.80*min(1.25,length((vU-uSun)*vec2(1.,.72)))-.34*br-.12*n2(vP.xy*230.),dry=smoothstep(.0,.20,dq),late=smoothstep(.10,.42,dq);
 float film=uFog*(.78+.34*br)+smoothstep(.20,.0,edge+.10*(br-.5))*.62;film=clamp(film,0.,1.)*(1.-w*.985)*(1.-gone*.93)*(1.-dry);
 // pushed water collects along the border of a stroke
 float rim=clamp(length(vec2(wx,wy))*1.5,0.,1.)*(1.-dry)*(1.-gone*.7);
 float cold=clamp(uFog*(1.-gone)*1.1+smoothstep(.26,.02,edge)*.8,0.,1.)*(1.-late),wet=1.-late,path;vec4 b=run(vP.xy,path)*(1.-w)*wet;path*=(1.-w)*wet;film*=1.-path*.86;
 // drops that ran from under a hand: a hanging head, longer the faster it goes
 for(int i=0;i<DROPS;i++){vec4 D=uDrop[i];if(D.z<=0.)continue;vec2 d=(vU-D.xy)*uSize/D.z;d.y*=d.y>0.?mix(.72,.42,D.w):1.;float l=length(d);if(l<1.)b=vec4(-d*(1.15-sqrt(1.-l*l)*.55),smoothstep(1.,.8,l),smoothstep(.6,1.,l)*step(0.,d.y))*wet;}
 if(b.z<=0.)b=beads(vP.xy,.0125,(.07*wet+.10*cold)*(1.-path)*(1.-w*.9)+.4*rim,1.);if(b.z<=0.)b=beads(vP.xy,.0062,(.10*wet+.16*cold)*(1.-w*.94)+.45*rim,7.);if(b.z<=0.){b=beads(vP.xy,.0031,(.10*wet+.42*cold)*(1.-w)+.4*rim,17.);b.z*=.45;}
 // somebody leaned on the pane: five finger ends. Skin leaves a film the mist does not like to settle on
 float mark=0.,ridge=0.;{vec2 c=vP.xy-vec2(uSize.x*.5-.19,uTop-.255);c=mat2(.94,.34,-.34,.94)*c;if(abs(c.x)<.08&&abs(c.y)<.08)for(int i=0;i<5;i++){float k=float(i);
  vec2 d=c-(i<4?vec2(-.030+k*.0215,.030-.0075*(k-1.2)*(k-1.2)):vec2(-.058,-.030)),z=d/vec2(.0072+.0008*h11(k),.0100);float l=length(z);if(l>1.3)continue;
  float t=length((d-vec2(.001,-.0035))*vec2(1.,.72))/.00095+n2(d*420.)*1.3,in_=smoothstep(1.05,.75,l+.35*(n2(d*300.+k)-.5));mark+=in_;ridge+=in_*(.5+.5*sin(6.2832*t))*(1.-smoothstep(.35,.9,fwidth(t)));}}
 mark*=(1.-gone)*wet;film*=1.-mark*(.34+.30*ridge);
 vec2 off=b.xy*b.z*.085+vec2(wx,wy)*.005;
 vec3 clear=textureLod(uOut,s+off*vec2(1.,uRes.x/uRes.y),b.z*1.2).rgb;
 // without the milk a night has its full range again: the dark is dark, a lamp is a lamp
 clear*=mix(1.,.66+.95*smoothstep(.012,.11,dot(clear,vec3(.3,.59,.11))),w*uFog*wet);
 vec3 soft=film>.012?blur(s,uLod+3.,.030)*.62+blur(s,uLod+4.6,.075)*.38:vec3(0);
 // the film scatters whatever light falls on it, from both sides
 vec3 milk=uSky*.10+uLampTint*uLamp*.075+uTwin*.045+vec3(.0345,.0405,.0365)*(.86+.28*br);
 // the warm air it came from: a night light somewhere behind the pillow
 milk+=vec3(.034,.021,.012)*(1.-uDay)*smoothstep(.95,.0,length((vU-vec2(.5,.36))*vec2(.85,1.)));
 for(int i=0;i<4;i++){vec2 q=vP.xy-mix(uEyeIn.xy,uLampP[i].xy,uEyeIn.z/(uEyeIn.z-uLampP[i].z));milk+=uLampC[i]*.19*exp(-dot(q,q)*5.);}
 vec3 c=mix(clear,soft*.84+milk,film*(1.-b.z*.92));c+=milk*mark*(1.-film)*(.10+.22*ridge);
 // each drop is a lens: a dark rim above, a gathered glint of the lamps below
 vec3 lens=uSky*.35+uLampTint*uLamp*.16+uTwin*.25+vec3(.006,.010,.010);for(int i=0;i<4;i++)lens+=uLampC[i]*.10*exp(-abs(uLampP[i].x-vP.x)*.5);
 c*=1.-.46*b.w*b.z*(1.-.6*uLamp);c+=b.z*(pow(max(b.y,0.),3.)*.9+.05)*lens;
 {vec2 q=b.xy-vec2(.42,-.46);c+=b.z*uLampTint*uLamp*(.20*exp(-dot(q,q)*26.)+.018*(1.-b.w));}
 vec3 V=normalize(uEyeIn-vP);float F=(.16+.80*pow(max(1.-abs(V.z),0.),5.))*(1.-uDry); // two panes, four surfaces
 vec3 r=texture(uRef,s+off*.4).rgb;
 c=c*(1.-F)+r*F*uRefl*(1.-film*.75);
 c*=1.-.55*smoothstep(.030,.0,edge)*(1.-uDry);
 o=vec4(ok(c),1.);}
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
    uTop: IUniform<number>;
    /** where the torn edge of the mist stands, 0..1 across; and how much of it stays torn */
    uBlow: IUniform<number>;
    uGust: IUniform<number>;
    uDry: IUniform<number>;
    uSun: IUniform<Vector2>;
    uDrop: IUniform<Vector4[]>;
  };

  constructor(win: Vector4, fog: Fog, shared: Record<string, IUniform>) {
    const w = win.x * 2;
    const h = win.z - win.y;
    this.u = {
      uOut: { value: null },
      uRef: { value: null },
      uWipe: { value: fog.texture },
      uRes: { value: new Vector2(1, 1) },
      uSize: { value: new Vector2(w, h) },
      uFog: { value: 0 },
      uRefl: { value: 1 },
      uLod: { value: 0 },
      uTop: { value: win.z },
      uBlow: { value: 1.3 },
      uGust: { value: 0 },
      uDry: { value: 0 },
      uSun: { value: new Vector2(0.6, 0.6) },
      uDrop: { value: fog.drops },
    };
    const g = new PlaneGeometry(w, h);
    g.translate(0, (win.y + win.z) / 2, -0.004);
    const m = new ShaderMaterial({
      glslVersion: GLSL3,
      defines: { DROPS },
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
