import {
  GLSL3,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector3,
  Vector4,
  type PerspectiveCamera,
} from 'three';
import { NOISE, SKY } from './glsl';

/**
 * Everything beyond the sprites, solved per pixel in metres: a ray leaves the eye, meets planes at
 * real distances, and the speed on screen follows from the distance. Nothing here has a parallax
 * coefficient.
 */
const VERT = /* glsl */ `
out vec2 vP;
void main(){vP=position.xy;gl_Position=vec4(position.xy,0.,1.);}
`;

const COMMON = /* glsl */ `
precision highp float;
in vec2 vP;out vec4 o;
uniform mat4 uInv;uniform vec3 uEye;uniform float uDist,uTime,uPx,uBlur;
uniform vec4 uLampP[4];uniform vec3 uLampC[4];
vec3 ray(){return normalize((uInv*vec4(vP,1.,1.)).xyz);}
`;

const LAND = /* glsl */ `
uniform float uLake,uTown,uCoast,uOwn,uFull,uEve;
${NOISE}${SKY}
float ridge(float x,float s){
 // folds with worn crests: the bend at the top is rounded, small detail never stands higher than its slope
 vec3 k=vec3(n1(x+s),n1(x*2.17+s*3.1),n1(x*4.9+s*7.7))*2.-1.;k=1.-sqrt(k*k+vec3(.020,.035,.06));
 return k.x*.56+k.y*.24+k.z*.085+n1(x*11.+s)*.030+n1(x*27.+s)*.012+.05;}
// village and town lights on a far slope; when mirrored in water they stretch downwards
vec3 lights(vec2 p,float px,float cell,float seed,float dens,float sm){
 vec3 c=vec3(0);vec2 g=vec2(cell,cell*.42);vec2 i0=floor(p/g);
 for(int a=-1;a<=1;a++)for(int b=(sm>0.?-3:-1);b<=(sm>0.?3:1);b++){
  vec2 i=i0+vec2(a,b);float r=h21(i+seed);float cl=smoothstep(.42,.75,n1(i.x*.045+seed*9.));
  if(r>dens*cl*exp(-i.y*.17)||i.y<0.)continue;
  vec2 q=(i+.2+.6*h22(i+seed*3.))*g;vec2 e=p-q;float R=max(.55,px*.85);
  e.y/=1.+sm*9.;
  float w=h21(i*1.7+seed);
  vec3 col=w<.62?vec3(1.,.70,.42):w<.86?vec3(1.,.88,.72):vec3(.74,.95,.90);
  c+=col*exp(-dot(e,e)/(R*R))*min(1.,.9/(R*R)*1.6+.12)*(1.-sm*.55)*(.5+r/max(dens,.01));}
 return c;}
vec3 range(vec3 bg,vec3 e,vec3 d,float D,float base,float H,float sc,float seed,float forest,float haze,vec2 lit,float sm){
 float t=(D+e.z)/-d.z,x=uDist+e.x+d.x*t,y=e.y+d.y*t,px=uPx*t;
 float u=x/sc,h=base+H*ridge(u,seed);
 float a=smoothstep(-px,px,h-y);if(a<=0.)return bg;
 float dep=(h-y)/max(H,1.),e1=.035;
 float sl=(ridge(u+e1,seed)-ridge(u-e1,seed))/(2.*e1);
 float gl=fbm(vec2(u*7.+sl*dep*1.6,dep*4.6+seed)),gf=fbm(vec2(u*29.-sl*dep*3.,dep*13.));
 float L=smoothstep(-.55,.75,sl*.42+(gl-.47)*2.3+(gf-.47)*1.1);
 vec3 snow=mix(vec3(.026,.062,.068),vec3(.215,.315,.315),L);
 float rock=smoothstep(.50,.62,gl+.22*gf+.10*abs(sl)-.10*dep);
 vec3 c=mix(snow,mix(vec3(.011,.024,.026),vec3(.050,.076,.076),L),rock*.80);
 float tl=forest*(.62+.5*n1(u*5.+2.)+.30*gf);
 float wood=smoothstep(.04,-.04,(y-base)/max(H,1.)-tl);
 float comb=n1(x/(3.+px*1.5))*.5+n1(x/(9.+px))*.5;
 c=mix(c,vec3(.0052,.0140,.0142)*(.55+1.1*comb*(.4+gf)),wood);
 // the same slopes under a low sun
 vec3 dc=mix(vec3(.16,.19,.20),vec3(.44,.31,.25),L*.6);c=mix(c,dc,uDay);
 vec3 hz=skyCol(normalize(vec3(d.x,.015,d.z)));
 float hk=haze*(1.-.45*clamp((y-base)/max(H,1.),0.,1.));
 c=mix(c,hz,mix(hk,min(1.,hk*1.6+.12),uDay));
 if(lit.x>0.)c+=lights(vec2(x,y-base-4.),px,lit.y,seed,lit.x*uTown,sm)*4.2*(1.-uDay);
 return mix(bg,c,a);}
vec3 far(vec3 e,vec3 d,float sm){
 vec3 c=skyCol(d);
 if(uDay<.9&&d.y>0.){ // stars, thinning towards the horizon
  vec2 g=vec2(atan(d.x,-d.z),d.y)*vec2(150.,170.);vec2 i=floor(g),f=fract(g)-.5;float r=h21(i);
  vec2 q=(h22(i+4.)-.5)*.6;float s=exp(-dot(f-q,f-q)*mix(420.,120.,step(.996,r)));
  c+=s*step(.955,r)*vec3(.72,.92,.95)*smoothstep(.02,.30,d.y)*(1.-uDay)*(.25+1.6*h21(i+9.))*(1.-sm*.7);}
 if(uDay>.01){vec3 q=d;float s=dot(q,uSunD);c+=vec3(9.,4.6,2.1)*smoothstep(.99980,.99993,s)*uDay;
  // long thin cloud over the horizon
  float cl=fbm(vec2(d.x*2.2+uTime*.002,d.y*26.));c=mix(c,vec3(1.5,.72,.48),smoothstep(.52,.80,cl)*smoothstep(.03,.10,d.y)*smoothstep(.40,.16,d.y)*.42*uDay);}
 float m=1.-uCoast;
 c=range(c,e,d,15000.,-30.,mix(420.,2350.,m),7400.,3.1,.0,.62,vec2(0),sm);
 c=range(c,e,d,5600.,-30.,mix(150.,1080.,m),3400.,11.7,.10,.34,vec2(uEve*.85,46.),sm);
 if(m>.02){
  c=range(c,e,d,mix(2600.,1500.,uLake),-6.,330.*m,1150.,23.3,.55,.13,vec2(.62,24.),sm);
  c=range(c,e,d,1450.,-6.,mix(16.,54.,m)*1.,240.,31.9,1.2,.05,vec2(.80,15.),sm);}
 return c;}
// fishing boats, and between them the lighthouse that turns once in ten seconds
const vec2 BOAT[5]=vec2[5](vec2(-.61,.8),vec2(-.33,.5),vec2(.055,1.),vec2(.26,.45),vec2(.52,.7));
vec3 boat(int i){float n=float(i),on=smoothstep(.35+n*.09,.47+n*.09,uEve);
 vec3 c=i==1?vec3(.55,1.,.72):i==3?vec3(1.,.34,.20):vec3(1.,.74,.44);
 if(i==2)on*=.10+2.6*(smoothstep(.93,1.,cos(uTime*.628))+smoothstep(.93,1.,cos(uTime*.628-1.1)));
 return c*BOAT[i].y*on*(.92+.08*sin(uTime*(1.1+n*.3)+n));}
void main(){
 vec3 d=ray(),e=uEye;if(d.z>-.02)d.z=-.02;d=normalize(d);
 vec3 c;float wy=mix(-5.,-58.,uCoast);
 float tg=(e.y+2.3)/max(-d.y,1e-4),zg=-(e.z+d.z*tg); // the bank beside the line
 float shore=mix(900.,mix(mix(30.,17.,uCoast),6.5,uFull)+mix(5.,1.8,uFull)*n1((uDist+e.x+d.x*tg)*.03)+1.6*n1((uDist+e.x+d.x*tg)*.21),max(uLake,uCoast));
 bool ground=d.y<0.&&zg<shore;
 if(!ground&&d.y<-1e-5&&max(uLake,uCoast)>.5){
  float t=(e.y-wy)/-d.y;vec3 p=e+d*t;p.x+=uDist;float ft=t*uPx;
  // waves: three octaves, each dropped once it is smaller than a pixel
  vec2 g=vec2(0);float sc=mix(.35,1.,uCoast),T=uTime;
  for(int i=0;i<5;i++){float w=float(i),L=mix(2.2,9.,uCoast)*pow(.52,w);float k=smoothstep(.9,.25,ft/L/abs(d.y)*.5);if(k<=0.)break;
   vec2 q=p.xz/L+vec2(T*(.10+.07*w),T*(.16-.05*w))*mix(1.,1.4,uCoast);float a=n2(q),b=n2(q+vec2(.35,0)),c2=n2(q+vec2(0,.35));g+=vec2(b-a,c2-a)*k*pow(.86,w);}
  g*=sc*mix(.16,.62,uCoast);
  vec3 n=normalize(vec3(-g.x,1.,-g.y)),r=reflect(d,n);r.y=abs(r.y)+.002;
  float F=.02+.98*pow(1.-clamp(dot(-d,n),0.,1.),5.);
  vec3 R;
  if(uCoast>.5){R=skyCol(r);
   float s=max(dot(r,uSunD),0.);float slope=mix(900.,170.,clamp(uFull+.35,0.,1.));
   float gl=exp(-(1.-s)*slope);float sp=smoothstep(.45,.95,n2(p.xz*vec2(.55,.16)+vec2(T*.6,-T*.35))*.6+n2(p.xz*vec2(1.7,.5)-T*.8)*.55);
   R+=vec3(5.2,2.6,1.35)*gl*(.22+1.5*sp)*(1.-uEve);
   vec3 body=mix(vec3(.012,.085,.105),vec3(.045,.190,.200),clamp(g.x*2.+.4,0.,1.))*(1.-.86*uEve);
   // every boat stands on its own light, drawn out towards us and broken by the swell
   if(uEve>.02)for(int i=0;i<5;i++){vec2 q=r.xy/-r.z-vec2(BOAT[i].x,.004);R+=boat(i)*exp(-sq(q.x/.011))*exp(-max(q.y,0.)*7.)*(.25+1.6*sp)*1.5;}
   c=mix(body,R,F);c=mix(c,skyCol(normalize(vec3(d.x,.01,d.z))),smoothstep(2500.,15000.,t)*.85);}
  else{vec3 dd=normalize(vec3(d.x+g.x*.10,-d.y*(1.+g.y*1.4),d.z));vec3 ee=vec3(e.x,2.*wy-e.y,e.z);
   R=far(ee,dd,1.);c=mix(vec3(.004,.016,.018),R*.86,clamp(F*1.25+.10,0.,1.));}
 }else if(ground){
  vec3 p=e+d*tg;float wx=uDist+p.x;float bl=1.+uBlur*2.2;
  float nn=n2(vec2(wx/(.8*bl),p.z*2.2))*.45+n2(vec2(wx/(3.2+uBlur),p.z*.8))*.35+n2(vec2(wx/14.,p.z*.20))*.35;
  vec3 sn=mix(vec3(.060,.112,.116),vec3(.205,.300,.300),smoothstep(.25,.85,nn));
  float tuft=smoothstep(.62,.80,n2(vec2(wx/(1.4*bl),p.z*1.1)))*smoothstep(3.,7.,zg);sn=mix(sn,vec3(.020,.032,.028),tuft*.7);
  vec3 dy=mix(vec3(.15,.13,.10),vec3(.30,.25,.19),nn);sn=mix(sn,dy,uDay);
  // light falling out of our own windows: it rides along with us, the snow under it does not
  float wn=0.;for(int i=-3;i<=3;i++){float cx=float(i)*1.92,sp=.42+zg*.16;wn+=exp(-sq((p.x-cx)/sp));}
  sn+=vec3(1.,.66,.38)*wn*uOwn*exp(-max(zg-2.,0.)*.33)*smoothstep(1.2,2.6,zg)*(.35+nn)*.36;
  for(int i=0;i<4;i++){vec2 q=vec2(p.x-uLampP[i].x,p.z-uLampP[i].z);float r2=dot(q,q)+uLampP[i].y*uLampP[i].y;sn+=uLampC[i]*(.3+nn)*uLampP[i].y/pow(r2,1.5)*1.6;}
  vec3 hz=skyCol(normalize(vec3(d.x,.01,d.z)));c=mix(sn,hz,1.-exp(-zg/900.));
 }else c=far(e,d,0.);
 if(uEve>.02&&uCoast>.5)for(int i=0;i<5;i++){vec2 q=(d.xy/-d.z-vec2(BOAT[i].x,.0022))/uPx;float r2=dot(q,q);c+=boat(i)*(exp(-r2*.35)*2.2+.55/(3.+r2)*exp(-r2*.0012));}
 o=vec4(ok(c),1.);}
`;

