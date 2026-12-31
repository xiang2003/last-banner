import * as THREE from "three";
import { BALL, ECLIPSE, GHOSTS, GOLD, MOUNTAIN, SILENCE, TWINS, type OmenId } from "../content/omens";
import { BALANCE } from "../content/balance";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Omens } from "../game/omens/Omens";
import type { UnitSource } from "../assets/unitLoader";
import { uploadUsed } from "../util/upload";
import { Ball } from "../game/omens/ball";
import { Echo } from "../game/omens/echo";
import { Eclipse } from "../game/omens/eclipse";
import { Ghosts } from "../game/omens/ghosts";
import { Gold } from "../game/omens/gold";
import { Mirror } from "../game/omens/mirror";
import { Mountain } from "../game/omens/mountain";
import { Silence } from "../game/omens/silence";
import { Twins } from "../game/omens/twins";
import { EchoView } from "./EchoView";
import { GamesView } from "./GamesView";
import { GhostCrowd } from "./GhostCrowd";
import { MirrorView } from "./MirrorView";
import { ShapesView } from "./ShapesView";
import { MoteCloud, onScreen, overlay, type Motes } from "./motes";
import { HOSTILE_FX } from "./teamColor";
import { COMMON } from "./vfx/shaders";

/** The world's light, for the view to change and put back. */
export interface WorldLight {
  sky: THREE.Color;
  ambient: THREE.HemisphereLight;
  sun: THREE.DirectionalLight;
}

/** What `WorldLight` is on the battlefield being played, without an omen. */
export interface StageLight {
  sky: number;
  ambient: readonly [number, number];
  sun: number;
  /** How strong it all is (by default 1). */
  bright?: number;
}

/** How the world looks while an omen rules. */
interface Look {
  sky: number;
  /** Light from above, thrown back by the ground, and the sun's; and how strong it all is. */
  above: number;
  below: number;
  sun: number;
  bright: number;
  /** A film over the ground and all who stand on it: how much near the hero, how much far off. */
  film: number;
  near: number;
  far: number;
  motes?: Motes;
}

