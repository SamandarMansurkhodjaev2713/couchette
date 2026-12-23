import {
  BackSide,
  Color,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  SphereGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type Texture,
} from 'three';
import type { Kind } from '../content/types';
import { model, picture } from './assets';
import { Fog } from './fog';
import { Glass } from './glass';
import { Land } from './land';
import { Pass } from './pass';
import { Passing } from './passing';
import { Post } from './post';
import { CRUISE, joints, ride, type Ride } from './ride';
import { Room } from './room';
import { trainParts, type TrainParts } from './train';
import { Twin } from './twin';
import { clamp, lerp, step3, Valley } from './valley';

export interface StageOptions {
  canvas: HTMLCanvasElement;
  tall: boolean;
  few: boolean;
  still: boolean;
  intro: boolean;
  onJoint?: (strength: number) => void;
}

interface Pose {
  p: [number, number, number];
  /** yaw to the right, pitch up, roll of the head, radians */
  a: [number, number, number];
  h: number;
}
// Three ways of lying at the same window: propped on the pillow, flat on it, turned towards the light.
const WIDE: Record<1 | 2 | 4, Pose> = {
  1: { p: [-0.16, 1.79, 0.9], a: [0.03, -0.055, 0], h: 88 },
  2: { p: [0, 1.87, 0.86], a: [0, -0.2, 0.02], h: 88 },
  4: { p: [-0.06, 1.82, 0.72], a: [0.1, -0.1, -0.07], h: 90 },
};
const TALL: Record<1 | 2 | 4, Pose> = {
  1: { p: [0.0, 1.76, 0.8], a: [0.0, -0.12, 0], h: 50 },
  2: { p: [0.02, 1.72, 0.98], a: [0, -0.1, 0.03], h: 50 },
  4: { p: [-0.02, 1.74, 0.72], a: [0.03, -0.12, -0.07], h: 50 },
};
const LAMP_GAP = 34;

const hash = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Owns the renderer and decides what the night shows. One call to frame() per animation frame. */
export class Stage {
  /** scroll target 0..5; whole numbers are stops, fractions are the way between them */
  target = 0;
  u = 0;
  lamp = false;
  /** the lost page: no villages, one lamp in the dark */
  lonely = false;
  kind: Kind = 'four';
  dist = 0;
  speed = 0;
  /** how deep inside a mountain we are, 0..1 */
  closed = 0;
  readonly fog: Fog;
  private readonly r: WebGLRenderer;
  private readonly land = new Land();
  private readonly post = new Post();
  private readonly cam = new PerspectiveCamera(60, 1, 0.02, 60);
  private readonly outCam = new PerspectiveCamera(60, 1, 0.05, 2000);
  private readonly out: WebGLRenderTarget;
  private readonly ref: WebGLRenderTarget;
  private readonly main: WebGLRenderTarget;
  private readonly win: Vector4;
  private readonly inner = new Scene();
  private readonly mirror = new Scene();
  private readonly twinScene = new Scene();
  private valley: Valley | null = null;
  private pass: Pass | null = null;
  private room: Room | null = null;
  private glass: Glass | null = null;
  private twin: Twin | null = null;
  private twins: Twin['group'][] = [];
  private passing: Passing | null = null;
  private readonly rideNow: Ride = { roll: 0, side: 0, heave: 0, pitch: 0, kick: 0 };
  private lampNow = 0;
  private readonly lit = new Vector3(0.1, 1, 0.1);
  private introT: number;
  private time = 0;
  private joint = 0;
  private passSeen = false;
  private readonly head = new Vector2();
  private readonly headTo = new Vector2();
  private swing = 0;
  private swingV = 0;
  private size = { w: 1, h: 1 };
  private quality = 1;
  private cost = 16;
  private costN = 0;
  private readonly ray = new Raycaster();
  private dead = false;

