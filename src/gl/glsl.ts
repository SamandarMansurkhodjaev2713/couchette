/**
 * One point that is not a number becomes a black square as wide as the bloom. Every shader writes its light
 * through this. The bits are compared because a compiler may take isnan() for always false.
 */
export const SANE = /* glsl */ `
bool sane(vec3 c){return !any(equal(floatBitsToUint(c)&0x7f800000u,uvec3(0x7f800000u)));}
vec3 ok(vec3 c){return sane(c)?clamp(c,0.,90.):vec3(0);}
vec4 ok(vec4 c){return sane(c.rgb)&&sane(c.aaa)?vec4(clamp(c.rgb,0.,90.),clamp(c.a,0.,1.)):vec4(0);}
vec3 unit(vec3 v){return v/max(length(v),1e-6);}
`;

/** Noise shared by every shader. Hashes without sin(): some mobile GPUs lose sin() at large arguments. */
export const NOISE = /* glsl */ `
float sq(float x){return x*x;}
${SANE}float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h11(i),h11(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
`;

/** One sky for the window, the finale and both outside views. x = dawn 0..1. */
export const SKY = /* glsl */ `
uniform float uDay;
uniform vec3 uSunD;
vec3 skyCol(vec3 d){
 float h=max(d.y,0.);
 vec3 night=mix(vec3(.020,.052,.058),vec3(.0032,.0105,.0135),pow(clamp(h*1.5,0.,1.),.55));
 night+=vec3(.022,.040,.040)*exp(-h*9.);
 vec3 top=vec3(.055,.215,.31),mid=vec3(.33,.47,.53),low=mix(vec3(1.12,.60,.43),vec3(.62,.70,.72),smoothstep(.12,.60,uSunD.y));
 vec3 day=mix(low,mid,smoothstep(0.,.17,h));day=mix(day,top,smoothstep(.12,.75,h));
 float s=max(dot(d,uSunD),0.);
 day+=vec3(1.1,.48,.22)*pow(s,7.)*.55*exp(-h*3.)+vec3(1.4,.8,.45)*pow(s,90.)*.8;
 return mix(night,day,uDay);}
`;