const LOOKS: Readonly<Record<OmenId, Look>> = {
  mountain: {
    sky: 0x3c3a34,
    above: 0xf2e4c8,
    below: 0x5e564a,
    sun: 0xffe6c0,
    bright: 0.96,
    film: 0x7c6e56,
    near: 0.08,
    far: 0.4,
    motes: { color: 0xf0e2c0, size: 2, share: 0.7, rise: 0.15, drift: 1.6 },
  },
  gravity: {
    sky: 0x2c2460,
    above: 0xc9b8ff,
    below: 0x5a4aa0,
    sun: 0xd8c8ff,
    bright: 1,
    film: 0x5a3ae0,
    near: 0.06,
    far: 0.3,
    motes: { color: 0xc8b0ff, size: 2, share: 1, rise: 2.6, drift: 0, streak: 4 },
  },
  ghosts: {
    sky: 0x0c2a3a,
    above: 0xa8e8ff,
    below: 0x2c5a70,
    sun: 0xb8f0ff,
    bright: 0.9,
    film: 0x083450,
    near: 0.14,
    far: 0.5,
    motes: { color: 0x9affe8, size: 2, share: 0.5, rise: 0.8, drift: 0.2 },
  },
  eclipse: {
    sky: 0x07060e,
    above: 0xd8ccff,
    below: 0x3a2c50,
    sun: 0xffd08a,
    bright: 0.9,
    film: 0x05030c,
    near: 0,
    far: 0.74,
  },
  gold: {
    sky: 0x5a4018,
    above: 0xfff0c8,
    below: 0x80643a,
    sun: 0xffdc80,
    bright: 1,
    film: 0xe89a00,
    near: 0.04,
    far: 0.2,
    motes: { color: 0xffe680, size: 2, share: 0.6, rise: -4, drift: 0, streak: 5 },
  },
  giants: {
    sky: 0x5a2c4c,
    above: 0xffd0e8,
    below: 0x8a4a78,
    sun: 0xffc8d8,
    bright: 1,
    film: 0xb03a86,
    near: 0.05,
    far: 0.28,
    motes: { color: 0xffc8f0, size: 3, share: 0.4, rise: 0.5, drift: 0.3 },
  },
  twins: {
    sky: 0x241a48,
    above: 0xe8c8ff,
    below: 0x4a3a80,
    sun: 0xffd0f0,
    bright: 0.94,
    film: 0x341a70,
    near: 0.1,
    far: 0.4,
  },
  silence: {
    sky: 0x5a6470,
    above: 0xdce6f0,
    below: 0x7a848e,
    sun: 0xe6eef6,
    bright: 0.92,
    film: 0x8c9cac,
    near: 0.12,
    far: 0.4,
    motes: { color: 0xffffff, size: 2, share: 0.5, rise: -0.5, drift: 0.25 },
  },
  meteors: {
    sky: 0x140e2c,
    above: 0xc8c0ff,
    below: 0x3a3058,
    sun: 0xffb070,
    bright: 0.92,
    film: 0x120a34,
    near: 0.1,
    far: 0.44,
    motes: { color: 0xffc890, size: 2, share: 0.25, rise: -11, drift: -8, streak: 11 },
  },
  mirror: {
    sky: 0x33415a,
    above: 0xdfe9ff,
    below: 0x4c5d7e,
    sun: 0xf0f6ff,
    bright: 1.02,
    film: 0x8fa8d0,
    near: 0.03,
    far: 0.26,
    motes: { color: 0xeaf4ff, size: 2, share: 0.45, rise: 0.3, drift: 0.2 },
  },
  echo: {
    sky: 0x1d3f3a,
    above: 0xc6f4e4,
    below: 0x35695e,
    sun: 0xe2fff4,
    bright: 0.98,
    film: 0x3c9484,
    near: 0.05,
    far: 0.34,
    motes: { color: 0x9ff0d8, size: 2, share: 0.8, rise: -0.8, drift: 0.05 },
  },
  statues: {
    sky: 0x2a2346,
    above: 0xffeccc,
    below: 0x5a4c6a,
    sun: 0xffe0a0,
    bright: 0.98,
    film: 0x1a1234,
    near: 0.03,
    far: 0.34,
    motes: { color: 0xffe9a8, size: 2, share: 0.35, rise: 0.25, drift: 0.1 },
  },
  lava: {
    sky: 0x3a120c,
    above: 0xffd8bc,
    below: 0x8a3c20,
    sun: 0xffbc8c,
    bright: 0.98,
    film: 0x5a1008,
    near: 0,
    far: 0.24,
    motes: { color: 0xffa850, size: 2, share: 0.9, rise: 1.9, drift: 0.3 },
  },
  ball: {
    sky: 0x4a6a58,
    above: 0xfff2d4,
    below: 0x6a7a54,
    sun: 0xfff0c0,
    bright: 1.04,
    film: 0xe8c878,
    near: 0.02,
    far: 0.14,
    motes: { color: 0xfff0b0, size: 2, share: 0.3, rise: -0.5, drift: 0.8 },
  },
  dominoes: {
    sky: 0x3a3830,
    above: 0xf4ecda,
    below: 0x625a4a,
    sun: 0xffeccc,
    bright: 1,
    film: 0x6e6450,
    near: 0.05,
    far: 0.3,
    motes: { color: 0xf0e6cc, size: 2, share: 0.35, rise: -0.3, drift: 0.5 },
  },
  yinyang: {
    sky: 0x1c2230,
    above: 0xe4ebf6,
    below: 0x48506a,
    sun: 0xf4f0e2,
    bright: 0.98,
    film: 0x141a2c,
    near: 0,
    far: 0.36,
    motes: { color: 0xe2ecff, size: 2, share: 0.5, rise: 0.5, drift: 0.2 },
  },
  bubbles: {
    sky: 0x2e5270,
    above: 0xe4f6ff,
    below: 0x5c809a,
    sun: 0xffeaf6,
    bright: 1.04,
    film: 0x8cc8e8,
    near: 0.02,
    far: 0.16,
    motes: { color: 0xd0f6ff, size: 3, share: 0.7, rise: 0.9, drift: 0.5 },
  },
};

/** Seconds the world takes to change, and to change back; and how far it goes while one is announced. */
const COME = 1.4;
const GO = 0.8;
const FORETASTE = 0.35;

const MOTES = 150;
/** How wide the film is (m): past every screen's edge. */
const FILM = 90;
/** Above the film (−1), so that light stands out of the dark. */
const ON_TOP = 5;