  constructor(private readonly o: StageOptions) {
    const r = new WebGLRenderer({
      canvas: o.canvas,
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.r = r;
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NoToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.autoClear = true;
    r.setClearColor(new Color('#04100f'), 1);
    const rt = (mips: boolean, samples: number, depth: boolean): WebGLRenderTarget =>
      new WebGLRenderTarget(2, 2, {
        type: HalfFloatType,
        samples,
        depthBuffer: depth,
        generateMipmaps: mips,
        minFilter: mips ? LinearMipmapLinearFilter : LinearFilter,
        magFilter: LinearFilter,
      });
    this.out = rt(true, o.few ? 2 : 4, true);
    this.ref = rt(false, 0, true);
    this.main = rt(true, 2, true);
    this.win = o.tall ? new Vector4(0.36, 1.2, 2.16, 0.09) : new Vector4(0.8, 1.2, 2.08, 0.09);
    this.fog = new Fog(
      (this.win.x * 2) / (this.win.z - this.win.y),
      o.tall ? 'glass-tall' : 'glass-wide',
    );
    this.introT = o.intro ? 0 : 1;
  }

  /** The valley first, because it is the first picture; the rest of the night follows behind it. */
  async loadFirst(): Promise<void> {
    const glb = await model('train');
    if (this.dead) return;
    const parts = trainParts(glb);
    const env = this.skyProbe();
    this.valley = new Valley(parts, env, this.o.tall, this.o.few);
    this.valley.resize(this.size.w / this.size.h);
    this.valley.update(0.016, 1, 0, true);
    await this.warm(this.valley.scene, this.valley.camera);
    this.rest = this.loadRest(parts, env);
  }

  rest: Promise<void> = Promise.resolve();

  private async loadRest(parts: TrainParts, env: Texture): Promise<void> {
    const { tall, few } = this.o;
    const n = tall ? 'tall' : 'wide';
    const [room, bake, cloth, bed, map, lit, twin, twinBake] = await Promise.all([
      model(`room-${n}`),
      picture(`${n}-room`, false),
      picture(`${n}-curtain`, false),
      picture(`${n}-bed`, false),
      picture(few ? 'passing-s' : 'passing', true, true),
      picture('passing-lit', false, true),
      model('twin'),
      picture('twin', false),
    ]);
    if (this.dead) return;
    const bulb = tall ? new Vector3(-0.48, 1.95, 0.14) : new Vector3(-0.905, 2.02, 0.145);
    const shared = this.land.u;
    this.room = new Room(room, { Room: bake, Curtain: cloth, Bed: bed }, shared, this.win, bulb);
    this.glass = new Glass(this.win, this.fog.texture, { ...shared, ...this.room.u });
    this.inner.add(this.room.group, this.glass.mesh);
    // the reflection is the same room, turned inside out through the pane
    const back = this.room.group.clone();
    back.scale.z = -1;
    this.mirror.add(back);
    this.passing = new Passing(map, lit, shared, few);
    this.twin = new Twin(twin, twinBake);
    this.twins = [this.twin.group, this.twin.group.clone(), this.twin.group.clone()];
    this.twinScene.add(...this.twins);
    for (const t of [bake, cloth, bed, map, lit, twinBake]) {
      this.r.initTexture(t);
      await this.breath();
    }
    const oc = this.outCam;
    for (const [scene, cam] of [
      [this.land.back, oc],
      [this.passing.scene, oc],
      [this.land.front, oc],
      [this.twinScene, oc],
      [this.inner, this.cam],
      [this.mirror, this.cam],
    ] as const)
      await this.warm(scene, cam);
    await this.breath();
    const pass = new Pass(parts, env, map, few);
    pass.resize(this.size.w / this.size.h);
    await this.warm(pass.scene, pass.camera);
    this.pass = pass;
  }

  private readonly breath = (): Promise<void> => new Promise((ok) => setTimeout(ok, 30));

  /**
   * Compiles in parallel and then draws once into a corner nobody sees: the driver builds its
   * pipelines at the first draw, and that must not fall into the middle of a scroll.
   */
  private async warm(scene: Scene, cam: PerspectiveCamera): Promise<void> {
    if (this.dead) return;
    this.r.setRenderTarget(this.main);
    const done = this.r.compileAsync(scene, cam);
    this.r.setRenderTarget(null);
    await done;
    await this.breath();
    if (this.dead) return;
    this.r.setRenderTarget(this.main);
    this.r.setScissorTest(true);
    this.main.scissorTest = true;
    this.main.scissor.set(0, 0, 2, 2);
    this.r.render(scene, cam);
    this.main.scissorTest = false;
    this.r.setScissorTest(false);
    this.r.setRenderTarget(null);
    await this.breath();
  }

  get ready(): boolean {
    return this.pass !== null;
  }

  resize(w: number, h: number): void {
    this.size = { w, h };
    const dpr = Math.min(window.devicePixelRatio || 1, this.o.few ? 1.6 : 1.5) * this.quality;
    this.r.setPixelRatio(dpr);
    this.r.setSize(w, h, false);
    const [W, H] = [Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr))];
    this.main.setSize(W, H);
    this.out.setSize(Math.round(W * 0.85), Math.round(H * 0.85));
    this.ref.setSize(W >> 1, H >> 1);
    this.post.u.uRes.value.set(W, H);
    this.valley?.resize(w / h);
    this.pass?.resize(w / h);
  }