const NEAR = /* glsl */ `
uniform float uSnow,uWire,uOwn,uDay,uTun;
${NOISE}
// the open shutter smears a post into a trapezoid
float smear(float x,float w,float b){float a=max(w,b)*.5+min(w,b)*.5,c=abs(w-b)*.5;return smoothstep(a+.006,min(c,a-.004),abs(x))*min(1.,w/b);}
void main(){
 vec3 d=ray(),e=uEye;if(d.z>-.02)d.z=-.02;d=normalize(d);vec3 c=vec3(0);float A=0.;
 // lamp posts carry the lights that cross the compartment
 for(int i=0;i<4;i++){float I=max(uLampC[i].x,max(uLampC[i].y,uLampC[i].z));if(I<=0.)continue;
  float t=(e.z-uLampP[i].z)/-d.z;vec2 p=e.xy+d.xy*t-uLampP[i].xy;float px=uPx*t;
  float post=smear(p.x,.14,uBlur)*step(p.y,.1);c=mix(c,vec3(.010,.018,.018),post);A=max(A,post);
  float arm=smear(p.x+.0,.9,uBlur)*smoothstep(.06,.03,abs(p.y-.12));c=mix(c,vec3(.010,.018,.018),arm);A=max(A,arm);
  p.x=sign(p.x)*max(0.,abs(p.x)-uBlur*.5);float r=length(p*vec2(1.,1.5));
  c+=uLampC[i]*(exp(-r*r/(.045+px*px))*.55+.018/(.05+r*r)*exp(-r*.5));}
 // telegraph line: posts every 50 m, three wires hanging between them
 if(uWire>.01){float t=(e.z+6.4)/-d.z,x=uDist+e.x+d.x*t,y=e.y+d.y*t,px=uPx*t;float u=x/50.,f=fract(u);
  vec3 wc=mix(vec3(.012,.020,.021),vec3(.16,.15,.15),uDay);
  for(int i=0;i<3;i++){float yy=3.62-float(i)*.34-3.0*f*(1.-f)*(1.+.04*float(i));float sl=abs(3.0*(1.-2.*f)/50.)*uBlur;
   float k=smoothstep(px*1.1+.008+sl*.5,0.,abs(y-yy))*min(1.,(.011+px*.25)/(px+sl*.6))*uWire;c=mix(c,wc,k);A=max(A,k);}
  float xp=(f-round(f))*50.;float k=smear(xp,.21,uBlur)*step(y,4.0)*uWire;vec3 pc=mix(vec3(.016,.020,.018),vec3(.13,.11,.09),uDay)+vec3(.10,.062,.034)*uOwn*(1.-uDay)*exp(-abs(y-1.4)*.5);
  float ar=0.;for(int i=0;i<3;i++)ar=max(ar,smear(xp,.62,uBlur)*smoothstep(.05,.03,abs(y-(3.56-float(i)*.34))));
  k=max(k,ar*uWire);c=mix(c,pc,k);A=max(A,k);}
 // brushwood on the bank, too close to be anything but streaks
 {float t=(e.z+4.1)/-d.z,x=uDist+e.x+d.x*t,y=e.y+d.y*t;float hh=-1.65+1.35*n1(x*.11)*n1(x*.037+4.)+.35*n1(x/(.35+uBlur*1.2));
  float k=smoothstep(.34,-.25,y-hh)*(.35+.65*n2(vec2(x/(.09+uBlur*1.6),y*5.)))*smoothstep(.30,.6,n1(x*.021+9.));
  vec3 bc=mix(vec3(.013,.019,.017),vec3(.11,.10,.075),uDay)+vec3(.16,.10,.055)*uOwn*(1.-uDay)*n2(vec2(x/(.2+uBlur),y*9.));c=mix(c,bc,k);A=max(A,k);}
 // snow in the light of our windows
 if(uSnow>.01)for(int i=0;i<4;i++){float z=1.0+float(i)*.95,t=(e.z+z)/-d.z;vec2 p=e.xy+d.xy*t;p.x+=uDist;p.y+=uTime*(.55+.1*float(i))+p.x*.02;
  vec2 g=vec2(.62+uBlur,.34);vec2 q=p/g+float(i)*17.;vec2 id=floor(q),f=(fract(q)-.5)*g;float r=h21(id);if(r>.42*uSnow)continue;
  vec2 of=(h22(id)-.5)*g*.55;f-=of;float px=uPx*t,R=.0045+px*.6;float L=max(0.,abs(f.x)-uBlur*.42);
  float k=exp(-(L*L+f.y*f.y)/(R*R))*min(1.,.012/(uBlur+.012)*3.);c+=mix(vec3(.30,.36,.36),vec3(1.,.78,.55),uOwn*.6)*k*.55;}
 // inside a mountain there is only wet stone, lit by us
 if(uTun>0.){float t=(e.z+1.75)/-d.z,x=uDist+e.x+d.x*t,y=e.y+d.y*t;float m=uTun>=1.?1.:smoothstep(0.,.5,uTun*9.-4.5+(e.x+d.x*t)*.5);
  float st=n2(vec2(x/(.5+uBlur*2.),y*5.))*.6+n2(vec2(x/(3.+uBlur),y*1.3))*.5;float wn=0.;for(int i=-2;i<=2;i++)wn+=exp(-sq((e.x+d.x*t-float(i)*1.92)/.75))*exp(-sq((y-1.5)/.8));
  vec3 w=vec3(.0015,.0025,.0026)+vec3(1.,.66,.40)*wn*uOwn*st*.020;w+=vec3(.05,.06,.055)*smoothstep(.02,.0,abs(y-2.55-.07*sin(x*.3)))*(.3+uOwn);
  vec3 l=vec3(0);for(int i=0;i<4;i++){vec2 p=vec2(e.x+d.x*t,y)-uLampP[i].xy;p.x=sign(p.x)*max(0.,abs(p.x)-uBlur*.5);float r2=dot(p,p);l+=uLampC[i]*(.02/(.012+r2)+.10*st/(.3+r2));}
  float X=e.x+d.x*t;
  c=mix(c,w+l,m);A=mix(A,1.,m);}
 o=ok(vec4(c,A));}
`;