const OURS = new THREE.Color(0x7dffe0);
const THEIRS = new THREE.Color(HOSTILE_FX);
const PINK = new THREE.Color(0xff7ac0);
const BLUE = new THREE.Color(0x6cb8ff);
const WHITE = new THREE.Color(0xffffff);

/**
 * 天降異象's looks: the light turns, a film of colour lies over the ground, motes hang in the air, and
 * each omen adds what its rules need to be seen (ghosts, threads, gold, the circle of light). It comes
 * and goes softly, and the light is the battlefield's own again afterwards. Reads `Omens` only.
 */
export class OmenView {
  readonly group = new THREE.Group();
  /** How far the world has changed, 0–1, and to which look. */
  private k = 0;
  private id: OmenId = "mountain";
  private readonly ambientPower: number;
  private readonly sunPower: number;

  private readonly film = overlay({
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Vector3() },
      uNear: { value: 0 },
      uFar: { value: 0 },
      uHole: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vP = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform vec3 uColor;
      uniform float uNear, uFar, uHole;
      varying vec2 vP;
      void main() {
        float d = length(vP);
        float a = uHole > 0.0
          ? uFar * dithered(smoothstep(uHole - 0.2, uHole + 0.9, d), 4.0)
          : mix(uNear, uFar, dithered(smoothstep(2.5, 11.0, d), 10.0));
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  private readonly motes = new MoteCloud(MOTES, ON_TOP + 3);

  /** A thin ring round the hero with a gauge inside it: 山勢, the light's edge, the charge. */
  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly eyes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly eyeAt: THREE.BufferAttribute;
  private readonly threads: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly threadAt: THREE.BufferAttribute;
  private readonly threadColor: THREE.BufferAttribute;
  private readonly nuggets: THREE.InstancedMesh;
  private readonly beams: THREE.InstancedMesh;
  private readonly ghosts: GhostCrowd;
  private readonly mirror: MirrorView;
  private readonly echo = new EchoView();
  private readonly games = new GamesView();
  private readonly shapes: ShapesView;
  /** The kind the ghosts of fallen soldiers are drawn as. */
  private foeKind = -1;

  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();

  constructor(
    private readonly omens: Omens,
    private readonly swarm: EnemySwarm,
    private readonly world: WorldLight,
    /** The light of the battlefield being played. */
    private readonly stageLight: () => StageLight,
    /** Most enemies there can be. */
    capacity: number,
  ) {
    this.ambientPower = world.ambient.intensity;
    this.sunPower = world.sun.intensity;
    this.group.visible = false;

    const film = new THREE.Mesh(new THREE.PlaneGeometry(FILM, FILM).rotateX(-Math.PI / 2), this.film);
    film.frustumCulled = false;
    film.renderOrder = -1;
    this.group.add(film);

    this.group.add(this.motes.points);

    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2), ringMaterial());
    this.ring.renderOrder = 0.5;
    this.group.add(this.ring);

    this.eyeAt = new THREE.BufferAttribute(new Float32Array(capacity * 6), 3);
    this.eyeAt.setUsage(THREE.DynamicDrawUsage);
    this.eyes = new THREE.Points(new THREE.BufferGeometry(), eyeMaterial());
    this.eyes.geometry.setAttribute("position", this.eyeAt);
    this.eyes.frustumCulled = false;
    this.eyes.renderOrder = ON_TOP;
    this.group.add(this.eyes);

    this.threadAt = new THREE.BufferAttribute(new Float32Array(TWINS.most * 6), 3);
    this.threadColor = new THREE.BufferAttribute(new Float32Array(TWINS.most * 6), 3);
    this.threadAt.setUsage(THREE.DynamicDrawUsage);
    this.threadColor.setUsage(THREE.DynamicDrawUsage);
    this.threads = new THREE.LineSegments(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        depthTest: false,
      }),
    );
    this.threads.geometry.setAttribute("position", this.threadAt);
    this.threads.geometry.setAttribute("color", this.threadColor);
    this.threads.frustumCulled = false;
    this.threads.renderOrder = ON_TOP;
    this.group.add(this.threads);
    // Lines are one pixel thin: the same again a pixel higher.
    const twice = new THREE.LineSegments(this.threads.geometry, this.threads.material);
    twice.position.y = 0.075;
    twice.frustumCulled = false;
    twice.renderOrder = ON_TOP;
    this.threads.add(twice);

    this.nuggets = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.24, 0),
      new THREE.MeshLambertMaterial({ color: 0xffc22e, emissive: 0x8a5200, flatShading: true }),
      GOLD.most,
    );
    this.beams = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.07, 1).translate(0, 0.5, 0),
      new THREE.MeshBasicMaterial({
        color: 0xffd860,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      GOLD.most,
    );
    this.beams.renderOrder = ON_TOP;
    for (const mesh of [this.nuggets, this.beams]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }

    this.ghosts = new GhostCrowd(swarm, GHOSTS.most + 16);
    this.mirror = new MirrorView(swarm);
    this.shapes = new ShapesView(swarm);
    this.group.add(
      this.ghosts.group,
      this.mirror.group,
      this.echo.group,
      this.games.group,
      this.shapes.group,
    );
  }

  /** Whose reflection and echo there would be: the hero's model. */
  wear(source: UnitSource): void {
    this.mirror.wear(source);
    this.echo.wear(source);
  }

  /** The battlefield as it is, at once: a new run, or into 通天塔. */
  reset(): void {
    this.k = 0;
    this.group.visible = false;
    this.lit();
  }

  /** `dt`: seconds since the last frame; `now`: the shared clock. */
  update(dt: number, now: number, hx: number, hz: number): void {
    const { omens } = this;
    if (omens.away) {
      if (this.k > 0) this.reset();
      return;
    }
    const { id, phase } = omens;
    if (id && id !== this.id) {
      this.id = id;
      this.foeKind = -1;
    }
    const want = phase === "ruling" ? 1 : phase === "coming" ? FORETASTE : 0;
    if (want === 0 && this.k === 0) return;
    this.k = want > this.k ? Math.min(want, this.k + dt / COME) : Math.max(want, this.k - dt / GO);
    this.lit();
    this.group.visible = this.k > 0;
    if (!this.group.visible) return;
    this.group.position.set(0, 0, 0);
    this.drawAir(dt, hx, hz);
    this.drawRing(now, hx, hz);
    this.drawEyes(now);
    this.drawThreads();
    this.drawGold(now);
    this.drawGhosts(now);
    const { rule } = omens;
    this.mirror.update(rule instanceof Mirror ? rule : null, now, hx, hz);
    this.echo.update(rule instanceof Echo ? rule : null, now, hx, hz);
    this.games.update(rule, this.k, dt, now, hx, hz);
    this.shapes.update(rule, this.k, omens.ruled, now, hx, hz);
  }

  /** Turn the light `k` of the way from the battlefield's own to the omen's. */
  private lit(): void {
    const { world, c } = this;
    const own = this.stageLight();
    const look = LOOKS[this.id];
    // Eased, so that it neither starts nor stops with a jerk.
    const k = this.k * this.k * (3 - 2 * this.k);
    world.sky.setHex(own.sky).lerp(c.setHex(look.sky), k);
    world.ambient.color.setHex(own.ambient[0]).lerp(c.setHex(look.above), k);
    world.ambient.groundColor.setHex(own.ambient[1]).lerp(c.setHex(look.below), k);
    world.sun.color.setHex(own.sun).lerp(c.setHex(look.sun), k);
    const bright = THREE.MathUtils.lerp(own.bright ?? 1, look.bright, k);
    world.ambient.intensity = this.ambientPower * bright;
    world.sun.intensity = this.sunPower * bright;
    const u = this.film.uniforms;
    onScreen(look.film, u.uColor.value as THREE.Vector3);
    u.uNear.value = look.near * k;
    // 木頭人: under the open eye all but the hero's surroundings goes dark.
    u.uFar.value = look.far * k + 0.3 * this.games.stare;
    u.uHole.value = this.id === "eclipse" ? ECLIPSE.light : 0;
  }

  /** The film over the ground, and what hangs in the air. */
  private drawAir(dt: number, hx: number, hz: number): void {
    this.group.children[0].position.set(hx, 0, hz);
    // They keep the time the enemies walk in (不動如山 holds them where they are).
    this.motes.draw(LOOKS[this.id].motes, this.k, dt * this.omens.pace, hx, hz);
  }

  private drawRing(now: number, hx: number, hz: number): void {
    const { rule } = this.omens;
    const { ring } = this;
    const u = ring.material.uniforms;
    ring.visible = true;
    ring.position.set(hx, 0.02, hz);
    u.uTime.value = now;
    if (rule instanceof Mountain) {
      // As wide as the quake would reach now.
      const { might } = rule;
      ring.visible = might > 0.02;
      ring.scale.setScalar(MOUNTAIN.radius * (0.4 + 0.6 * might));
      u.uGauge.value = might;
      u.uAlpha.value = might < MOUNTAIN.least ? 0.45 : might < 1 ? 0.8 : 1;
      onScreen(might < 1 ? 0xffd890 : 0xfff2b0, u.uColor.value as THREE.Vector3);
    } else if (rule instanceof Eclipse) {
      ring.scale.setScalar(ECLIPSE.light);
      u.uGauge.value = -1;
      u.uAlpha.value = 0.4 * this.k;
      onScreen(0xffd08a, u.uColor.value as THREE.Vector3);
    } else if (rule instanceof Silence) {
      ring.scale.setScalar(BALANCE.hero.radius + SILENCE.reach + 0.35);
      u.uGauge.value = -1;
      u.uAlpha.value = 0.8 * this.k;
      onScreen(0xe8f4ff, u.uColor.value as THREE.Vector3);
    } else if (rule instanceof Ball) {
      // The edge of the pitch.
      ring.scale.setScalar(BALL.pitch + BALL.radius);
      u.uGauge.value = -1;
      u.uAlpha.value = 0.55 * this.k;
      onScreen(0xffe8a8, u.uColor.value as THREE.Vector3);
    } else ring.visible = false;
  }

  /** 日蝕: two eyes for everyone out in the dark. */
  private drawEyes(now: number): void {
    const { swarm, eyes, eyeAt } = this;
    eyes.visible = this.omens.rule instanceof Eclipse;
    if (!eyes.visible) return;
    const at = eyeAt.array as Float32Array;
    let n = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isBlind(i) || !swarm.isAlive(i)) continue;
      // Now and then they blink.
      if ((now * 0.31 + swarm.uid[i] * 0.377) % 1 < 0.04) continue;
      const y = 1.35 * swarm.scale[i];
      const apart = 0.12 * swarm.scale[i];
      const turn = swarm.yaw[i];
      const ox = Math.cos(turn) * apart;
      const oz = -Math.sin(turn) * apart;
      for (const side of SIDES) {
        at[n++] = swarm.x[i] + ox * side;
        at[n++] = y;
        at[n++] = swarm.z[i] + oz * side;
      }
    }
    eyes.geometry.setDrawRange(0, n / 3);
    eyes.material.uniforms.uAlpha.value = this.k;
    uploadUsed(eyeAt, n);
  }

  /** 雙生命運: from chest to chest, brighter just after a blow has run down it. */
  private drawThreads(): void {
    const { threads, threadAt, threadColor, c } = this;
    const { rule } = this.omens;
    threads.visible = rule instanceof Twins && rule.count > 0;
    if (!(rule instanceof Twins) || rule.count === 0) return;
    const at = threadAt.array as Float32Array;
    const color = threadColor.array as Float32Array;
    for (let k = 0; k < rule.count; k++) {
      const lit = Math.max(0, 1 - rule.plucked[k] / 0.3);
      for (const end of ENDS) {
        const o = (k * 2 + end) * 3;
        at[o] = rule.ends[k * 4 + end * 2];
        at[o + 1] = 0.8;
        at[o + 2] = rule.ends[k * 4 + end * 2 + 1];
        c.copy(end ? BLUE : PINK).lerp(WHITE, lit);
        color[o] = c.r;
        color[o + 1] = c.g;
        color[o + 2] = c.b;
      }
    }
    threads.geometry.setDrawRange(0, rule.count * 2);
    threads.material.opacity = 0.8 * this.k;
    uploadUsed(threadAt, rule.count * 6);
    uploadUsed(threadColor, rule.count * 6);
  }

  /** 黃金雨: each falls out of the sky, then lies there turning under a thread of light. */
  private drawGold(now: number): void {
    const { rule } = this.omens;
    const { nuggets, beams, m, q, e, p, s } = this;
    const n = rule instanceof Gold ? rule.count : 0;
    nuggets.count = beams.count = n;
    nuggets.visible = beams.visible = n > 0;
    if (!(rule instanceof Gold) || n === 0) return;
    const t = this.omens.ruled;
    for (let k = 0; k < n; k++) {
      const left = Math.max(0, rule.at[k] - t);
      const high = (left / GOLD.fall) * 9;
      const seed = rule.x[k] * 1.7 + rule.z[k];
      q.setFromEuler(e.set(left * 6, now * 1.6 + seed, 0.3));
      const y = 0.26 + high + (left > 0 ? 0 : Math.sin(now * 3 + seed) * 0.05);
      nuggets.setMatrixAt(k, m.compose(p.set(rule.x[k], y, rule.z[k]), q, s.setScalar(1)));
      q.identity();
      beams.setMatrixAt(k, m.compose(p, q, s.set(1, left > 0 ? 2.2 : 1.1, 1)));
    }
    nuggets.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = true;
  }

  /** 亡者倒戈: the fallen, in the light of the side they fight for now. */
  private drawGhosts(now: number): void {
    const { ghosts, swarm } = this;
    const { rule, ruled } = this.omens;
    ghosts.group.visible = this.id === "ghosts";
    if (this.id !== "ghosts") return;
    if (this.foeKind < 0)
      for (let i = 0; i < swarm.count && this.foeKind < 0; i++)
        // While it is announced: the shapes it will need, so that the first ghost does not stall a frame.
        if (swarm.common(i) && ghosts.prepare(swarm.kind[i])) this.foeKind = swarm.kind[i];
    ghosts.begin();
    if (rule instanceof Ghosts) {
      const { pack } = rule;
      for (let k = 0; k < pack.count; k++) {
        const left = pack.until[k] - ruled;
        const risen = Math.min(1, (GHOSTS.seconds - left) * 3);
        const seed = pack.until[k] * 7.3;
        ghosts.add(
          pack.kind[k],
          pack.x[k],
          0.12 + Math.sin(now * 5 + seed) * 0.06 - (1 - risen) * 0.6,
          pack.z[k],
          pack.yaw[k],
          pack.scale[k] * 1.05,
          OURS,
          0.74 * Math.min(1, left * 1.5) * risen,
          seed,
        );
      }
      if (this.foeKind >= 0)
        for (const f of rule.foes)
          ghosts.add(
            this.foeKind,
            f.x,
            0.15 + Math.sin(now * 5 + f.soldier.uid) * 0.08,
            f.z,
            f.yaw,
            swarm.kinds[this.foeKind].scale * 1.25,
            THEIRS,
            0.8,
            f.soldier.uid * 0.37,
          );
    }
    ghosts.commit();
  }
}