  /** x, y in -1..1; the head follows the hand a little, and that is where the depth comes from. */
  point(x: number, y: number): void {
    this.headTo.set(clamp(x, -1, 1), clamp(y, -1, 1));
  }

  /** Where a pointer touches the pane: u, v across the glass, or null when it is off the glass. */
  touch(x: number, y: number): { u: number; v: number } | null {
    if (!this.glass || this.scene() !== 'berth') return null;
    this.ray.setFromCamera(new Vector2(x, y), this.cam);
    const { origin: a, direction: d } = this.ray.ray;
    if (d.z >= 0) return null;
    const t = -a.z / d.z;
    const u = (a.x + d.x * t + this.win.x) / (2 * this.win.x);
    const v = (this.win.z - (a.y + d.y * t)) / (this.win.z - this.win.y);
    return u > -0.02 && u < 1.02 && v > -0.02 && v < 1.02 ? { u, v } : null;
  }

  scene(): 'valley' | 'berth' | 'pass' | 'sea' {
    const u = this.u;
    if (!this.ready || u < 0.5) return 'valley';
    if (u < 2.5) return 'berth';
    if (u < 3.5) return 'pass';
    return u < 4.66 ? 'berth' : 'sea';
  }

  skipIntro(): void {
    this.introT = Math.max(this.introT, 0.985);
  }

  get introDone(): boolean {
    return this.introT >= 1;
  }

  frame(dt: number): void {
    if (this.dead || !this.valley) return;
    const { still, tall } = this.o;
    dt = Math.min(dt, 0.05);
    this.adapt(dt);
    this.time += dt;
    // the scroll asks, the train answers with a little mass
    if (still) this.u = Math.round(this.target);
    else this.u += (this.target - this.u) * (1 - Math.exp(-dt / 0.16));
    if (Math.abs(this.target - this.u) < 0.0004) this.u = this.target;
    const u = this.u;
    const f = u - Math.floor(u);
    const where = this.scene();
    const p = this.post.u;
    p.uTime.value = still ? 0 : this.time;
    p.uCover.value = p.uMouth.value = p.uBlack.value = p.uFlash.value = 0;
    p.uDayP.value = 0;
    this.lampNow += ((this.lamp ? 1 : 0) - this.lampNow) * (1 - Math.exp(-dt / 0.09));
    if (u < 1) {
      p.uCover.value = clamp((f - 0.2) / 0.6);
      p.uRun.value = still ? 0 : (p.uRun.value + dt * 7.5) % 1000;
    }
    if (where === 'valley') {
      if (this.introT < 1) this.introT = Math.min(1, this.introT + dt / 2.4);
      const k = this.introT < 0.1 ? 0 : step3(0.1, 1, this.introT);
      this.valley.update(dt, k, step3(0, 0.52, u), still);
      p.uExp.value = 1.75;
      p.uBloom.value = 0.075;
      this.toMain(this.valley.scene, this.valley.camera);
    } else if (where === 'pass' && this.pass) {
      if (!this.passSeen) this.pass.reset();
      this.passSeen = true;
      p.uBlack.value = u < 3 ? 1 - step3(0.52, 0.72, f) : step3(0.36, 0.49, f);
      this.pass.update(dt, clamp((u - 2.5) / 0.9), u < 3 ? 0 : step3(0.02, 0.5, f), still, tall);
      p.uExp.value = 1.55;
      p.uBloom.value = 0.07;
      this.toMain(this.pass.scene, this.pass.camera);
    } else if (where === 'sea') this.sea(dt, f);
    else this.berth(dt, u, f);
    if (where !== 'pass') this.passSeen = false;
    this.post.u.uTex.value = this.main.texture;
    this.post.render(this.r);
  }

