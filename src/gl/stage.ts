import {
  Color,
  DirectionalLight,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Raycaster,
  RGBAFormat,
  RGBFormat,
  Scene,
  SRGBColorSpace,
  UnsignedInt101111Type,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type Object3D,
} from 'three';
import './sane';
import type { Kind } from '../content/types';
import { model, picture, release } from './assets';
import { Curtain } from './curtain';
import { Fog } from './fog';
import { Glass } from './glass';
import { Land } from './land';
import { Pass } from './pass';
import { Passing } from './passing';
import { Post } from './post';
import { stoneMaps } from './stone';
import { CRUISE, joints, ride, type Ride } from './ride';
import { Room } from './room';
import { sliced } from './slices';
import { trainParts, type TrainParts } from './train';
import { Twin } from './twin';
import { clamp, lerp, step3, Valley } from './valley';

export interface StageOptions {
  canvas: HTMLCanvasElement;
  tall: boolean;
  few: boolean;
  still: boolean;
  /** the whole arrival, or only the short breath of a second visit */
  intro: 'whole' | 'none';
  /** true while something on the page itself is moving and wants the graphics card */
  busy?: () => boolean;
  onJoint?: (strength: number) => void;
  /** the curtain starts to move: true when it is pulled shut */
  onCurtain?: (shut: boolean) => void;
  /** the train on the next track begins to go by */
  onPassing?: () => void;
}

interface Pose {
  p: [number, number, number];
  /** yaw to the right, pitch up, roll of the head, radians */
  a: [number, number, number];
  h: number;
}
// Three ways of lying at the same window: propped on the pillow, flat on it, turned towards the light.
// On a phone the pane is as wide as the screen in all of them.
const WIDE: Record<1 | 2 | 4, Pose> = {
  1: { p: [-0.16, 1.73, 0.9], a: [0.03, -0.012, 0], h: 88 },
  2: { p: [0, 1.87, 0.86], a: [0, -0.2, 0.02], h: 88 },
  4: { p: [-0.06, 1.82, 0.72], a: [0.1, -0.1, -0.07], h: 90 },
};
const TALL: Record<1 | 2 | 4, Pose> = {
  // low on the pillow: the village stands in the middle of the pane, over it nothing but night
  1: { p: [0.0, 1.54, 0.68], a: [0.0, 0.13, 0], h: 50 },
  2: { p: [0.01, 1.72, 0.8], a: [0, -0.13, 0.03], h: 50 },
  4: { p: [-0.01, 1.73, 0.58], a: [0.09, -0.12, -0.05], h: 50 },
};
const LAMP_GAP = 34;
/** Metres from the pane when it fills the screen. */
const CLOSE = 0.5;
/** Seconds that the train between the valley and the compartment needs to go by. */
const PASSING = 0.75;
/** From here on the pane is dry and as wide as the screen, so it need not be drawn at all. */
const SEA = 4.965;
/** The stretches of the night where one picture is already gone and the next is not there yet. */
const CUTS: [number, number][] = [
  [2.4, 2.6],
  [3.4, 3.68],
];

const hash = (n: number): number => {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
};

