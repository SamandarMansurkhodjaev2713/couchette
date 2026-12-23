import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  GLSL3,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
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
import { grain } from './grain';
import { random } from './passing';
import { dressing, drifts, icicles, railing } from './masonry';
import { Path, type Spot } from './path';
import { spruce } from './spruce';
import type { Job } from './slices';
import type { StoneMaps } from './stone';
import { Consist, POOL_HEAD, sheen, type TrainParts } from './train';
import {
  clamp,
  lerp,
  MIST,
  noiseField,
  outsideUniforms,
  ribbon,
  snowMaterial,
  step3,
  terrain,
  track,
  type OutsideUniforms,
} from './valley';

const RADIUS = 175;
const SPAN = 20;
const PIER = 5.2;
const DEEP = -62;
const DECK = 0;
const SPRING = -14.5;
const HALF = 2.35;
const TURN = 0.3;
const STEPS = 150;

/** 03:00. The viaduct bends into the mountain; the train crosses it and is gone. */
export class Pass {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(40, 1, 0.5, 4000);
  readonly train: Consist;
  private readonly path: Path;
  private readonly portal: number;
  private readonly u: OutsideUniforms;
  private readonly beam = new SpotLight('#ffe6be', 900, 160, 0.42, 0.8, 1.35);
  private readonly pts: [number, number][] = [];
  private moon: DirectionalLight | null = null;
  private noise: Texture | null = null;
  private s = 0;
  private readonly from = new Vector3();
  private readonly aim = new Vector3();
  private readonly to = new Vector3();
  private readonly at: Spot = { x: 0, z: 0, a: 0 };

  private constructor(
    parts: TrainParts,
    private readonly stone: StoneMaps,
  ) {
    // straight inside the mountain, then a constant curve back over the gorge
    const a0 = TURN;
    const { pts } = this;
    const steps = STEPS;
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
    this.train = new Consist(parts, true);
    this.u = outsideUniforms(this.train, DECK);
    this.u.uGlow.value = 1.25;
    this.scene.add(this.train.group);
  }

  static *build(parts: TrainParts, maps: StoneMaps, few: boolean): Job<Pass> {
    const p = new Pass(parts, maps);
    yield* p.raise(few);
    return p;
  }