  private toMain(scene: Scene, cam: PerspectiveCamera): void {
    this.r.setRenderTarget(this.main);
    this.r.render(scene, cam);
  }

  private travel(dt: number, v: number): void {
    this.speed += clamp(v - this.speed, -14 * dt, 9 * dt);
    if (this.o.still) this.speed = 0;
    this.dist = (this.dist + this.speed * dt) % 43200;
    const j = joints(this.dist);
    if (j !== this.joint) {
      this.joint = j;
      if (this.speed > 2) this.o.onJoint?.(this.speed / CRUISE);
    }
  }

  private berth(dt: number, u: number, f: number): void {
    const { room, glass, twin, passing, land } = this;
    if (!room || !glass || !twin || !passing) return;
    const { still, tall } = this.o;
    const poses = tall ? TALL : WIDE;
    const halt = step3(1.18, 1.72, u) * (1 - step3(2.2, 2.42, u));
    this.travel(dt, CRUISE * (1 - halt));
    const day = u >= 3.5 ? 1 : 0;
    const L = land.u;
    L.uDist.value = this.dist;
    L.uTime.value = still ? 3 : this.time;
    L.uBlur.value = Math.max(0.004, this.speed / 110);
    L.uDay.value = day * step3(3.55, 4.1, u);
    L.uDay.value = day ? lerp(0.35, 1, step3(3.7, 4.2, u)) : 0;
    L.uCoast.value = day;
    L.uLake.value = day ? 0 : 1;
    L.uTown.value = this.lonely ? 0 : 1;
    L.uFull.value = 0;
    L.uOwn.value = day ? 0.15 : 1;
    L.uSnow.value = day ? 0 : 0.8;
    L.uWire.value = day ? 0 : 1 - step3(1.3, 1.6, u);
    // tunnels: into the mountain after midnight, out of it at dawn, and one last one before the sea
    const tun =
      u < 2.6 ? step3(2.36, 2.47, u) : u < 4 ? 1 - step3(3.66, 3.78, u) : step3(4.12, 4.22, u);
    L.uTun.value = tun;
    this.closed = tun;

    // head
    const q = ride(still ? 0 : this.time, this.dist, this.speed, this.rideNow);
    const calm = u > 4 ? 1 - step3(4.2, 4.4, u) : 1;
    this.head.lerp(this.headTo, 1 - Math.exp(-dt / 0.35));
    const a = u < 2 ? poses[1] : u < 3.5 ? poses[2] : poses[4];
    const b = u < 2 ? poses[2] : a;
    const k = u < 2 ? step3(1.08, 1.8, u) : 0;
    const mix3 = (i: 0 | 1 | 2, w: 'p' | 'a'): number => lerp(a[w][i], b[w][i], k);
    // the last tunnel: you sit up and lean towards the glass in the dark
    const lean = u > 4 ? step3(4.1, 4.6, u) : 0;
    const breathe = still ? 0 : Math.sin(this.time * 1.35) * 0.0016;
    const cam = this.cam;
    cam.position.set(
      mix3(0, 'p') + this.head.x * 0.035 + q.side * 0.6 * calm,
      mix3(1, 'p') + this.head.y * 0.02 + breathe + q.heave + q.kick * 0.0016,
      mix3(2, 'p') - lean * 0.16,
    );
    cam.rotation.set(
      mix3(1, 'a') + q.pitch - this.head.y * 0.012,
      -mix3(0, 'a') + this.head.x * 0.03,
      mix3(2, 'a') + q.roll * 0.35,
      'YXZ',
    );
    const aspect = this.size.w / this.size.h;
    const hf = (lerp(a.h, b.h, k) * Math.PI) / 360;
    cam.fov = clamp((2 * Math.atan(Math.tan(hf) / aspect) * 180) / Math.PI, 40, tall ? 84 : 74);
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    // the land does not sway, the carriage does: undo the body motion for the outside camera
    const oc = this.outCam;
    oc.copy(cam, false);
    oc.near = 0.05;
    oc.far = 2000;
    oc.rotation.z -= q.roll * calm;
    oc.position.x -= q.side;
    oc.position.y += q.heave * 2 + q.kick * 0.004;
    oc.updateProjectionMatrix();
    oc.updateMatrixWorld();

    // things that hang
    const pull = -q.roll * 9.8 * 0.5 - this.swing * 22 - this.swingV * 1.1 + q.kick * 0.02;
    this.swingV += pull * dt;
    this.swing += this.swingV * dt;
    room.u.uSwing.value = still ? 0 : clamp(this.swing * 0.5, -0.05, 0.05);

    // lamps beside the line
    const on = day || still ? (still && u < 1.5 ? 1 : 0) : 1;
    const inTunnel = tun > 0.5;
    const gap = inTunnel ? 26 : LAMP_GAP;
    const base = Math.floor(this.dist / gap);
    for (let i = 0; i < 4; i++) {
      const n = base + i - 1;
      const P = L.uLampP.value[i];
      const C = L.uLampC.value[i];
      if (!P || !C) continue;
      const x = n * gap - this.dist;
      const seen =
        inTunnel || still
          ? 1
          : this.lonely
            ? n % 6 === 0
              ? 1.4
              : 0
            : hash(Math.floor(n / 5) + 3) < 0.55
              ? 1
              : 0;
      const edge = 1 - step3(gap * 1.2, gap * 1.9, Math.abs(x));
      if (inTunnel) {
        P.set(x, 2.5, -1.7, 0);
        C.set(0.62, 0.86, 0.78).multiplyScalar(0.1 * edge * (u > 4.18 ? 0 : 1) * (day ? 0.8 : 1));
      } else {
        const sodium = hash(Math.floor(n / 5) + 11) < 0.7;
        P.set(still ? -1.5 : x, 3.35, -6.2 - hash(n) * 0.6, 0);
        if (sodium) C.set(1, 0.62, 0.34);
        else C.set(0.78, 0.96, 0.9);
        C.multiplyScalar(2.1 * seen * on * edge * (1 - step3(1.45, 1.75, u)));
      }
    }

    // the twin from Trieste
    const near = u > 1.3 && u < 2.5;
    this.twinScene.visible = near;
    const ku = this.kind;
    const want = [
      ku === 'seat' ? 1 : 0.17,
      ku === 'four' ? 1 : 0.17,
      ku === 'two' ? 1 : 0.17,
    ] as const;
    const t = 1 - Math.exp(-dt / 0.12);
    this.lit.set(
      lerp(this.lit.x, want[0], t),
      lerp(this.lit.y, want[1], t),
      lerp(this.lit.z, want[2], t),
    );
    if (near) {
      const come = 1 - step3(1.3, 1.88, u);
      const go = clamp((u - 2.08) / 0.36);
      let tx = come * come * 46 - go * go * 58;
      // on the phone the tall window frames one compartment at a time, and the train shifts to it
      if (tall) tx += (ku === 'seat' ? 2.12 : ku === 'two' ? -2.12 : 0) * 1;
      this.twinX = tall ? this.twinX + (tx - this.twinX) * (1 - Math.exp(-dt / 0.22)) : tx;
      const w = 11.56;
      const wrapped = ((((this.twinX + w / 2) % w) + w) % w) - w / 2;
      const c = Math.abs(this.twinX) < w * 0.6 ? this.twinX : wrapped;
      this.twins.forEach((g, i) => (g.position.x = c + (i === 1 ? w : i === 2 ? -w : 0)));
      twin.on.copy(this.lit);
      twin.eye.copy(oc.position);
      const lx = ku === 'seat' ? -2.12 : ku === 'two' ? 2.12 : 0;
      room.u.uTwinX.value = c + lx;
      const g = (1 - come) * (1 - go) * 0.34 + 0.06;
      room.u.uTwin.value.setRGB(1 * g, 0.62 * g, 0.4 * g);
    } else room.u.uTwin.value.setRGB(0, 0, 0);

    // light inside
    const dawn = L.uDay.value;
    const dark = 1 - tun;
    const s = lerp(0.075, 1.5, dawn) * dark;
    room.u.uSky.value.setRGB(
      lerp(0.55, 1.0, dawn) * s,
      lerp(0.95, 0.74, dawn) * s,
      lerp(1.0, 0.62, dawn) * s,
    );
    const moon = (day ? 0 : 1) * dark * (1 - step3(1.3, 1.7, u)) * 0.16;
    room.u.uMoon.value.setRGB(0.66 * moon, 0.98 * moon, moon);
    room.u.uAmb.value = lerp(0.6, 1.4, dawn) * lerp(0.35, 1, dark);
    room.u.uLamp.value = this.lampNow * lerp(3.6, 0.9, dawn);
    room.u.uEyeIn.value.copy(cam.position);

    // glass
    const cold = day
      ? 0.3 * (1 - step3(3.9, 4.15, u)) + 0.05
      : lerp(0.12, 0.3, step3(1.5, 1.95, u)) * (1 - step3(2.1, 2.35, u));
    // nobody has to wipe: left alone for eight seconds the pane clears by itself
    this.idle = near && !this.fog.touched ? this.idle + dt : 0;
    glass.u.uFog.value = cold * (1 - 0.8 * step3(8, 11, this.idle));
    glass.u.uRefl.value = 1;
    this.fog.step(dt, Math.abs(q.kick));

    // 1. outside
    land.aim(oc, this.out.height);
    this.r.setRenderTarget(this.out);
    this.r.autoClear = false;
    this.r.clear();
    if (tun < 1) {
      this.r.render(land.back, oc);
      passing.density(day ? 0.55 : 0.62, day || this.lonely ? 0 : 0.5);
      this.r.render(passing.scene, oc);
    }
    if (near) this.r.render(this.twinScene, oc);
    this.r.render(land.front, oc);
    this.r.autoClear = true;
    // 2. the room in the glass, only when there is light in the room to reflect
    this.r.setRenderTarget(this.ref);
    this.r.setClearColor(0x000000, 1);
    if (this.lampNow > 0.01 || dawn > 0 || !still) this.r.render(this.mirror, cam);
    else this.r.clear();
    // 3. the room
    glass.u.uOut.value = this.out.texture;
    glass.u.uRef.value = this.ref.texture;
    glass.u.uRes.value.set(this.main.width, this.main.height);
    glass.u.uLod.value = Math.log2(this.main.width / 1100);
    this.toMain(this.inner, cam);

    const p = this.post.u;
    p.uExp.value = lerp(lerp(2.3, 0.38, this.lampNow), 1.0, dawn);
    p.uBloom.value = 0.085;
    p.uDayP.value = dawn;
    if (u > 2)
      p.uBlack.value =
        u < 3 ? step3(0.44, 0.5, f) : u < 4 ? 1 - step3(0.5, 0.58, f) : step3(0.34, 0.5, f);
    // a breath of light before the picture changes
    if (u > 4) p.uFlash.value = step3(0.635, 0.66, f) * 1.4;
  }

