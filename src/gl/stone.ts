import {
  GLSL3,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type Texture,
  type WebGLRenderer,
} from 'three';

/** One repeat of the wall, in metres: sixteen courses high. */
const TILE = [20, 8] as const;

const BAKE = /* glsl */ `
precision highp float;in vec2 v;out vec4 o;uniform vec2 uTile;uniform float uPart;
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// value noise that closes on itself at the edge of the tile
float pn(vec2 p,float f){p*=f;vec2 per=uTile*f,i=floor(p),w=fract(p);w=w*w*(3.-2.*w);
 float a=h2(mod(i,per)+f),b=h2(mod(i+vec2(1,0),per)+f),c=h2(mod(i+vec2(0,1),per)+f),d=h2(mod(i+1.,per)+f);return mix(mix(a,b,w.x),mix(c,d,w.x),w.y);}
// distance to the nearest joint, a number for the stone, how far up its face we are, the height of its course
vec4 stones(vec2 p){float y=p.y/2.+.035*(pn(p,1.)-.5),b=floor(y),f=y-b,lo=0.,hi=.31,k=0.;
 if(f>.31){lo=.31;hi=.50;k=1.;}if(f>.50){lo=.50;hi=.77;k=2.;}if(f>.77){lo=.77;hi=1.;k=3.;}
 float row=mod(b*4.+k,16.),h=(hi-lo)*2.,t=(f-lo)/(hi-lo),n=floor(14.+13.*h1(row*1.7+2.)),len=uTile.x/n;
 float x=p.x/len+h1(row)*7.,i=floor(x),u=x-i;i=mod(i,n);u+=.34*(h2(vec2(i,row))-.5)*sin(3.1416*u);
 float jo=min(min(u,1.-u)*len,min(t,1.-t)*h);jo+=.034*(pn(p,6.)-.5)+.012*(pn(p,19.)-.5);return vec4(jo,h2(vec2(i,row+3.)),t,h);}
float relief(vec2 p){vec4 s=stones(p);float face=smoothstep(.004,.075,s.x);
 return face*(.050+.055*s.y)+face*.050*pn(p+s.y*31.,3.)+.024*pn(p,11.)+.010*pn(p,34.);}
void main(){vec2 p=v*uTile;vec4 s=stones(p);
 if(uPart>.5){float e=.014;float h=relief(p);vec2 g=vec2(relief(p+vec2(e,0.))-h,relief(p+vec2(0.,e))-h)/e;o=vec4(normalize(vec3(-g*.9,1.))*.5+.5,1.);return;}
 float joint=smoothstep(.002,.040,s.x);
 vec3 c=mix(vec3(.74,.83,.82),vec3(.98,.91,.80),h1(s.y*91.))*(.48+.46*s.y);
 c*=.70+.55*pn(p+s.y*17.,2.)*(.6+.8*pn(p,9.));c*=.86+.28*pn(p,27.);
 c=mix(c,vec3(.80,.84,.74),.30*smoothstep(.66,.84,pn(p,5.))*smoothstep(.45,.7,pn(p,17.)));
 c*=mix(.30,1.,joint);c*=mix(1.,.80,smoothstep(.35,.0,s.z)*joint);
 // snow settles where a stone stands proud of the one above it
 float shelf=smoothstep(.66,.95,s.z+.16*(pn(p,13.)-.5))*joint*smoothstep(.35,.75,s.y);
 o=vec4(sqrt(clamp(c,0.,1.)),shelf);}
`;

export interface StoneMaps {
  tone: Texture;
  relief: Texture;
  tile: Vector2;
  dispose(): void;
}

/**
 * Coursed rubble, computed once on the card and kept as two ordinary pictures with mipmaps. The wall
 * is sharp at arm's length and calm across the gorge, and not one byte of it is downloaded.
 */
export async function stoneMaps(
  r: WebGLRenderer,
  few: boolean,
  breath: () => Promise<void>,
): Promise<StoneMaps> {
  const w = few ? 1024 : 1536;
  const tile = new Vector2(...TILE);
  const part = { value: 0 };
  const m = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { uTile: { value: tile }, uPart: part },
    vertexShader: 'out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: BAKE,
    depthTest: false,
    depthWrite: false,
  });
  const g = new PlaneGeometry(2, 2);
  const quad = new Mesh(g, m);
  quad.frustumCulled = false;
  const scene = new Scene().add(quad);
  const cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const out = [0, 1].map(
    () =>
      new WebGLRenderTarget(w, w / 2, {
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
        magFilter: LinearFilter,
        wrapS: RepeatWrapping,
        wrapT: RepeatWrapping,
        anisotropy: Math.min(8, r.capabilities.getMaxAnisotropy()),
      }),
  ) as [WebGLRenderTarget, WebGLRenderTarget];
  r.setRenderTarget(out[0]);
  const ready = r.compileAsync(scene, cam);
  r.setRenderTarget(null);
  await ready;
  for (const [k, t] of out.entries()) {
    await breath();
    part.value = k;
    r.setRenderTarget(t);
    r.render(scene, cam);
    r.setRenderTarget(null);
  }
  g.dispose();
  m.dispose();
  return {
    tone: out[0].texture,
    relief: out[1].texture,
    tile,
    dispose: () => out.forEach((t) => t.dispose()),
  };
}
