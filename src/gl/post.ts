import {
  GLSL3,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { NOISE } from './glsl';

const FRAG = /* glsl */ `
precision highp float;
in vec2 vU;out vec4 o;
uniform sampler2D uTex;uniform vec2 uRes;uniform float uExp,uBloom,uCover,uTime,uRun;uniform float uDayP;
${NOISE}
float lum(vec3 c){c*=uExp;return sqrt(dot(c/(1.+c),vec3(.3,.59,.11)));}
// Bright windows on a dark night leave steps that samples alone do not hide: look along the edge.
vec3 along(vec2 u){vec2 p=1./vec2(textureSize(uTex,0));vec3 m=textureLod(uTex,u,0.).rgb;
 float a=lum(textureLod(uTex,u+p*vec2(-.5,.5),0.).rgb),b=lum(textureLod(uTex,u+p*vec2(.5,.5),0.).rgb),c=lum(textureLod(uTex,u+p*vec2(-.5,-.5),0.).rgb),d=lum(textureLod(uTex,u+p*vec2(.5,-.5),0.).rgb),e=lum(m);
 float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));if(hi-lo<max(.035,hi*.13))return m;
 vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));if(max(abs(g.x),abs(g.y))<.45*(hi-lo))return m; // a lone bright speck has no edge to follow
 g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.06,.02)),-3.,3.)*p;
 vec3 q=.5*(textureLod(uTex,u+g*-.1667,0.).rgb+textureLod(uTex,u+g*.1667,0.).rgb),w=q*.5+.25*(textureLod(uTex,u-g*.5,0.).rgb+textureLod(uTex,u+g*.5,0.).rgb);
 float l=lum(w);return l<lo||l>hi?q:w;}
vec3 tone(vec3 x){ // filmic shoulder with a slightly lifted, green-leaning toe
 x=max(x*uExp,0.);x=x*(1.+x*.045)/(1.+x*.62);return x;}
void main(){
 vec2 u=vU;vec3 c=vec3(0);
 float x=u.x*2.-1.-mix(2.72,-2.72,uCover),in_=uCover>0.&&uCover<1.?smoothstep(1.74,1.04,abs(x)):0.;
 // where the passing train hides everything, nothing behind it is worked out
 if(in_<1.){c=along(u);vec3 b=vec3(0);vec2 a=vec2(1.,uRes.x/uRes.y);
 for(int l=3;l<7;l++){float r=pow(2.,float(l))/uRes.x*.9;for(int i=0;i<4;i++){float t=float(i)*1.571+float(l)*.6;b+=textureLod(uTex,u+vec2(cos(t),sin(t))*a*r,float(l)).rgb;}}
 c=mix(c,b/16.,uBloom);}
 // A train on the next track goes by in three quarters of a second. The eye keeps no window of it, only
 // what a long exposure keeps: ribbons of lamplight, a dark flank, the headlamp that comes first.
 if(uCover>0.&&uCover<1.){
  float y=u.y,X=x*min(1.6,1.6*uRes.x/uRes.y)+uRun;
  float fine=n2(vec2(X*.5,y*330.)),slow=n2(vec2(X*.8,y*46.)),beat=.72+.28*sin(X*7.3);
  float pane=smoothstep(.385,.43,y)*smoothstep(.735,.69,y);
  vec3 k=vec3(.006,.017,.016)*(.5+slow)+vec3(.05,.07,.068)*exp(-pow((y-.80)*30.,2.))*(.6+.8*fine)+vec3(.15,.07,.05)*smoothstep(.235,.250,y)*smoothstep(.305,.290,y)*(.6+.6*fine);
  k+=pane*beat*mix(vec3(.50,.11,.06),vec3(1.,.62,.34),smoothstep(.25,.70,slow))*(.20+.75*fine*fine+.35*slow);
  k+=beat*vec3(1.,.70,.42)*(1.1*exp(-pow((y-.655)*75.,2.))+.34*exp(-pow((y-.515)*120.,2.)));
  k+=vec3(1.,.62,.34)*.05*exp(-abs(y-.55)*5.);
  k*=1.-.82*exp(-pow((fract(x*.62+.5)-.5)*13.,2.)); // the bellows between two carriages
  if(y<.24){float dust=smoothstep(.24,.0,y)*(.35+.9*n2(vec2(X*1.7,y*13.)));k=mix(k,vec3(.080,.115,.120),clamp(dust,0.,.85));} // snow thrown up by the wheels
  c=mix(c,k/uExp*1.5,in_);
  vec2 h=vec2((x+1.52)*.9,(y-.35)*2.4);c+=vec3(1.,.74,.46)/uExp*(1.5*exp(-dot(h,h)*26.)+.34*exp(-dot(h,h)*3.2));}
 float v=length((u-.5)*vec2(1.,.92));c*=1.-mix(.42,.16,uDayP)*smoothstep(.35,.85,v);
 c=tone(c);c=pow(c,vec3(1./2.2));
 c+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.020;
 o=vec4(c,1.);}
`;

export class Post {
  readonly u = {
    uTex: { value: null as Texture | null },
    uRes: { value: new Vector2(1, 1) },
    uExp: { value: 1 },
    uBloom: { value: 0.06 },
    uCover: { value: 0 },
    uTime: { value: 0 },
    uRun: { value: 0 },
    uDayP: { value: 0 },
  };
  private readonly scene = new Scene();
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mat = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: this.u,
    vertexShader: 'out vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
  });
  private readonly quad = new PlaneGeometry(2, 2);

  constructor() {
    const m = new Mesh(this.quad, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }

  render(r: WebGLRenderer): void {
    r.setRenderTarget(null);
    r.render(this.scene, this.cam);
  }

  dispose(): void {
    this.quad.dispose();
    this.mat.dispose();
  }
}