  private twinX = 0;
  private idle = 0;

  private sea(dt: number, f: number): void {
    const { land, passing } = this;
    const { still } = this.o;
    const k = this.u >= 5 ? 1 : f;
    this.travel(dt, 17);
    const L = land.u;
    L.uDist.value = this.dist;
    L.uTime.value = still ? 3 : this.time;
    L.uBlur.value = Math.max(0.004, this.speed / 110);
    L.uDay.value = 1;
    L.uCoast.value = 1;
    L.uLake.value = 0;
    L.uFull.value = 1;
    L.uOwn.value = L.uSnow.value = L.uWire.value = L.uTun.value = 0;
    L.uLampC.value.forEach((c) => c.set(0, 0, 0));
    this.head.lerp(this.headTo, 1 - Math.exp(-dt / 0.5));
    const oc = this.outCam;
    const aspect = this.size.w / this.size.h;
    oc.position.set(this.head.x * 0.05, 1.9, 0.1);
    oc.rotation.set(
      (aspect < 1 ? -0.02 : -0.012) - this.head.y * 0.01,
      0.0 + this.head.x * 0.02,
      0,
      'YXZ',
    );
    oc.fov =
      aspect < 1 ? 62 : clamp((2 * Math.atan(Math.tan(0.72) / aspect) * 180) / Math.PI, 30, 60);
    oc.aspect = aspect;
    oc.updateProjectionMatrix();
    oc.updateMatrixWorld();
    land.aim(oc, this.main.height);
    this.r.setRenderTarget(this.main);
    this.r.autoClear = false;
    this.r.clear();
    this.r.render(land.back, oc);
    passing?.density(0.4, 0);
    if (passing) this.r.render(passing.scene, oc);
    this.r.render(land.front, oc);
    this.r.autoClear = true;
    const p = this.post.u;
    p.uExp.value = 1;
    p.uBloom.value = 0.07;
    p.uDayP.value = 1;
    const e = 1 - step3(0.66, 0.98, k);
    p.uFlash.value = still ? 0 : e * e * 1.4;
  }

