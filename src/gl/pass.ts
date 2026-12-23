import {
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  GLSL3,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Scene,
  ShaderMaterial,
  Shape,
  SphereGeometry,
  SpotLight,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { NOISE } from './glsl';
import { random } from './passing';
import { Path } from './path';
import { Consist, POOL_HEAD, type TrainParts } from './train';
import {
  clamp,
  lerp,
  noiseField,
  outsideUniforms,
  ribbon,
  snowMaterial,
  step3,
  track,
  type OutsideUniforms,
} from './valley';

const RADIUS = 175;
const SPAN = 20;
const PIER = 5.2;
const DEEP = -62;
const DECK = 0;

/** 03:00. The viaduct bends into the mountain; the train crosses it and is gone. */
export class Pass {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.5, 4000);
  readonly train: Consist;
  private readonly path: Path;
  private readonly portal: number;
  private readonly u: OutsideUniforms;
  private readonly beam = new SpotLight('#ffe6be', 900, 160, 0.42, 0.8, 1.35);
  private s = 0;

  constructor(parts: TrainParts, env: Texture, sprites: Texture, few: boolean) {
    this.scene.environment = env;
    this.scene.environmentIntensity = 0.7;
    // straight inside the mountain, then a constant curve back over the gorge
    const a0 = 0.3;
    const pts: [number, number][] = [];
    const steps = 150;
    for (let i = steps; i > 0; i--) {
      const t = i * 4;
      const th = t / RADIUS;
      const [lx, lz] =
        th < 1.75
          ? [-RADIUS * Math.sin(th), RADIUS * (1 - Math.cos(th))]
          : [
              -RADIUS * Math.sin(1.75) - (t - 1.75 * RADIUS) * Math.cos(1.75),
              RADIUS * (1 - Math.cos(1.75)) + (t - 1.75 * RADIUS) * Math.sin(1.75),
            ];
      pts.push([lx * Math.cos(a0) + lz * Math.sin(a0), -lx * Math.sin(a0) + lz * Math.cos(a0)]);
    }
    for (let i = 0; i <= 100; i++) pts.push([i * 4 * Math.cos(a0), -i * 4 * Math.sin(a0)]);
    this.path = new Path(pts);
    this.portal = steps * 4;
    this.train = new Consist(parts, false);
    this.u = outsideUniforms(this.train, DECK);
    this.u.uGlow.value = 1.25;
    this.scene.add(this.train.group);

    const len = 420;
    this.scene.add(new Mesh(this.arches(len), this.masonry()));
    const cap = new MeshLambertMaterial({ color: '#cfdcdc', side: DoubleSide });
    cap.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPool;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool=position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${POOL_HEAD}`)
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*pools(vPool);\n#include <opaque_fragment>',
        );
    };
    const deck = new Path(pts.slice(steps - len / 4, steps + 2));
    const parapet = cap.clone();
    parapet.color.set('#6f7a76');
    parapet.onBeforeCompile = cap.onBeforeCompile;
    this.scene.add(new Mesh(ribbon(deck, -2.3, 2.3, -0.42, 0, 2), cap));
    for (const s of [-1, 1]) {
      this.scene.add(new Mesh(ribbon(deck, s * 2.55 - 0.3, s * 2.55 + 0.3, 0.62, 0.12, 2), cap));
      this.scene.add(
        new Mesh(ribbon(deck, s * 2.55 - 0.24, s * 2.55 + 0.24, 0.52, 1.3, 2), parapet),
      );
    }
    this.scene.add(track([new Path(pts.slice(0, steps + 30))], DECK, this.u));

    const n = noiseField(33);
    const dir = [Math.cos(a0), -Math.sin(a0)] as const;
    const height = (x: number, z: number): number => {
      const q = x * dir[0] + z * dir[1];
      const w = -x * dir[1] + z * dir[0];
      const rough =
        n(x * 0.012, z * 0.012) * 26 + n(x * 0.034, z * 0.034) * 9 + n(x * 0.09, z * 0.09) * 3.4;
      const cliff = step3(-46, 26, q + rough * 0.75 + Math.abs(w) * 0.06);
      const up = Math.max(0, q + 8) * 1.05 + step3(10, 200, q) * 70;
      let h = lerp(
        DEEP - 6 + rough * 0.55 + Math.max(0, -z - 150) * 0.55 + Math.max(0, z - 90) * 0.12,
        up + rough * 0.7,
        cliff,
      );
      // a notch for the portal
      const notch = step3(9, 5, Math.abs(w)) * step3(22, 14, q);
      if (q > -6) h = lerp(h, Math.min(h, -1.2), notch);
      return h;
    };
    const g = new BufferGeometry();
    const [X0, X1, Z0, Z1, cell] = [-460, 420, -620, 190, few ? 6.5 : 4.4];
    const nx = Math.round((X1 - X0) / cell);
    const nz = Math.round((Z1 - Z0) / cell);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
    const idx: number[] = [];
    for (let j = 0; j <= nz; j++)
      for (let i = 0; i <= nx; i++) {
        const x = X0 + i * cell;
        const z = Z0 + j * cell;
        pos.set([x, height(x, z), z], (j * (nx + 1) + i) * 3);
        if (i < nx && j < nz) {
          const a = j * (nx + 1) + i;
          idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
        }
      }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    this.scene.add(new Mesh(g, snowMaterial(this.u, true)));

    // portal: a stone face with a ring of voussoirs and a black mouth
    const face = new Shape();
    face.moveTo(-6.2, -3);
    face.lineTo(-6.2, 8.6);
    face.lineTo(6.2, 8.6);
    face.lineTo(6.2, -3);
    face.lineTo(2.9, -3);
    face.lineTo(2.9, 3.1);
    for (let k = 1; k < 16; k++)
      face.lineTo(2.9 * Math.cos((k / 16) * Math.PI), 3.1 + 2.9 * Math.sin((k / 16) * Math.PI));
    face.lineTo(-2.9, 3.1);
    face.lineTo(-2.9, -3);
    const stand = (o: Mesh, q: number): Mesh => {
      o.position.set(dir[0] * q, 0, dir[1] * q);
      o.rotation.y = a0 - Math.PI / 2;
      return o;
    };
    this.scene.add(
      stand(
        new Mesh(new ExtrudeGeometry(face, { depth: 16, bevelEnabled: false }), this.masonry(true)),
        12,
      ),
    );
    const ring = new Shape();
    const [r0, r1] = [2.9, 3.75];
    ring.moveTo(r1, -3);
    for (let k = 0; k <= 20; k++)
      ring.lineTo(r1 * Math.cos((k / 20) * Math.PI), 3.1 + r1 * Math.sin((k / 20) * Math.PI));
    ring.lineTo(-r1, -3);
    ring.lineTo(-r0, -3);
    for (let k = 20; k >= 0; k--)
      ring.lineTo(r0 * Math.cos((k / 20) * Math.PI), 3.1 + r0 * Math.sin((k / 20) * Math.PI));
    ring.lineTo(r0, -3);
    this.scene.add(
      stand(
        new Mesh(
          new ExtrudeGeometry(ring, {
            depth: 1,
            bevelEnabled: true,
            bevelSize: 0.08,
            bevelThickness: 0.08,
            bevelSegments: 2,
          }),
          this.masonry(true),
        ),
        -4.6,
      ),
    );
    // the only lamp for miles hangs over the crown of the arch
    const lamp = new PointLight('#ffb876', 26, 26, 1.5);
    lamp.position.set(dir[0] * -6.4, 7.4, dir[1] * -6.4);
    const bulb = new Mesh(
      new SphereGeometry(0.13, 12, 8),
      new MeshBasicMaterial({ color: new Color(9, 5.6, 2.9) }),
    );
    bulb.position.copy(lamp.position);
    const arm = new Mesh(
      new CylinderGeometry(0.035, 0.035, 1.9, 8).rotateZ(Math.PI / 2),
      new MeshLambertMaterial({ color: '#20282a' }),
    );
    arm.position.set(dir[0] * -5.4, 7.62, dir[1] * -5.4);
    arm.rotation.y = a0;
    this.scene.add(lamp, bulb, arm);
    const mouth = new Mesh(
      new PlaneGeometry(9, 15),
      new ShaderMaterial({
        glslVersion: GLSL3,
        vertexShader:
          'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'precision highp float;out vec4 o;void main(){o=vec4(0.,0.,0.,1.);}',
        side: DoubleSide,
      }),
    );
    this.scene.add(stand(mouth, 11));

    this.scene.add(this.trees(sprites, height, few));
    const moon = new DirectionalLight('#cfe9e6', 2.7);
    moon.position.set(260, 520, -430);
    this.scene.add(
      moon,
      new HemisphereLight('#4c7c84', '#142c2e', 0.34),
      this.beam,
      this.beam.target,
    );
    // far wall of the gorge and the sky
    const sky = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        glslVersion: GLSL3,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'out vec2 v;void main(){v=position.xy;gl_Position=vec4(position.xy,1.,1.);}',
        fragmentShader: `precision highp float;in vec2 v;out vec4 o;${NOISE}
void main(){vec3 c=mix(vec3(.026,.062,.066),vec3(.0045,.013,.016),smoothstep(-.35,1.,v.y));
vec2 g=v*vec2(120.,75.),i=floor(g),f=fract(g)-.5;float r=h21(i);c+=step(.972,r)*exp(-dot(f,f)*160.)*vec3(.7,.9,.92)*smoothstep(.1,.6,v.y)*(.3+h21(i+3.));o=vec4(c,1.);}`,
      }),
    );
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    this.scene.add(sky);
    this.reset();
  }

  /** Puts the engine where the shot starts: already on the viaduct, some way from the mouth. */
  reset(): void {
    this.s = this.portal - 40;
  }

  resize(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.fov = aspect < 0.8 ? 58 : 40;
    this.camera.updateProjectionMatrix();
  }

  update(dt: number, k: number, into: number, still: boolean, tall: boolean): void {
    if (!still) this.s += 15 * dt;
    // the shot never runs dry: after the last carriage a new train follows a little later
    if (this.s > this.portal + Consist.length + 120) this.s = this.portal - 330;
    this.train.place(this.path, this.s, DECK);
    const h = this.train.head;
    this.u.uHeadP.value.set(h.x, 2.6, h.z);
    this.u.uHeadD.value.set(Math.cos(h.a), -Math.sin(h.a));
    this.beam.position.set(h.x, 2.4, h.z);
    this.beam.target.position.set(h.x + Math.cos(h.a) * 40, 2, h.z - Math.sin(h.a) * 40);
    this.beam.intensity = 900 * clamp((this.portal - 4 - this.s) / 30);
    const cam = this.camera;
    const from = tall
      ? new Vector3(-46 + k * 8, 12, 92 - k * 8)
      : new Vector3(-64 + k * 10, 15 - k * 2, 122 - k * 8);
    const aim = tall ? new Vector3(-12, -17, 6) : new Vector3(-17 + k * 3, -10, 14);
    // the last move goes along the rails and into the mouth
    const q = into * into * (3 - 2 * into);
    const m = this.path.at(this.portal - lerp(70, -7, q));
    cam.position.lerpVectors(from, new Vector3(m.x, 4.6, m.z), clamp(q * 1.35));
    const t = this.path.at(this.portal + 20);
    cam.lookAt(aim.lerp(new Vector3(t.x, 3.6, t.z), clamp(q * 1.6)));
  }

  dispose(): void {
    this.train.dispose();
    this.beam.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      (o.material as Material).dispose();
    });
  }

  /** The viaduct, built slice by slice so that every slice can follow the bend of the line. */
  private arches(len: number): BufferGeometry {
    const [spring, top, half] = [-14.5, -0.5, 2.35];
    const pos: number[] = [];
    const uv: number[] = [];
    // s runs back along the line from the portal, o is the distance from its middle
    const quad = (c: [number, number, number][], t: [number, number][]): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const [s, y, o] = c[i] ?? [0, 0, 0];
        const q = this.path.at(this.portal + s);
        pos.push(q.x + Math.sin(q.a) * o, y, q.z + Math.cos(q.a) * o);
        uv.push(...(t[i] ?? [0, 0]));
      }
    };
    const slice = (a: number, ya: number, b: number, yb: number, run: number): void => {
      for (const o of [-half, half])
        quad(
          [
            [a, top, o],
            [b, top, o],
            [b, yb, o],
            [a, ya, o],
          ],
          [
            [a, top],
            [b, top],
            [b, yb],
            [a, ya],
          ],
        );
      const r = Math.hypot(b - a, yb - ya);
      if (ya > DEEP)
        quad(
          [
            [a, ya, -half],
            [b, yb, -half],
            [b, yb, half],
            [a, ya, half],
          ],
          [
            [0, run],
            [0, run + r],
            [4.7, run + r],
            [4.7, run],
          ],
        );
    };
    const flank = (s: number): void =>
      quad(
        [
          [s, spring, -half],
          [s, DEEP, -half],
          [s, DEEP, half],
          [s, spring, half],
        ],
        [
          [0, spring],
          [0, DEEP],
          [4.7, DEEP],
          [4.7, spring],
        ],
      );
    for (let x = 0; x > -len; x -= SPAN + PIER) {
      for (const k of [0, 1]) slice(x - (k * PIER) / 2, DEEP, x - ((k + 1) * PIER) / 2, DEEP, 0);
      flank(x - PIER);
      const at = (k: number): [number, number] => [
        x - PIER - SPAN / 2 + (Math.cos((k / 20) * Math.PI) * SPAN) / 2,
        spring + (Math.sin((k / 20) * Math.PI) * SPAN) / 2,
      ];
      for (let k = 0; k < 20; k++) slice(...at(k), ...at(k + 1), k * 1.57);
      flank(x - PIER - SPAN);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.computeVertexNormals();
    return g;
  }

  /** Coursed rubble. `mouth` is for the portal, where the drawing has the crown of the arch at a known height. */
  private masonry(mouth = false): MeshLambertMaterial {
    const m = new MeshLambertMaterial({ color: '#77817c', side: DoubleSide });
    m.defines = { USE_UV: '', ...(mouth ? { MOUTH: 1 } : {}) };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPool,vWN;varying vec2 vS;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPool=(modelMatrix*vec4(position,1.)).xyz;vWN=mat3(modelMatrix)*normal;vS=uv;',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec2 vS;varying vec3 vWN;${NOISE}${POOL_HEAD}
// height of a stone face above its joint. Four courses share 1.9 m unevenly, stones are cut to what the quarry gave.
vec4 stones(vec2 p){float y=p.y/1.9+.03*n2(p*.7),b=floor(y),f=y-b,lo=0.,hi=.31;float k=0.;
 if(f>.31){lo=.31;hi=.50;k=1.;}if(f>.50){lo=.50;hi=.77;k=2.;}if(f>.77){lo=.77;hi=1.;k=3.;}
 float row=b*4.+k,h=(hi-lo)*1.9,v=(f-lo)/(hi-lo),len=.55+.75*h11(row*1.7);
 float x=p.x/len+h11(row)*7.;float i=floor(x),u=x-i;float cut=.5+.32*(h21(vec2(i,row))-.5);u+=(cut-.5)*.6*sin(3.1416*u);
 float jo=min(min(u,1.-u)*len,min(v,1.-v)*h);jo+=.030*(n2(p*7.)-.5);return vec4(jo,h21(vec2(i,row+3.)),v,h);}
float relief(vec2 p){vec4 s=stones(p);return smoothstep(.0,.05,s.x)*(.06+.03*s.y)+.045*n2(p*4.+s.y*30.)+.02*n2(p*15.)+.008*n2(p*46.);}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 vec4 st=stones(vS);float far=clamp(max(fwidth(vS.x),fwidth(vS.y))*9.,0.,1.);
 vec3 tint=mix(vec3(.80,.90,.88),vec3(1.10,1.0,.86),st.y);
 float mort=mix(smoothstep(.004,.03,st.x),.9,far);
 diffuseColor.rgb*=tint*mix(.45+.75*st.y,.8,far)*mix(.34,1.,mort)*(.62+.55*fbm(vS*1.3))*(.8+.4*mix(n2(vS*19.),.5,far));
 // water stains under the parapet, moss and dark towards the foot
 float run=n2(vec2(vS.x*2.3,vS.y*.12));diffuseColor.rgb*=1.-.45*smoothstep(.45,.85,run)*smoothstep(-20.,0.,vS.y);
 diffuseColor.rgb*=mix(.36,1.,smoothstep(-58.,-10.,vS.y));
 #ifdef MOUTH
 // a century of smoke: thickest over the crown, thinning upwards
 float up=vS.y-3.1;float r=length(vec2(vS.x,max(up,0.)));float soot=smoothstep(4.8,.2,r-2.9)*smoothstep(-2.6,1.2,up)*(.7+.5*fbm(vec2(vS.x*1.1,vS.y*.35)));
 diffuseColor.rgb*=1.-.96*clamp(soot*1.35,0.,1.);
 // icicles and frozen seepage beside it
 float ice=smoothstep(.60,.78,n2(vec2(vS.x*3.1,vS.y*.20+4.)))*smoothstep(5.8,3.6,abs(vS.x))*step(2.9,abs(vS.x))*smoothstep(5.,1.,vS.y);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.60,.62),ice*.75);
 #endif
 // snow stays where a stone sticks out, in the joints below it, and on everything that faces up
 float ledge=smoothstep(.70,.98,st.z+.25*(n2(vS*6.)-.5))*smoothstep(.50,.72,n2(vS*vec2(.8,1.7)+9.))*(1.-far);
 #ifdef MOUTH
 ledge*=smoothstep(.7,.9,abs(dot(normalize(vWN).xz,vec2(.9553,-.2955))));
 #endif
 ledge=max(ledge,smoothstep(.55,.8,normalize(vWN).y*sign(normalize(vWN).y)));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.76,.77),ledge*.85);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
 {float e=.012;float h0=relief(vS);vec2 g=vec2(relief(vS+vec2(e,0.))-h0,relief(vS+vec2(0.,e))-h0)/e*(1.-far);
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec2 ux=dFdx(vS),uy=dFdy(vS);float det=ux.x*uy.y-ux.y*uy.x;
 vec3 T=(dx*uy.y-dy*ux.y)/(abs(det)<1e-9?1e-9:det),B=(dy*ux.x-dx*uy.x)/(abs(det)<1e-9?1e-9:det);
 normal=normalize(normal-(g.x*T/max(dot(T,T),.05)+g.y*B/max(dot(B,B),.05))*.75);}`,
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*pools(vPool)*.55;\n#ifdef MOUTH\n{float q=dot(vPool.xz,vec2(.9553,-.2955));outgoingLight*=exp(-max(0.,q+3.4)*.34);}\n#endif\n#include <opaque_fragment>',
        );
    };
    return m;
  }

  private trees(map: Texture, height: (x: number, z: number) => number, few: boolean): Mesh {
    const r = random(303);
    const rows: [number, number, number, number, number][] = [];
    const eye = [-50, 60] as const;
    for (let i = 0; i < 9000 && rows.length < (few ? 260 : 620); i++) {
      const x = -430 + r() * 800;
      const z = -520 + r() * 640;
      const h = height(x, z);
      const steep = Math.hypot(height(x + 5, z) - h, height(x, z + 5) - h) / 5;
      if (steep > 1.05 || h > 210) continue;
      const near = Math.min(
        ...[0, 60, 120, 200, 300].map((s) => {
          const p = this.path.at(this.portal - s);
          return Math.hypot(p.x - x, p.z - z);
        }),
      );
      if (near < 16 && h > -34) continue;
      rows.push([x, h, z, Math.floor(r() * 6), 0.7 + r() * 0.5]);
    }
    rows.sort(
      (a, b) => Math.hypot(b[0] - eye[0], b[2] - eye[1]) - Math.hypot(a[0] - eye[0], a[2] - eye[1]),
    );
    const g = new InstancedBufferGeometry();
    const q = new PlaneGeometry(1, 1);
    g.index = q.index;
    g.setAttribute('position', q.getAttribute('position'));
    g.setAttribute('uv', q.getAttribute('uv'));
    g.setAttribute(
      'aAt',
      new InstancedBufferAttribute(new Float32Array(rows.flatMap((o) => o.slice(0, 4))), 4),
    );
    g.setAttribute(
      'aSize',
      new InstancedBufferAttribute(new Float32Array(rows.map((o) => o[4])), 1),
    );
    g.instanceCount = rows.length;
    const m = new Mesh(
      g,
      new ShaderMaterial({
        glslVersion: GLSL3,
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        uniforms: { uMap: { value: map } },
        vertexShader: `in vec4 aAt;in float aSize;out vec2 v;flat out float k;out float fog;
void main(){vec3 c=aAt.xyz-vec3(0.,1.2,0.);vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));
vec3 p=c+r*position.x*12.*aSize+vec3(0.,(position.y+.5)*24.*aSize-.4*aSize,0.);v=uv;k=aAt.w;vec4 e=viewMatrix*vec4(p,1.);fog=-e.z;gl_Position=projectionMatrix*e;}`,
        fragmentShader: `precision highp float;in vec2 v;flat in float k;in float fog;out vec4 o;uniform sampler2D uMap;
void main(){vec4 t=texture(uMap,(vec2(k,1.)+vec2(v.x,clamp(v.y,.004,.996)))/vec2(8.,2.));if(t.a<.02)discard;
vec3 c=t.rgb*vec3(.34,.50,.50)*.8;c=mix(c,vec3(.024,.056,.060),1.-exp(-fog*.0016));o=vec4(c*t.a,t.a);}`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 5;
    return m;
  }
}
