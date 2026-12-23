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
 vec2 u=vU;vec3 c=along(u);
 vec3 b=vec3(0);vec2 a=vec2(1.,uRes.x/uRes.y);
 for(int l=3;l<7;l++){float r=pow(2.,float(l))/uRes.x*.9;for(int i=0;i<4;i++){float t=float(i)*1.571+float(l)*.6;b+=textureLod(uTex,u+vec2(cos(t),sin(t))*a*r,float(l)).rgb;}}
 c=mix(c,b/16.,uBloom);
 // a train on the next track: dark flank, a race of lit windows, gaps between the carriages
 if(uCover>0.&&uCover<1.){
  float w=1.9;float x0=mix(1.45,-1.45-w,uCover);float x=(u.x-.5)*2.;float in_=smoothstep(x0-.10,x0+.02,x)*smoothstep(x0+w*1.25+.10,x0+w*1.25-.02,x);
  float X=u.x*4.2+uRun;float seg=fract(X*.62),car=fract(X*.62/9.);float y=u.y;
  // one window: rounded corners, a steel lip, curtains drawn a little way, a berth or an open door inside
  float r=h11(floor(X*.62)),q=h11(floor(X*.62)+7.3);vec2 w2=vec2((seg-.44)/.33,(y-.545)/.175);
  float d=length(max(abs(w2)-vec2(.80,.76),0.))-.22,open=smoothstep(.10,-.06,d),lip=smoothstep(.20,.12,d)*smoothstep(-.02,.10,d);
  float rib=.5+.5*sin(y*310.);vec3 k=vec3(.004,.013,.0125)+vec3(.010,.022,.021)*smoothstep(.2,.9,y)*(.8+.2*rib*step(y,.34))+vec3(.05,.07,.068)*exp(-pow((y-.80)*34.,2.));
  k+=vec3(.42,.20,.14)*.35*smoothstep(.24,.245,y)*smoothstep(.295,.29,y);k+=vec3(.10,.125,.12)*lip;
  float cloth=smoothstep(mix(.28,.70,q),mix(.28,.70,q)+.10,abs(w2.x)),fold=.55+.45*sin(w2.x*46.+q*9.);
  float lamp=r<.22?.05:r<.5?.45:1.1;vec3 in2=vec3(1.,.66,.39)*(.35+.75*smoothstep(-.9,.9,w2.y)+.9*exp(-dot(w2-vec2(q-.5,.8),w2-vec2(q-.5,.8))*3.));
  in2*=mix(1.,.16,smoothstep(.05,.0,abs(w2.y+.18)-.09)*step(.35,q))*mix(1.,.30,smoothstep(.02,-.02,w2.y+.62));
  in2=mix(in2,vec3(.62,.13,.07)*fold*(.5+.5*smoothstep(-1.,.8,w2.y)),cloth);k=mix(k,in2*lamp,open);
  k+=vec3(1.,.66,.39)*.05*exp(-abs(y-.54)*4.);
  k*=mix(1.,.12,smoothstep(.011,.007,car)+smoothstep(.992,.996,car)); // the bellows between two carriages
c=mix(c,k/uExp*1.4,in_);}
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