export class Land {
  readonly back = new Scene();
  readonly front = new Scene();
  readonly u = {
    uInv: { value: new Matrix4() },
    uEye: { value: new Vector3() },
    uDist: { value: 0 },
    uTime: { value: 0 },
    uPx: { value: 0.001 },
    uBlur: { value: 0.2 },
    uDay: { value: 0 },
    /** the day has passed over the sea: 0 is the morning of the arrival, 1 is the evening of the same day */
    uEve: { value: 0 },
    uSunD: { value: new Vector3(0.34, 0.055, -1).normalize() },
    uLake: { value: 1 },
    uTown: { value: 1 },
    uCoast: { value: 0 },
    uOwn: { value: 1 },
    uFull: { value: 0 },
    uSnow: { value: 1 },
    uWire: { value: 1 },
    uTun: { value: 0 },
    uLampP: { value: [0, 1, 2, 3].map(() => new Vector4(0, 3, -7, 0)) },
    uLampC: { value: [0, 1, 2, 3].map(() => new Vector3()) },
  };
  private readonly view = new Matrix4();
  private readonly quad = new PlaneGeometry(2, 2);
  private readonly mats: ShaderMaterial[];

  constructor() {
    const make = (frag: string, blend: boolean): ShaderMaterial =>
      new ShaderMaterial({
        glslVersion: GLSL3,
        uniforms: this.u,
        vertexShader: VERT,
        fragmentShader: COMMON + frag,
        depthTest: false,
        depthWrite: false,
        transparent: blend,
        premultipliedAlpha: true,
      });
    this.mats = [make(LAND, false), make(NEAR, true)];
    [this.back, this.front].forEach((s, i) => {
      const m = new Mesh(this.quad, this.mats[i]);
      m.frustumCulled = false;
      s.add(m);
    });
  }

  aim(cam: PerspectiveCamera, height: number): void {
    const m = this.u.uInv.value.copy(cam.projectionMatrixInverse);
    m.premultiply(this.view.extractRotation(cam.matrixWorld));
    this.u.uEye.value.setFromMatrixPosition(cam.matrixWorld);
    this.u.uPx.value = (2 * Math.tan((cam.fov * Math.PI) / 360)) / height;
  }

  dispose(): void {
    this.quad.dispose();
    this.mats.forEach((m) => m.dispose());
  }
}