/** Owns the renderer and decides what the night shows. One call to frame() per animation frame. */
export class Stage {
  /** scroll target 0..5; whole numbers are stops, fractions are the way between them */
  target = 0;
  /** what is left of the page after the last stop is the day itself, 0 to 1 */
  later = 0;
  /** how much of the scene the last page covers from below, 0 to 1 */
  floor = 0;
  private eve = 0;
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
  /** what somebody wrote on the pane before you */
  word = '';
  private readonly r: WebGLRenderer;
  private readonly land = new Land();
  private readonly post = new Post();
  private readonly curtain = new Curtain();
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
  private hurry = false;
  private time = 0;
  private joint = 0;
  private passSeen = false;
  private readonly head = new Vector2();
  private readonly headTo = new Vector2();
  private swing = 0;
  private swingV = 0;
  private size = { w: 1, h: 1 };
  private quality = 1;
  private cost = 12;
  private beat = 16.7;
  private since = 0;
  /** share of the last half second's frames that came a beat late */
  private late = 0;
  private roof = 1;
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
    // light needs range, not alpha: eleven bits a channel hold the night in half the memory
    const slim = r.extensions.has('EXT_color_buffer_float');
    const rt = (mips: boolean, samples: number, depth: boolean): WebGLRenderTarget =>
      new WebGLRenderTarget(2, 2, {
        type: slim ? UnsignedInt101111Type : HalfFloatType,
        format: slim ? RGBFormat : RGBAFormat,
        samples,
        depthBuffer: depth,
        generateMipmaps: mips,
        minFilter: mips ? LinearMipmapLinearFilter : LinearFilter,
        magFilter: LinearFilter,
      });
    // always behind steamed or wet glass: two samples an edge are as good as four there
    this.out = rt(true, 2, true);
    this.ref = rt(false, 0, true);
    this.main = rt(true, 2, true);
    this.win = o.tall ? new Vector4(0.36, 1.2, 2.16, 0.09) : new Vector4(0.8, 1.2, 2.08, 0.09);
    this.fog = new Fog((this.win.x * 2) / (this.win.z - this.win.y), o.tall, o.still);
    this.introT = o.intro === 'whole' ? 0 : 1;
  }

  /** The valley first, because it is the first picture; the rest of the night follows behind it. */
  async loadFirst(): Promise<void> {
    const glb = await model('train');
    if (this.dead) return;
    const parts = await sliced(trainParts(glb));
    if (this.dead) return;
    const valley = await sliced(Valley.build(parts, this.o.tall, this.o.few));
    if (this.dead) return valley.dispose();
    this.valley = valley;
    valley.resize(this.size.w / this.size.h);
    if (this.introT < 1) valley.arrive();
    valley.update(0, step3(0.1, 1, this.introT), 0, true);
    await this.warm(valley.scene, valley.camera);
    // the first live picture does not share the line with the rest of the night
    this.rest = this.left.then(() => this.loadRest(parts));
    // a file that never comes costs its own stops their scene, never the valley
    this.rest.catch(() => undefined);
  }

  private go: () => void = () => undefined;
  private readonly gone = new Promise<void>((ok) => (this.go = ok));

  /** The signal is green: from here on the arrival runs. */
  depart(at = 0): void {
    if (this.introT <= 0) this.valley?.arrive(at);
    this.moving = true;
    this.begin();
  }
  private moving = false;
  private begin: () => void = () => undefined;
  private readonly left = new Promise<void>((ok) => (this.begin = ok));

  rest: Promise<void> = Promise.resolve();

  private async loadRest(parts: TrainParts): Promise<void> {
    const { tall, few } = this.o;
    const n = tall ? 'tall' : 'wide';
    const [room, bake, cloth, bed, map, lit, form, twin, twinBake] = await Promise.all([
      model(`room-${n}`, this.breath),
      picture(`${n}-room`, false),
      picture(`${n}-curtain`, false),
      picture(`${n}-bed`, false),
      picture(few ? 'passing-s' : 'passing', true, true),
      picture('passing-lit', false, true),
      picture(few ? 'passing-form-s' : 'passing-form', 'raw', true),
      model('twin', this.breath),
      picture('twin', false),
    ]);
    await this.breath();
    if (this.dead) return;
    const bulb = tall ? new Vector3(-0.48, 1.95, 0.14) : new Vector3(-0.905, 2.02, 0.145);
    const shared = this.land.u;
    const bakes = { Room: bake, Curtain: cloth, Bed: bed };
    this.room = await sliced(Room.build(room, bakes, shared, this.win, bulb, few));
    if (this.dead) return this.room.dispose();
    this.glass = new Glass(this.win, this.fog, { ...shared, ...this.room.u });
    this.inner.add(this.room.group, this.glass.mesh);
    // the reflection is the same room, turned inside out through the pane
    const back = this.room.group.clone();
    back.scale.z = -1;
    this.mirror.add(back);
    this.passing = new Passing(map, lit, form, shared, few);
    this.twin = await sliced(Twin.build(twin, twinBake));
    if (this.dead) return this.twin.dispose();
    this.twins = [this.twin.group, this.twin.group.clone(), this.twin.group.clone()];
    this.twinScene.add(...this.twins);
    for (const t of [bake, cloth, bed, map, lit, form, twinBake]) {
      this.r.initTexture(t);
      release(t);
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
    this.inside = true;
    const stone = await stoneMaps(this.r, few, this.breath);
    const pass = await sliced(Pass.build(parts, stone, few));
    if (this.dead) return pass.dispose();
    pass.resize(this.size.w / this.size.h);
    await this.warm(pass.scene, pass.camera);
    this.pass = pass;
  }

  /** Leaves room for a frame, and stays out of the way entirely while the train is arriving. */
  private readonly breath = async (): Promise<void> => {
    await new Promise((ok) => {
      requestAnimationFrame(ok);
      setTimeout(ok, 40);
    });
    if (this.moving && this.introT < 1) await this.gone;
    while (this.o.busy?.()) await new Promise((ok) => setTimeout(ok, 80));
  };

  /**
   * Compiles in parallel and then draws once into a corner nobody sees: the driver builds its
   * pipelines and takes in the geometry at the first draw, and that must not fall into the middle of
   * a scroll. One object at a time, with room for a frame between them.
   */
  private async warm(scene: Scene, cam: PerspectiveCamera): Promise<void> {
    if (this.dead) return;
    this.r.setRenderTarget(this.main);
    const done = this.r.compileAsync(scene, cam);
    this.r.setRenderTarget(null);
    await done;
    const things: Object3D[] = [];
    const lights: DirectionalLight[] = [];
    scene.traverse((o) => {
      if (o instanceof DirectionalLight && o.castShadow) lights.push(o);
      else if (o instanceof Mesh && o.visible) things.push(o);
    });
    for (const l of lights) {
      l.shadow.needsUpdate = false;
      // the map has to exist on the card before the first thing under this light is drawn
      if (l.shadow.map instanceof WebGLRenderTarget) this.r.initRenderTarget(l.shadow.map);
    }
    for (const o of things) o.visible = false;
    for (const o of things) {
      await this.breath();
      if (this.dead) return;
      o.visible = true;
      this.corner(scene, cam);
      o.visible = false;
    }
    for (const o of things) o.visible = true;
    for (const l of lights) {
      await this.breath();
      if (this.dead) return;
      l.shadow.needsUpdate = true;
      this.corner(scene, cam);
    }
    await this.breath();
  }

  private corner(scene: Scene, cam: PerspectiveCamera): void {
    this.r.setRenderTarget(this.main);
    this.r.setScissorTest(true);
    this.main.scissorTest = true;
    this.main.scissor.set(0, 0, 2, 2);
    this.r.render(scene, cam);
    this.main.scissorTest = false;
    this.r.setScissorTest(false);
    this.r.setRenderTarget(null);
  }

  /** Everything on this side of the mountain is there. */
  private inside = false;
  /** 0 in the valley, 1 in the compartment; between them a train goes by and hides the change */
  private door = 0;
  /** the valley had to wait for the compartment and eases back into step with the scroll */
  private held = false;
  private dive = 0;
  /** 0..1, the mist that waits for the mountain */
  private open = 0;

  private behind: (() => void) | null = null;
  private wait = 0;
  private cold = true;

  /**
   * Goes to another hour without flying through the night: the curtain is pulled shut, `then` moves
   * the page, and it opens on whatever is there. A second call before it is shut replaces the first.
   */
  travelTo(then: () => void): void {
    this.skipIntro();
    this.behind = then;
    if (!this.curtain.closing) this.o.onCurtain?.(true);
    this.curtain.pull(true);
    this.wait = 0;
  }
  /** A hand on the page takes it back: a curtain that is not shut yet opens where it was. */
  stay(): boolean {
    if (!this.behind) return false;
    this.behind = null;
    this.curtain.pull(false);
    this.o.onCurtain?.(false);
    return true;
  }
  get travelling(): boolean {
    return this.curtain.closing;
  }

  /** Everything the place needs is built. Until then the page shows a still of it. */
  there(u: number): boolean {
    if (u < 0.42) return true;
    return this.inside && (u < 2.5 || u >= 3.5 || this.pass !== null);
  }

  private veil(dt: number): void {
    const { curtain, target } = this;
    const lag = Math.abs(target - this.u);
    // a throw across half the night would only flicker past: it gets the curtain as well
    if (!curtain.closing && lag > 1.05 && this.inside) {
      curtain.pull(true);
      this.o.onCurtain?.(true);
      this.wait = 0;
    }
    if (!curtain.out) return;
    curtain.update(dt);
    if (!curtain.closing || !curtain.shut) return;
    if (this.behind) {
      this.behind();
      this.behind = null;
      return; // the page has moved, the new hour is read in the next frame
    }
    this.arrive(target);
    this.wait += dt;
    const calm = Math.abs(target - this.last) < 0.8 * dt;
    if (this.wait > 0.09 && (calm || this.wait > 0.6) && (this.there(target) || this.wait > 9)) {
      curtain.pull(false);
      this.o.onCurtain?.(false);
    }
  }
  private last = 0;
  private able = true;

  /** Stands at an hour at once, with nothing left over from the way there. */
  private arrive(u: number): void {
    this.u = u;
    this.door = u > 0.4 && this.inside ? 1 : 0;
    this.held = false;
    this.toward = 0;
    this.asked = u;
    if (u < 1.35) this.fog.say(this.word);
    if (this.introT < 1) {
      this.introT = 1;
      this.go();
    }
  }

  get ready(): boolean {
    return this.inside;
  }

  resize(w: number, h: number): void {
    this.size = { w, h };
    this.r.setPixelRatio(this.density);
    this.r.setSize(w, h, false);
    this.post.u.uRes.value.set(this.r.domElement.width, this.r.domElement.height);
    this.valley?.resize(w / h);
    this.pass?.resize(w / h);
    this.buffers();
  }

  private get density(): number {
    return Math.min(window.devicePixelRatio || 1, this.o.few ? 1.6 : 1.5);
  }

  /** The pictures behind the canvas may be drawn smaller; the canvas itself never changes. */
  private buffers(): void {
    const { w, h } = this.size;
    const dpr = this.density * this.quality;
    const [W, H] = [Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr))];
    this.main.setSize(W, H);
    this.out.setSize(Math.round(W * 0.74), Math.round(H * 0.74));
    this.ref.setSize(W >> 1, H >> 1);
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

  /** Which compartment of the other train lies under the pointer, while it stands beside this one. */
  across(x: number, y: number): Kind | null {
    if (!this.glass || this.curtain.closing || Math.abs(this.u - 2) > 0.14) return null;
    this.ray.setFromCamera(new Vector2(x, y), this.outCam);
    const { origin: a, direction: d } = this.ray.ray;
    const t = (-2.3 - a.z) / d.z;
    const [px, py] = [a.x + d.x * t - this.twinX, a.y + d.y * t];
    if (d.z >= 0 || py < 0.95 || py > 2.45 || Math.abs(px) > 3.2) return null;
    return px < -1.06 ? 'seat' : px > 1.06 ? 'two' : 'four';
  }

  scene(): 'valley' | 'berth' | 'pass' | 'sea' {
    const u = this.u;
    if (this.door < 0.5) return 'valley';
    if (u < 2.5 || (u < 3.5 && !this.pass)) return 'berth';
    if (u < 3.5) return 'pass';
    return u < SEA ? 'berth' : 'sea';
  }

  skipIntro(): void {
    if (this.introT < 1) this.hurry = true;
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
    const able = this.there(this.target);
    if (able && !this.able) this.arrive(this.target);
    this.able = able;
    // nobody sees this frame, and what is being built needs the time
    if (!able && this.introT >= 1 && !this.curtain.out) return;
    if (still) this.u = Math.round(this.target);
    else {
      this.veil(dt);
      this.last = this.target;
      const goal = this.curtain.closing ? this.u : this.settle(dt);
      this.u += (goal - this.u) * (1 - Math.exp(-dt / 0.16));
      if (Math.abs(goal - this.u) < 0.0004) this.u = goal;
    }
    const u = this.u;
    const f = u - Math.floor(u);
    const where = this.scene();
    const p = this.post.u;
    p.uTime.value = still ? 0 : this.time;
    p.uCover.value = 0;
    p.uDayP.value = 0;
    this.lampNow += ((this.lamp ? 1 : 0) - this.lampNow) * (1 - Math.exp(-dt / 0.09));
    // Between the valley and the compartment a train goes by. The scroll only calls it: it crosses on its
    // own clock, so it can never be left standing there. Ahead of the download the valley simply stays.
    if (!this.inside) this.held = u > 0.2;
    else if (still || this.lonely) this.door = this.lonely || u >= 0.5 ? 1 : 0;
    else {
      const was = this.door;
      this.door = clamp(was + (u > (was > 0.5 ? 0.38 : 0.42) ? dt : -dt) / PASSING);
      if (was !== this.door && was % 1 === 0) this.o.onPassing?.();
    }
    p.uCover.value = this.door;
    p.uRun.value = (p.uRun.value + dt * 9) % 1000;
    if (where === 'valley') {
      // the word is on the pane before anybody comes in
      if (this.inside) this.fog.say(this.word);
      if (this.introT < 1 && this.moving) {
        // an impatient hand gets the finished picture in a fifth of a second, without a cut
        this.introT = this.hurry
          ? this.introT + (1.001 - this.introT) * (1 - Math.exp(-dt / 0.05))
          : this.introT + dt / 2.4;
        if (this.introT > 0.9995) {
          this.introT = 1;
          this.go();
        }
      }
      const wait = this.introT < 1 && !this.moving;
      const dive = Math.min(step3(tall ? 0.14 : 0, 0.52, u), this.inside ? 1 : 0.22);
      this.dive = this.held ? lerp(this.dive, dive, 1 - Math.exp(-dt / 0.3)) : dive;
      if (this.inside && Math.abs(this.dive - dive) < 0.01) this.held = false;
      this.valley.update(wait ? 0 : dt, step3(0.1, 1, this.introT), this.dive, still || wait);
      p.uExp.value = 1.75;
      p.uBloom.value = 0.075;
      this.toMain(this.valley.scene, this.valley.camera);
    } else if (where === 'pass' && this.pass) {
      this.open = Math.min(1, this.open + dt / (u > 2.62 && u < 3.4 ? 1.1 : 0.01));
      if (!this.passSeen) this.pass.reset();
      this.passSeen = true;
      this.pass.update(dt, clamp((u - 2.5) / 0.9), u < 3 ? 0 : step3(0.02, 0.5, f), still, tall);
      this.travel(dt, CRUISE);
      p.uExp.value = 1.55;
      p.uBloom.value = 0.07;
      this.beyond(this.pass, u);
    } else if (where === 'sea') this.sea(dt);
    else this.berth(dt, u);
    if (where !== 'valley' && this.introT < 1) {
      this.introT = 1;
      this.go();
    }
    if (where !== 'pass') this.passSeen = false;
    this.post.u.uTex.value = this.main.texture;
    this.post.render(this.r);
    // drawn once while nobody waits for it, so that its first pull does not build a pipeline
    if (this.curtain.out || (this.cold && this.inside && this.introT >= 1)) {
      this.curtain.draw(this.r, this.time, p.uDayP.value, this.lampNow);
      this.cold = false;
    }
  }

  private toMain(scene: Scene, cam: PerspectiveCamera): void {
    // behind the passing train only the strip that can still be seen is drawn
    const cover = this.post.u.uCover.value;
    const x = lerp(2.72, -2.72, cover);
    const slit = this.curtain.out ? this.curtain.open : 1;
    const [l, r] = cover <= 0 || cover >= 1 ? [-1, 1] : x > 0 ? [-1, x - 0.98] : [x + 0.98, 1];
    const [a, b] = [Math.max(l, -slit), Math.min(r, slit)];
    if (b <= a) return;
    const { main } = this;
    main.scissorTest = b - a < 2;
    if (main.scissorTest)
      main.scissor.set(
        Math.max(0, Math.floor(((a + 1) / 2) * main.width)),
        0,
        Math.ceil(((Math.min(1, b) - a) / 2) * main.width),
        main.height,
      );
    this.r.setRenderTarget(main);
    this.r.render(scene, cam);
    main.scissorTest = false;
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

  private berth(dt: number, where: number): void {
    // the mountain is still being built: the pane stays closed until it is there
    const u = where > 2.44 && where < 3.5 ? 2.44 : where;
    this.open = 0;
    const { room, glass, twin, passing, land } = this;
    if (!room || !glass || !twin || !passing) return;
    const { still, tall } = this.o;
    const poses = tall ? TALL : WIDE;
    const halt = step3(1.18, 1.72, u) * (1 - step3(2.2, 2.42, u));
    const day = u >= 3.5 ? 1 : 0;
    // how close the eye is to the pane: at one it fills the screen and there is no room any more
    const close =
      u < 2.5 ? step3(2.14, 2.44, u) : u < 4 ? 1 - step3(3.58, 3.96, u) : step3(4.12, 4.6, u);
    const press = still ? 0 : close;
    this.travel(dt, day ? lerp(CRUISE, 17, press) : CRUISE * (1 - halt));
    const L = land.u;
    L.uDist.value = this.dist;
    L.uTime.value = still ? 3 : this.time;
    L.uBlur.value = Math.max(0.004, this.speed / 170);
    L.uDay.value = day ? lerp(0.42, 1, step3(3.6, 4.7, u)) : 0;
    this.rise(u);
    this.eve = L.uEve.value = 0;
    L.uCoast.value = day;
    L.uLake.value = day ? 0 : 1;
    L.uTown.value = this.lonely ? 0 : 1;
    L.uFull.value = day;
    L.uOwn.value = day ? 0.15 * (1 - press) : 1;
    L.uSnow.value = day ? 0 : 0.8;
    L.uWire.value = day ? 0 : 1 - step3(1.3, 1.6, u);
    // the mountain behind us
    const tun = day ? 1 - step3(3.58, 3.68, u) : 0;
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
    const breathe = still ? 0 : Math.sin(this.time * 1.35) * 0.0016;
    const cam = this.cam;
    cam.position.set(
      mix3(0, 'p') + this.head.x * 0.035 + q.side * 0.6 * calm,
      mix3(1, 'p') + this.head.y * 0.02 + breathe + q.heave + q.kick * 0.0016,
      mix3(2, 'p'),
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
    this.press(press);
    // the land does not sway, the carriage does: undo the body motion for the outside camera
    const oc = this.outCam;
    oc.copy(cam, false);
    oc.near = 0.05;
    oc.far = 2000;
    oc.rotation.z -= q.roll * calm;
    oc.position.x -= q.side;
    oc.position.y += q.heave * 2 + q.kick * 0.004;
    if (u > 4) this.shore(press);
    oc.updateProjectionMatrix();
    oc.updateMatrixWorld();

    // things that hang
    const pull = -q.roll * 9.8 * 0.5 - this.swing * 22 - this.swingV * 1.1 + q.kick * 0.02;
    this.swingV += pull * dt;
    this.swing += this.swingV * dt;
    room.u.uSwing.value = still ? 0 : clamp(this.swing * 0.5, -0.05, 0.05);

    // lamps beside the line
    const on = day || still ? (still && u < 1.5 ? 1 : 0) : 1;
    if (day) this.tunnel(tun);
    else {
      const base = Math.floor(this.dist / LAMP_GAP);
      for (let i = 0; i < 4; i++) {
        const n = base + i - 1;
        const x = n * LAMP_GAP - this.dist;
        const seen = still
          ? 1
          : this.lonely
            ? n % 6 === 0
              ? 1.4
              : 0
            : hash(Math.floor(n / 5) + 3) < 0.8
              ? 1
              : 0;
        const edge = 1 - step3(LAMP_GAP * 1.2, LAMP_GAP * 1.9, Math.abs(x));
        const C = L.uLampC.value[i];
        L.uLampP.value[i]?.set(still ? -1.5 : x, 3.35, -6.2 - hash(n) * 0.6, 0);
        if (hash(Math.floor(n / 5) + 11) < 0.7) C?.set(1, 0.62, 0.34);
        else C?.set(0.78, 0.96, 0.9);
        C?.multiplyScalar(2.1 * seen * on * edge * (1 - step3(1.45, 1.75, u)));
      }
    }

    // the twin from Trieste
    const near = u > 1.3 && u < 2.5;
    this.twinScene.visible = near;
    const ku = this.kind;
    const t = 1 - Math.exp(-dt / 0.12);
    this.lit.set(
      lerp(this.lit.x, ku === 'seat' ? 1.1 : 0.5, t),
      lerp(this.lit.y, ku === 'four' ? 1.1 : 0.5, t),
      lerp(this.lit.z, ku === 'two' ? 1.1 : 0.5, t),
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
      for (let i = 0; i < 3; i++) {
        const g = this.twins[i];
        if (g) g.position.x = c + (i === 1 ? w : i === 2 ? -w : 0);
      }
      twin.on.copy(this.lit);
      twin.eye.copy(oc.position);
      const lx = ku === 'seat' ? -2.12 : ku === 'two' ? 2.12 : 0;
      room.u.uTwinX.value = c + lx;
      const g = (1 - come) * (1 - go) * 0.34 + 0.06;
      room.u.uTwin.value.setRGB(1 * g, 0.62 * g, 0.4 * g);
    } else room.u.uTwin.value.setRGB(0, 0, 0);

    // light inside
    const dawn = L.uDay.value;
    const lamp = this.lampNow * (1 - press);
    const dark = 1 - tun;
    const s = lerp(0.075, 1.5, dawn) * dark;
    room.u.uSky.value.setRGB(
      lerp(0.55, 1.0, dawn) * s,
      lerp(0.95, 0.74, dawn) * s,
      lerp(1.0, 0.62, dawn) * s,
    );
    const moon = (day ? 0 : 1) * dark * (1 - step3(1.3, 1.7, u)) * 0.16;
    room.u.uMoon.value.setRGB(0.66 * moon, 0.98 * moon, moon);
    const milk = day ? 0 : (1 - step3(1.45, 1.7, u)) * dark * (1 + lamp * 1.6);
    room.u.uNight.value = day ? 0 : 0.05 * dark * (1 - lamp);
    room.u.uMilk.value.setRGB(0.075 * milk, 0.068 * milk, 0.052 * milk);
    room.u.uAmb.value = lerp(0.6, 1.4, dawn) * lerp(day ? 0.6 : 0.35, 1, dark);
    room.u.uLamp.value = lamp * lerp(3.6, 0.9, dawn);
    room.u.uEyeIn.value.copy(cam.position);

    // glass: steamed all night, torn open by the other train, dried by the sun
    const g = glass.u;
    g.uFog.value = this.lonely ? 0.6 : 1;
    g.uBlow.value = lerp(1.25, -0.3, step3(1.45, 1.6, u));
    g.uGust.value = day ? 0 : 1 - step3(2.14, 2.42, u);
    g.uDry.value = u > 4 ? step3(4.42, SEA, u) : 0;
    g.uRefl.value = 1 - 0.65 * day;
    this.sunSpot();
    if (!day && Math.abs(u - 2) < 0.25) this.fog.close();
    // on the way back the mist has closed, and somebody has written on it again
    else if (u < 1.35 && this.toward < 0) this.fog.say(this.word);
    // nobody has to wipe: a pane left alone gets one sweep of the sleeve, so that it explains itself
    const rest = Math.abs(u - Math.round(u)) < 0.12 && !halt;
    if (!rest && this.fog.alone > 1) this.fog.alone = 1;
    if (rest && this.fog.alone > (this.fog.touched ? 14 : 3.4)) this.fog.sleeve();
    this.fog.step(dt, Math.abs(q.kick));

    // 1. outside
    land.aim(oc, this.out.height);
    this.r.setRenderTarget(this.out);
    this.r.autoClear = false;
    this.r.clear();
    if (tun < 1) {
      this.r.render(land.back, oc);
      passing.density(day ? 0.4 : 0.62, day || this.lonely ? 0 : 0.5);
      this.r.render(passing.scene, oc);
    }
    if (near) this.r.render(this.twinScene, oc);
    this.r.render(land.front, oc);
    this.r.autoClear = true;
    // 2. the room in the glass, only when there is light in the room to reflect
    this.r.setRenderTarget(this.ref);
    this.r.setClearColor(0x000000, 1);
    // a dark room on a steamed pane has nothing to show
    if (this.lampNow > 0.01 || day || near) this.r.render(this.mirror, cam);
    else this.r.clear();
    // 3. the room
    this.pane();
    this.toMain(this.inner, cam);

    const p = this.post.u;
    p.uExp.value = lerp(lerp(2.3, 0.38, lamp), 1.0, dawn);
    p.uBloom.value = 0.075;
    p.uDayP.value = dawn;
  }

  /** Brings the eye to the middle of the pane until nothing else is in the picture. */
  private press(k: number): void {
    const { cam, win } = this;
    const aspect = this.size.w / this.size.h;
    const e = cam.rotation;
    const m = 1 - k;
    cam.position.set(
      cam.position.x * m,
      lerp(cam.position.y, (win.y + win.z) / 2, k),
      lerp(cam.position.z, CLOSE, k),
    );
    e.set(e.x * m, e.y * m, e.z * m, 'YXZ');
    const half = Math.min(((win.z - win.y) / 2) * 0.96, (win.x * 0.96) / aspect);
    cam.fov = lerp(cam.fov, (2 * Math.atan(half / (CLOSE + 0.004)) * 180) / Math.PI, k);
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    if (this.room) this.room.group.visible = k < 0.999;
  }

  /** The outside camera goes over into the one that looks at the open sea. */
  private shore(k: number): void {
    const oc = this.outCam;
    const aspect = this.size.w / this.size.h;
    const [x, y] = [this.head.x, this.head.y];
    const r = oc.rotation;
    oc.position.set(
      lerp(oc.position.x, x * 0.05, k),
      lerp(oc.position.y, 1.9, k),
      lerp(oc.position.z, 0.1, k),
    );
    r.set(
      lerp(r.x, (aspect < 1 ? -0.02 : -0.012) - y * 0.01, k),
      lerp(r.y, x * 0.02 - (aspect < 1 ? 0.17 : 0), k),
      lerp(r.z, 0, k),
      'YXZ',
    );
    const wide = clamp((2 * Math.atan(Math.tan(0.72) / aspect) * 180) / Math.PI, 30, 60);
    oc.fov = lerp(oc.fov, aspect < 1 ? 62 : wide, k);
    oc.aspect = aspect;
  }

  /** Where on the pane the sun stands: that is where it dries first. */
  /** The morning is a morning: under the horizon at five, on the water at ten to six, high at the sea. */
  private rise(u: number, way = 0): void {
    const y =
      lerp(-0.02, 0.085, clamp((u - 3.6) / 1.4)) + 1.25 * Math.sin(Math.PI * way) - 0.16 * way ** 4;
    this.land.u.uSunD.value.set(lerp(0.34, -0.8, way), y, -1).normalize();
  }

  private sunSpot(): void {
    if (!this.glass) return;
    const at = this.spot
      .copy(this.land.u.uSunD.value)
      .multiplyScalar(500)
      .add(this.outCam.position)
      .project(this.outCam);
    const c = this.cam;
    const h = Math.tan((c.fov * Math.PI) / 360) * CLOSE;
    this.glass.u.uSun.value.set(
      0.5 + (at.x * h * c.aspect) / (2 * this.win.x),
      0.5 + (at.y * h) / (this.win.z - this.win.y),
    );
  }
  private readonly spot = new Vector3();

  /**
   * The mountain is seen through the same pane. The mist that closed in the compartment opens on the
   * viaduct, and closes again in the mouth of the tunnel.
   */
  private beyond(pass: Pass, u: number): void {
    const { glass, room } = this;
    const { still } = this.o;
    const shut = Math.max(
      u < 3 ? 1 - step3(2.5, 2.72, u) : step3(3.33, 3.46, u),
      1 - step3(0, 1, this.open),
    );
    if (!glass || !room || still || shut <= 0) return this.toMain(pass.scene, pass.camera);
    this.r.setRenderTarget(this.out);
    this.r.render(pass.scene, pass.camera);
    this.press(1);
    const g = glass.u;
    g.uFog.value = u < 3 ? 1 : shut;
    g.uGust.value = 0;
    g.uDry.value = u < 3 ? 1 - shut : (1 - shut) * 0.4;
    g.uRefl.value = 0;
    g.uSun.value.set(0.42, 0.62);
    // the lamps of the tunnel are already on the glass when we go in
    this.tunnel(u < 3 ? 0 : shut);
    const k = u < 3 ? 0.075 : 0;
    const p = this.post.u;
    p.uExp.value = lerp(p.uExp.value, u < 3 ? 2.3 : 1.85, shut);
    room.u.uSky.value.setRGB(0.55 * k, 0.95 * k, k);
    room.u.uTwin.value.setRGB(0, 0, 0);
    room.u.uLamp.value = 0;
    this.pane();
    this.toMain(this.inner, this.cam);
  }

  private pane(): void {
    if (!this.glass) return;
    const g = this.glass.u;
    g.uOut.value = this.out.texture;
    g.uRef.value = this.ref.texture;
    g.uRes.value.set(this.main.width, this.main.height);
    g.uLod.value = Math.log2(this.main.width / 1100);
  }

  /** Lamps on the wall of a tunnel, close enough to light the wet glass as they go by. */
  private tunnel(k: number): void {
    const gap = 12;
    const { uLampP, uLampC } = this.land.u;
    const base = Math.floor(this.dist / gap);
    for (let i = 0; i < 4; i++) {
      const x = (base + i - 1) * gap - this.dist;
      uLampP.value[i]?.set(x, 2.5, -1.7, 0);
      const edge = 1 - step3(gap * 1.2, gap * 1.9, Math.abs(x));
      uLampC.value[i]?.set(0.95, 0.78, 0.58).multiplyScalar(0.9 * edge * k);
    }
  }

  private asked = 0;
  private rests = 0;
  private toward = 1;
  /** Nobody is left standing in the dark of a cut: a scroll that stops there is carried to its nearer end. */
  private settle(dt: number): number {
    const d = this.target - this.asked;
    this.asked = this.target;
    this.rests = Math.abs(d) > 1e-4 ? 0 : this.rests + dt;
    if (d) this.toward = Math.sign(d);
    if (this.rests < 0.14) return this.target;
    for (const [a, b] of CUTS)
      if (this.target > a && this.target < b) return this.toward > 0 ? b : a;
    return this.target;
  }

  private twinX = 0;

  private sea(dt: number): void {
    const { land, passing } = this;
    const { still } = this.o;
    this.travel(dt, 17);
    const L = land.u;
    L.uDist.value = this.dist;
    L.uTime.value = still ? 3 : this.time;
    L.uBlur.value = Math.max(0.004, this.speed / 170);
    this.eve = still ? this.later : this.eve + (this.later - this.eve) * (1 - Math.exp(-dt / 0.28));
    // the sun goes over to the other side, sets there, and the lights of the coast come on
    const dusk = step3(0.6, 0.98, this.eve);
    L.uDay.value = lerp(1, 0.022, dusk);
    L.uEve.value = dusk;
    this.rise(5, clamp(this.eve / 0.78));
    L.uCoast.value = 1;
    L.uLake.value = 0;
    L.uFull.value = 1;
    L.uOwn.value = L.uSnow.value = L.uWire.value = L.uTun.value = 0;
    for (const c of L.uLampC.value) c.set(0, 0, 0);
    this.head.lerp(this.headTo, 1 - Math.exp(-dt / 0.5));
    const oc = this.outCam;
    this.shore(1);
    // the last page covers the water from below: the eye goes down until the horizon stands clear of it
    const tilt = Math.tan((oc.fov * Math.PI) / 360) * 2;
    const high = Math.min(0.5 + Math.tan(oc.rotation.x) / tilt, (1 - this.floor) * 0.74);
    oc.rotation.x = lerp(oc.rotation.x, -Math.atan((0.5 - high) * tilt), step3(0, 0.3, this.eve));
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
    p.uExp.value = lerp(1, 2.3, dusk);
    p.uBloom.value = lerp(0.07, 0.1, dusk);
    p.uDayP.value = L.uDay.value;
  }

  /**
   * Resolution follows the price of a frame, in small steps and never twice within a second. The
   * measure is the screen itself: the best average it has shown is its beat, and falling behind that
   * beat is what the eye notices, at sixty frames a second as well as at a hundred and twenty.
   * It climbs back when there is room, but not above a size that has already proved too heavy.
   */
  private adapt(dt: number): void {
    this.cost += (dt * 1000 - this.cost) * 0.04;
    this.since += dt;
    this.late += ((dt * 1000 > this.beat * 1.5 ? 1 : 0) - this.late) * 0.02;
    if (this.since < 1.2 || this.introT < 1) return;
    this.beat = Math.min(this.beat, Math.max(6.5, this.cost));
    let q = this.quality;
    const low = this.o.few ? 0.6 : 0.7;
    if (this.cost > this.beat * 1.2 + 0.4) {
      this.roof = Math.max(low, q * 0.96);
      q = Math.max(low, q * 0.92);
    } else if (this.late > 0.025 && q > 0.8) {
      // the average still looks well while every thirtieth frame is dropped, and the eye sees those
      this.roof = q * 0.96;
      q *= 0.94;
    } else if (this.cost < this.beat * 1.05 + 0.2 && this.late < 0.01 && this.since > 6)
      q = Math.min(this.roof, q * 1.06);
    if (Math.abs(q - this.quality) < 0.004) return;
    this.quality = q;
    this.since = 0;
    this.buffers();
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
      this.curtain,
      this.out,
      this.ref,
      this.main,
    ])
      d?.dispose();
    this.r.dispose();
  }
}
