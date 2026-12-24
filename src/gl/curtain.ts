import {
  CustomBlending,
  GLSL3,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  type WebGLRenderer,
} from 'three';
import { NOISE } from './glsl';

const FRAG = /* glsl */ `
precision highp float;
in vec2 vU;out vec4 o;
uniform vec2 uRes;uniform float uTop,uHem,uFolds,uTime,uDayP,uLampK;
${NOISE}
// Half a curtain, measured in heights of the window from its own side. The cloth keeps its length: what
// is pulled flat loses depth, what is pushed together stands in deep narrow folds.
vec4 cloth(float q,float t,float H,float seed,out float gap){
 float Wf=H*1.06,Wmin=Wf*.24,k=clamp((t+.12)/1.12,0.,1.),px=1./uRes.y;
 float E=(uTop+(uHem-uTop)*k*k*(1.6-.6*k))*Wf+(.010*sin(t*5.2+seed+uTime*.7)+.005*sin(t*11.+seed*2.))*k*min(1.,H);
 gap=q-E;if(gap>px)return vec4(0);
 float A=min(0.,E-Wmin),W=E-A,x=(q-A)/W,r=clamp(W/Wf,0.,1.),s=x+.30*(1.-r)*x*(1.-x);
 float L=Wf/uFolds*1.42,lam=W/uFolds,amp=.30*sqrt(max(L*L-lam*lam,0.)),dens=6.2832*uFolds/W;
 // sewn even at the top, wandering on the way down; the border always lies on the crest of a fold
 float e=(1.-s)*uFolds*L,s1=1.-.060/(uFolds*L),w=.35+.9*k;
#define WANDER(z) (6.2832*uFolds*(z)+(.9*sin((z)*uFolds*1.9+seed*3.)+.5*sin((z)*uFolds*.77+seed))*w+.45*sin(t*2.6+(z)*9.+seed)*k)
 float f0=WANDER(s)-WANDER(s1)+1.2+.05*sin(uTime*1.1+s*6.)*k,f2=2.*f0+.9+.8*sin(s*7.+seed);
 float f=sin(f0)+.30*sin(f2),slope=(cos(f0)+.60*cos(f2))*amp*dens;
 float m=s*uFolds*L,c0=n2(vec2(m*9.+seed,t*2.2+3.));vec2 cr=vec2(n2(vec2(m*9.+.35+seed,t*2.2+3.)),n2(vec2(m*9.+seed,t*2.2+3.25)))-c0;
 vec3 N=normalize(vec3(-slope*.80-cr.x*.55,-cr.y*.35-.05*cos(f0)*k,1.));
 float deep=smoothstep(-1.15,.95,f),ao=.20+.80*deep,sh=smoothstep(-.75,.55,f-.75*sin(f0-1.15)+.25);
 float key=pow(max(dot(N,vec3(-.60,.42,.60)),0.),1.15)*sh*1.12,rim=max(N.x*.80+N.z*.25,0.)*(.4+.6*deep),fall=.55+.75*exp(-(t-.30)*(t-.30)*3.2);
 // twill, thread by thread, gone before it can shimmer
 float p=.0030,fw=max(px*dens*L/6.2832,px)/p;vec2 g=vec2(m+(n2(vec2(m*90.,t*7.))-.5)*.0012,t)/p;
 float over=step(.5,fract((floor(g.x)+floor(g.y))*.25)),wa=abs(sin(3.14159*g.x)),we=abs(sin(3.14159*g.y));
 float tw=mix(.62,mix(we*(.55+.45*wa),wa*(.55+.45*we),over),.75*(1.-smoothstep(.30,.80,fw)));
 float fuzz=n2(vec2(m*620.,t*410.))*.5+n2(vec2(m*140.,t*120.))*.5;
 // a woven border, a double seam, a run of thread
 float band=smoothstep(.050,.052,e)*smoothstep(.090,.088,e)+smoothstep(.100,.1015,e)*smoothstep(.110,.1085,e);
 float seam=exp(-sq((e-.034)/.0030)),st=smoothstep(-.4,.1,sin(t*502.));
 vec3 col=mix(vec3(.375,.070,.043),vec3(.72,.34,.24),band);
 vec3 c=col*(.42+.80*tw)*(.74+.52*fuzz)*(.90+.2*n2(vec2(m*30.,t*3.)))*(1.-.45*seam)+seam*st*.10*vec3(.9,.5,.36);
 vec3 li=vec3(1.,.70,.45)*key*fall*(.62+.9*uLampK)+vec3(.55,.90,.95)*rim*.10+vec3(1.,.78,.62)*ao*.10;
 vec3 r_=c*li*ao*2.;
 // wool lights wool: what falls into a fold comes back red
 r_+=(1.-deep)*(.35+.65*fall)*(.42+.80*tw)*vec3(.060,.0085,.0045);
 r_+=sq(1.-N.z)*key*.10*vec3(1.,.45,.30);
 // with the morning behind it one layer glows and a fold of three does not
 r_+=uDayP*(.10+.55*smoothstep(1.9,.2,abs(slope)*.62))*(.55+.45*tw)*(.7+.5*exp(-(t-.45)*(t-.45)*3.))*vec3(.62,.155,.075)*(1.-.3*band);
 return vec4(r_,smoothstep(px*.8,-px*.8,gap));}
void lay(inout vec4 a,vec4 c,float gap){float sh=.62*exp(-max(gap,0.)/.055)*smoothstep(0.,.06,uTop)*(1.-c.a);
 a=vec4(a.rgb*(1.-sh),a.a+(1.-a.a)*sh);a=mix(a,vec4(c.rgb,1.),c.a);}
void main(){
 float asp=uRes.x/uRes.y,X=vU.x*asp,t=1.-vU.y,H=asp*.5,g;
 vec4 a=vec4(0);vec4 c=cloth(asp-X,t,H,5.,g);lay(a,c,g);c=cloth(X,t,H,1.,g);lay(a,c,g);
 vec2 v=vU-.5;a.rgb*=1.-.35*smoothstep(.35,.85,length(v*vec2(1.,.92)));
 vec3 q=a.rgb*1.25;q=q*(1.+q*.045)/(1.+q*.62);q=pow(q,vec3(1./2.2));q+=(h21(gl_FragCoord.xy+fract(uTime)*91.)-.5)*.018*a.a;
 o=vec4(q,a.a);}
`;