  private *raise(few: boolean): Job<void> {
    const { pts, path, portal } = this;
    const [a0, steps] = [TURN, STEPS];
    const len = 420;
    const site = {
      path,
      portal,
      length: len,
      span: SPAN,
      pier: PIER,
      deep: DEEP,
      spring: SPRING,
      half: HALF,
      few,
    };
    const stone = this.masonry();
    /** stands in the moonlight and throws a shadow across the gorge */
    const solid = (o: Mesh): Mesh => {
      o.castShadow = o.receiveShadow = true;
      this.scene.add(o);
      return o;
    };
    solid(new Mesh(yield* this.arches(len), stone));
    const cut = yield* dressing(site);
    solid(new Mesh(cut.rubble, stone));
    solid(new Mesh(cut.dressed, this.masonry('DRESSED')));
    this.scene.add(
      new Mesh(yield* railing(site), new MeshLambertMaterial({ color: '#1b2425' })),
      new Mesh(yield* icicles(site), new MeshLambertMaterial({ color: '#a9c6c9' })),
    );
    yield;
    const cap = new MeshLambertMaterial({ color: '#cfdcdc', side: DoubleSide });
    cap.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vPool;attribute float aShade;varying float vShade;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPool=position;vShade=aShade;',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying float vShade;${NOISE}${POOL_HEAD}${MIST}`,
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb*=.80+.30*n2(vPool.xz*2.3+vPool.y*3.);',
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*pools(vPool)*.95*(1.-vShade);outgoingLight=mist(outgoingLight,vPool,length(vViewPosition));\n#include <opaque_fragment>',
        );
    };
    const deck = new Path(pts.slice(steps - len / 4, steps + 2));
    solid(new Mesh(ribbon(deck, -2.3, 2.3, -0.42, 0, 2), cap));
    solid(new Mesh(yield* drifts(site), cap));
    yield;
    this.scene.add(track([new Path(pts.slice(0, steps + 30))], DECK, this.u, undefined, true));

    const n = noiseField(33);
    const dir = [Math.cos(a0), -Math.sin(a0)] as const;
    /** where a point stands within its bed of rock, and how strongly the beds show there */
    const beds: number[] = [];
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
      // the cliff breaks along its beds: a steep face, a shelf, a steep face. Snow finds the shelves by itself.
      const bed = (h + w * 0.13 + n(x * 0.021 + 40, z * 0.021) * 9) / 14;
      const tread = Math.floor(bed) + step3(0.46, 0.98, bed - Math.floor(bed)) - bed;
      const broken = step3(-0.35, 0.3, n(x * 0.027 + 7, z * 0.027 - 11));
      const cut = cliff * (0.3 + 0.62 * broken) * step3(14, 34, Math.hypot(q, w));
      h += tread * 14 * cut;
      beds.push(bed, cut);
      // a notch for the portal
      const notch = step3(7.6, 6, Math.abs(w)) * step3(15, 9, q);
      if (q > -6) h = lerp(h, Math.min(h, -1.2), notch);
      return h;
    };
    yield;
    // the net is fine where the camera looks closely and widens towards the edges
    const net = (from: number, to: number, near: number, far: number): number[] => {
      const out = [from];
      for (let x = from; x < to;) {
        const off = Math.max(0, near - x, x - far);
        x += Math.min(10, (few ? 3.6 : 2.4) + off * 0.045);
        out.push(x);
      }
      return out;
    };
    const [xs, zs] = [net(-460, 420, -90, 150), net(-620, 190, -130, 130)];
    const g = yield* terrain(
      xs.length - 1,
      zs.length - 1,
      (i) => xs[i] ?? 0,
      (j) => zs[j] ?? 0,
      height,
    );
    g.setAttribute('aBed', new BufferAttribute(new Float32Array(beds), 2));
    this.noise = yield* grain();
    solid(new Mesh(g, snowMaterial(this.u, this.noise)));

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
      o.receiveShadow = true;
      o.position.set(dir[0] * q, 0, dir[1] * q);
      o.rotation.y = a0 - Math.PI / 2;
      return o;
    };
    this.scene.add(
      stand(
        new Mesh(
          new ExtrudeGeometry(face, { depth: 16, bevelEnabled: false }),
          this.masonry('MOUTH'),
        ),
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
          this.masonry('MOUTH'),
        ),
        -4.6,
      ),
    );
    // what has fallen on the roof of the portal stays there until April
    const roof = new Mesh(new BoxGeometry(12.9, 0.7, 13, 24, 1, 10), cap);
    const rp = roof.geometry.getAttribute('position');
    for (let i = 0; i < rp.count; i++)
      if (rp.getY(i) > 0)
        rp.setY(
          i,
          0.12 +
            0.34 *
              (n(rp.getX(i) * 0.6 + 3, rp.getZ(i) * 0.4) + 1) *
              (Math.abs(rp.getX(i)) > 6 || rp.getZ(i) < -6 ? 0.35 : 1),
        );
    roof.geometry.computeVertexNormals();
    roof.geometry.setAttribute('aShade', new BufferAttribute(new Float32Array(rp.count), 1));
    stand(roof, 5.6).position.y = 8.9;
    this.scene.add(roof);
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
    this.scene.add(stand(mouth, 3.2));

    yield;
    yield* this.trees(height, few);
    // the moon stands over the left shoulder and rakes along the wall: every stone has a side for it
    const moon = new DirectionalLight('#cfe9e6', 2.5);
    moon.target.position.set(-110, -20, 10);
    moon.position.set(-420, 580, 700).multiplyScalar(0.62).add(moon.target.position);
    moon.castShadow = true;
    const c = moon.shadow.camera;
    [c.left, c.right, c.top, c.bottom, c.near, c.far] = [-260, 260, 190, -190, 20, 1300];
    moon.shadow.mapSize.set(few ? 1024 : 2560, few ? 768 : 1880);
    moon.shadow.normalBias = few ? 0.7 : 0.3;
    moon.shadow.radius = 1.5;
    // nothing that throws a shadow here ever moves, so the map is drawn once
    moon.shadow.autoUpdate = false;
    moon.shadow.needsUpdate = true;
    this.moon = moon;
    this.scene.add(
      moon,
      moon.target,
      new HemisphereLight('#4c7c84', '#142c2e', 0.4),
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
    // only the beam of the headlamp moves
    this.scene.updateMatrixWorld(true);
    this.scene.traverse((o) => (o.matrixAutoUpdate = false));
    this.beam.matrixAutoUpdate = this.beam.target.matrixAutoUpdate = true;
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
    sheen.value = 1.15;
    this.train.place(this.path, this.s, DECK);
    const h = this.train.head;
    this.u.uHeadP.value.set(h.x, 2.6, h.z);
    this.u.uHeadD.value.set(Math.cos(h.a), -Math.sin(h.a));
    this.beam.position.set(h.x, 2.4, h.z);
    this.beam.target.position.set(h.x + Math.cos(h.a) * 40, 2, h.z - Math.sin(h.a) * 40);
    this.beam.intensity = 900 * clamp((this.portal - 4 - this.s) / 30);
    const cam = this.camera;
    const { from, aim, to, at } = this;
    if (tall) from.set(-64 + k * 8, 8, 142 - k * 10);
    else from.set(-72 + k * 11, 9 - k * 2, 138 - k * 9);
    if (tall) aim.set(-27, -34, 8);
    else aim.set(-19 + k * 3, -9, 12);
    // the last move goes along the rails and into the mouth
    const q = into * into * (3 - 2 * into);
    this.path.at(this.portal - lerp(70, 1.5, q), at);
    cam.position.lerpVectors(from, to.set(at.x, 4.9, at.z), clamp(q * 1.35));
    this.path.at(this.portal + 20, at);
    cam.lookAt(aim.lerp(to.set(at.x, 3.1, at.z), clamp(q * 1.6)));
  }

  dispose(): void {
    this.train.dispose();
    this.beam.dispose();
    this.moon?.dispose();
    this.stone.dispose();
    this.noise?.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      (o.geometry as BufferGeometry).dispose();
      (o.material as Material).dispose();
    });
  }

  /** The viaduct, built slice by slice so that every slice can follow the bend of the line. */
  private *arches(len: number): Job<BufferGeometry> {
    const [spring, top, half, N] = [SPRING, -0.5, HALF, 48];
    const pos: number[] = [];
    const uv: number[] = [];
    /** vertices of the vaults, whose normals point at the axis of the arch so that no facet shows */
    const round = new Map<number, [number, number, number]>();
    // s runs back along the line from the portal, o is the distance from its middle
    const quad = (c: [number, number, number][], t: [number, number][]): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        const [s, y, o] = c[i] ?? [0, 0, 0];
        const q = this.path.at(this.portal + s);
        pos.push(q.x + Math.sin(q.a) * o, y, q.z + Math.cos(q.a) * o);
        uv.push(...(t[i] ?? [0, 0]));
      }
    };
    const slice = (
      [a, ya]: [number, number],
      [b, yb]: [number, number],
      run: number,
      axis?: number,
    ): void => {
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
      if (ya > DEEP) {
        const first = pos.length / 3;
        if (axis !== undefined)
          [a, b, b, a, b, a].forEach((_, i) => {
            const s = i === 0 || i === 3 || i === 5 ? a : b;
            const y = s === a ? ya : yb;
            const t = this.path.at(this.portal + s).a;
            round.set(first + i, [(axis - s) * Math.cos(t), spring - y, (s - axis) * Math.sin(t)]);
          });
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
      }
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
      yield;
      for (const k of [0, 1])
        slice([x - (k * PIER) / 2, DEEP], [x - ((k + 1) * PIER) / 2, DEEP], 0);
      flank(x - PIER);
      const at = (k: number): [number, number] => [
        x - PIER - SPAN / 2 + (Math.cos((k / N) * Math.PI) * SPAN) / 2,
        spring + (Math.sin((k / N) * Math.PI) * SPAN) / 2,
      ];
      for (let k = 0; k < N; k++) slice(at(k), at(k + 1), (k * 31.4) / N, x - PIER - SPAN / 2);
      flank(x - PIER - SPAN);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.computeVertexNormals();
    const nor = g.getAttribute('normal') as BufferAttribute;
    const v = new Vector3();
    for (const [i, [x, y, z]] of round) {
      v.set(x, y, z).normalize();
      // keep the side the triangle faces, the shader turns the normal by it
      if (v.x * nor.getX(i) + v.y * nor.getY(i) + v.z * nor.getZ(i) < 0) v.negate();
      nor.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }

  /** Coursed rubble, or smooth-cut blocks. MOUTH is for the portal, where the drawing has the crown of the arch at a known height. */
  private masonry(kind: 'WALL' | 'DRESSED' | 'MOUTH' = 'WALL'): MeshLambertMaterial {
    const m = new MeshLambertMaterial({ color: '#77817c', side: DoubleSide });
    m.defines = { USE_UV: '', [kind]: 1 };
    const { tone, relief, tile } = this.stone;
    const maps = { uTone: { value: tone }, uRelief: { value: relief }, uTile: { value: tile } };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u, maps);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vPool,vWN;varying vec2 vS;attribute vec4 aEdge;attribute float aOwn;varying vec4 vEdge;varying float vOwn;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPool=(modelMatrix*vec4(position,1.)).xyz;vWN=mat3(modelMatrix)*normal;vS=uv;vEdge=aEdge;vOwn=aOwn;',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec2 vS;varying vec3 vWN;varying vec4 vEdge;varying float vOwn;uniform sampler2D uTone,uRelief;uniform vec2 uTile;${NOISE}${POOL_HEAD}${MIST}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 #ifdef DRESSED
 vec4 st=texture(uTone,vS/uTile*.31+.37);vec3 tone=mix(vec3(.62),st.rgb*st.rgb,.5)*(.52+.84*vOwn)*(.80+.30*smoothstep(.0,.5,vEdge.y));st.a=0.;
 // an open joint round every block, as wide as it is and never thinner than the picture can show
 vec2 je=min(vEdge.xy,vEdge.zw-vEdge.xy);float jw=fwidth(vS.x)+fwidth(vS.y);float jo=1.-smoothstep(.012,.05+jw*.8,min(je.x,je.y));tone*=1.-jo*.85*(.07/(.07+jw*.35));
 #else
 vec4 st=texture(uTone,vS/uTile);vec3 tone=st.rgb*st.rgb;
 #endif
 // a wall this long is never one colour: seasons of quarrying, damp, moss towards the foot
 diffuseColor.rgb*=tone*1.55*(.66+.62*fbm(vS*.16))*(.86+.28*n2(vS*.9));
 float run=n2(vec2(vS.x*.9,vS.y*.05))*.6+.4*n2(vec2(vS.x*3.1,vS.y*.11));diffuseColor.rgb*=1.-.34*smoothstep(.52,.8,run)*smoothstep(-22.,0.,vS.y);
 diffuseColor.rgb*=mix(.40,1.,smoothstep(-58.,-10.,vS.y));
 #ifdef MOUTH
 // a century of smoke: thickest over the crown, thinning upwards
 float up=vS.y-3.1;float r=length(vec2(vS.x,max(up,0.)));float soot=smoothstep(4.8,.2,r-2.9)*smoothstep(-2.6,1.2,up)*(.7+.5*fbm(vec2(vS.x*1.1,vS.y*.35)));
 diffuseColor.rgb*=1.-.96*clamp(soot*1.35,0.,1.);
 // icicles and frozen seepage beside it
 float ice=smoothstep(.60,.78,n2(vec2(vS.x*3.1,vS.y*.20+4.)))*smoothstep(5.8,3.6,abs(vS.x))*step(2.9,abs(vS.x))*smoothstep(5.,1.,vS.y);
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.60,.62),ice*.75);
 #endif
 // snow stays on the shoulders of the stones where the wind left it, and on everything that faces up
 vec3 wn=normalize(vWN);float ledge=st.a*smoothstep(.50,.74,fbm(vS*vec2(.21,.34)+9.));
 #ifdef MOUTH
 ledge*=smoothstep(.7,.9,abs(dot(wn.xz,vec2(.9553,-.2955))));float top_=smoothstep(.55,.8,wn.y);
 #else
 float top_=smoothstep(.55,.8,abs(wn.y))*step(vS.y,1.); // the vaults never see snow
 #endif
 ledge=max(ledge*.8,top_);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.76,.77),ledge*.88);`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
 #ifndef DRESSED
 {vec3 rn=texture(uRelief,vS/uTile).xyz*2.-1.;vec2 g=-rn.xy/max(rn.z,.2);
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);vec2 ux=dFdx(vS),uy=dFdy(vS);float det=ux.x*uy.y-ux.y*uy.x;
 vec3 T=(dx*uy.y-dy*ux.y)/(abs(det)<1e-9?1e-9:det),B=(dy*ux.x-dx*uy.x)/(abs(det)<1e-9?1e-9:det);
 normal=normalize(normal-(g.x*T/max(dot(T,T),.05)+g.y*B/max(dot(B,B),.05))*.9);}
 #endif`,
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*pools(vPool)*mix(.05,.5,smoothstep(.5,.9,abs(normalize(vWN).y))*step(vS.y,1.));\n#ifdef MOUTH\n{float q=dot(vPool.xz,vec2(.9553,-.2955));outgoingLight*=exp(-max(0.,q+3.4)*.34);}\n#else\noutgoingLight=mist(outgoingLight,vPool,length(vViewPosition));\n#endif\n#include <opaque_fragment>',
        );
    };
    return m;
  }

  /** Grown trees, each with its own shape, snow and shadow; the nearest are drawn branch by branch. */
  private *trees(height: (x: number, z: number) => number, few: boolean): Job<void> {
    const r = random(303);
    const lam = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
    lam.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vPool;')
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvPool=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}${POOL_HEAD}${MIST}`)
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*pools(vPool)*.6;outgoingLight=mist(outgoingLight,vPool,length(vViewPosition));\n#include <opaque_fragment>',
        );
    };
    const eye = [-60, 110] as const;
    const line = [0, 60, 120, 200, 300].map((s) => this.path.at(this.portal - s));
    const goal = few ? 420 : 1100;
    const close = few ? 40 : 130;
    yield;
    const far = new InstancedMesh(spruce(few ? 12 : 15, 9, 1, 0.6), lam, goal);
    yield;
    const near = new InstancedMesh(spruce(few ? 20 : 30, 5, 3, 1.15), lam, close);
    const m = new Matrix4();
    const up = new Vector3(0, 1, 0);
    const spin = new Quaternion();
    const at = new Vector3();
    const size = new Vector3();
    let [a, b] = [0, 0];
    for (let i = 0; i < 24000 && a < goal; i++) {
      if (i % 24 === 0) yield;
      const x = -430 + r() * 800;
      const z = -520 + r() * 660;
      const h = height(x, z);
      const steep = Math.hypot(height(x + 5, z) - h, height(x, z + 5) - h) / 5;
      if (steep > 0.95 || h > 210) continue;
      if (Math.min(...line.map((p) => Math.hypot(p.x - x, p.z - z))) < 16 && h > -34) continue;
      const away = Math.hypot(x - eye[0], z - eye[1]);
      // nothing may stand in the way of the camera, and no tree is good enough to be looked at from ten metres
      const lane = clamp((x + 60) / 65) * (z > 0 ? 1 : 0.6);
      if (away < 60 || (h > -30 && z > 110 - lane * 105 && x > -60)) continue;
      const tall = 11 + r() * 15;
      const fine = away < 210 && b < close;
      (fine ? near : far).setMatrixAt(
        fine ? b++ : a++,
        m.compose(
          at.set(x, h - 0.5, z),
          spin.setFromAxisAngle(up, r() * 6.28),
          size.set(tall * 1.05, tall * (0.95 + r() * 0.3), tall * 1.05),
        ),
      );
    }
    far.count = a;
    near.count = b;
    for (const t of [far, near]) {
      t.castShadow = t.receiveShadow = true;
      t.frustumCulled = false;
      this.scene.add(t);
    }
  }
}