const SIDES = [-1, 1] as const;
const ENDS = [0, 1] as const;

function ringMaterial(): THREE.ShaderMaterial {
  return overlay({
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uColor: { value: new THREE.Vector3() },
      uAlpha: { value: 1 },
      /** How full the gauge is (0–1); below 0 there is none. */
      uGauge: { value: -1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      varying float vSize;
      void main() {
        vP = position.xz;
        vSize = length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform vec3 uColor;
      uniform float uAlpha, uGauge;
      varying vec2 vP;
      varying float vSize;
      void main() {
        float d = length(vP);
        float a = line((d - 1.0) * vSize, 0.045);
        if (uGauge >= 0.0) {
          // The gauge fills round the hero, clockwise from the top.
          float turn = fract(atan(vP.x, -vP.y) / TAU + 1.0);
          float full = step(turn, uGauge);
          a = max(a * 0.6, line((d - 1.0) * vSize + 0.28, 0.11) * mix(0.18, 1.0, full));
        } else {
          // Dashes, slowly turning.
          float turn = fract(atan(vP.x, vP.y) / TAU * 18.0 + uTime * 0.4);
          a *= step(turn, 0.6);
        }
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a * uAlpha);
      }`,
  });
}

function eyeMaterial(): THREE.ShaderMaterial {
  return overlay({
    uniforms: { uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 2.0;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      void main() {
        gl_FragColor = vec4(1.0, 0.72, 0.2, uAlpha);
      }`,
  });
}