  /** A small gradient world, enough for lacquer and steel to have something to reflect. */
  private skyProbe(): Texture {
    const s = new Scene();
    const m = new MeshBasicMaterial({ side: BackSide, vertexColors: false });
    m.onBeforeCompile = (x) => {
      x.vertexShader = x.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vD;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=normalize(position);');
      x.fragmentShader = x.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vD;')
        .replace(
          '#include <opaque_fragment>',
          'vec3 d=normalize(vD);outgoingLight=mix(vec3(.05,.10,.105),vec3(.012,.03,.034),smoothstep(0.,.6,d.y))+vec3(.24,.30,.29)*smoothstep(0.,-.12,d.y)*.35;outgoingLight+=vec3(2.6,3.1,3.)*pow(max(dot(d,normalize(vec3(-.6,.55,.5))),0.),220.);\n#include <opaque_fragment>',
        );
    };
    const g = new SphereGeometry(10, 32, 24);
    s.add(new Mesh(g, m));
    const gen = new PMREMGenerator(this.r);
    const t = gen.fromScene(s, 0.02).texture;
    gen.dispose();
    g.dispose();
    m.dispose();
    return t;
  }

  /** Resolution follows the price of a frame; it only ever goes down, so it cannot oscillate. */
  private adapt(dt: number): void {
    this.cost += (dt * 1000 - this.cost) * 0.05;
    if (++this.costN < 90) return;
    if (this.cost > (this.o.few ? 30 : 21) && this.quality > 0.5) {
      this.quality *= 0.84;
      this.resize(this.size.w, this.size.h);
    }
    this.costN = 0;
  }

  dispose(): void {
    this.dead = true;
    for (const d of [
      this.valley,
      this.pass,
      this.room,
      this.glass,
      this.twin,
      this.passing,
      this.fog,
      this.land,
      this.post,
      this.out,
      this.ref,
      this.main,
    ])
      d?.dispose();
    this.r.dispose();
  }
}