/**
 * The curtain of the compartment. Every jump across the night happens behind it: it is pulled shut, the
 * train is already there, it is pulled open. The hand holds it at the rail; the hem follows later and
 * swings past. Both are springs, so it can be turned round halfway without a start.
 */
export class Curtain {
  private readonly u = {
    uRes: { value: new Vector2(1, 1) },
    uTop: { value: 0 },
    uHem: { value: 0 },
    uFolds: { value: 8 },
    uTime: { value: 0 },
    uDayP: { value: 0 },
    uLampK: { value: 0 },
  };
  private readonly scene = new Scene();
  private readonly cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad = new PlaneGeometry(2, 2);
  private readonly mat = new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: this.u,
    vertexShader: 'out vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: FRAG,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
  });
  private want = 0;
  private v = 0;
  private hv = 0;

  constructor() {
    const m = new Mesh(this.quad, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }

  /** anywhere on the pane */
  get out(): boolean {
    return this.want === 1 || this.u.uTop.value > 0.002 || Math.abs(this.u.uHem.value) > 0.004;
  }
  /** nothing of the window can be seen */
  get shut(): boolean {
    return this.u.uTop.value > 0.985 && this.u.uHem.value > 0.975;
  }
  get closing(): boolean {
    return this.want === 1;
  }
  pull(shut: boolean): void {
    this.want = shut ? 1 : 0;
  }

  /** How much of the window is still open, 0..1 from its middle to both sides. */
  get open(): number {
    return Math.min(
      1,
      Math.max(0, 1 - Math.min(this.u.uTop.value, this.u.uHem.value) * 1.06 + 0.04),
    );
  }

  update(dt: number): void {
    const { uTop, uHem } = this.u;
    const k = this.want ? 17 : 10;
    const [w, z] = this.want ? [28, 0.72] : [12, 0.5];
    // small steps keep both springs honest at thirty frames a second
    const n = Math.max(1, Math.ceil(dt / 0.006));
    for (let i = 0; i < n; i++) {
      const h = dt / n;
      this.v += ((this.want - uTop.value) * k * k - 2 * k * this.v) * h;
      uTop.value += this.v * h;
      this.hv += ((uTop.value - uHem.value) * w * w - 2 * z * w * this.hv) * h;
      uHem.value = Math.max(-0.2, uHem.value + this.hv * h);
    }
    if (!this.out) uTop.value = uHem.value = this.v = this.hv = 0;
  }

  draw(r: WebGLRenderer, time: number, day: number, lamp: number): void {
    const { u } = this;
    r.getDrawingBufferSize(u.uRes.value);
    u.uFolds.value = u.uRes.value.x < u.uRes.value.y ? 3.5 : 8;
    u.uTime.value = time;
    u.uDayP.value = day;
    u.uLampK.value = lamp;
    r.setRenderTarget(null);
    r.autoClear = false;
    r.render(this.scene, this.cam);
    r.autoClear = true;
  }

  dispose(): void {
    this.quad.dispose();
    this.mat.dispose();
  }
}
