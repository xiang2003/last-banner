import * as THREE from "three";
import { CONFIG } from "../config";
import type { TurnId } from "../content/affixes";
import type { Hazard } from "../game/Hazards";
import { dyedLook, dyedTone, TURN_TONES } from "./turnTones";
import { land } from "./vfx/landings";
import { vfxUniforms } from "./vfx/InstanceRing";
import { MARK, Marks, markMaterial, type MarkOptions } from "./vfx/Marks";
import { toneOf, type Tone } from "./vfx/palette";
import { Blades } from "./vfx/Blades";
import { Shards } from "./vfx/Shards";
import { Shots, type Shot, type ShotLook } from "./vfx/Shots";
import { SPARK, Sparks, sparkLook, sparkMaterial, type SparkLook } from "./vfx/Sparks";
import { Streaks, streakMaterial } from "./vfx/Streaks";

const TAU = Math.PI * 2;
/** Marks that stay longer than this (seconds) are kept apart, so a flurry of quick ones cannot push them out. */
const LASTING = 1;
/** The height lightning and thrusts run at. */
const CHEST = 0.9;
/** A blast's white-hot heart is never wider than this (m), however far the blast reaches. */
const HEART = 1.8;
/** Bursts a strike over the whole field comes down as (about a third of them on screen). */
const STORM_BURSTS = 44;
/** What trails a flying slash: how far behind (m), its half angle, size and strength. */
const ECHOES = [
  [0.45, 1, 0.95, 0.65],
  [0.95, 0.8, 0.85, 0.35],
] as const;
/** The hero's own place, seen from the hero. */
const HERE = [0, 0] as const;
/** How full the air is: over how long that is told (s), from how much on (m²), and where it is full. */
const CROWD = { over: 0.5, from: 40, full: 200 } as const;
/** The same for the ground, which burns or bubbles (shares of what is seen of it). */
const FLOOR = { over: 0.4, from: 0.15, full: 0.65 } as const;
/** What is kept clear round the middle of the hero (m, half the width and height on the screen), and their height. */
const CLEAR = { wide: 0.6, high: 0.75, middle: 0.9 } as const;
/** Seconds a held aura takes to come and go. */
const AURA_FADE = 0.35;

/** Where `much` is between the first of these and the second (0–1). */
const fullness = (much: number, { from, full }: { from: number; full: number }) =>
  Math.max(0, Math.min(1, (much - from) / (full - from)));

interface Aura {
  shape: number;
  radius: number;
  tone: Tone;
  options: MarkOptions;
  /** Its brightness once it is all there, and how much of that shows now (0–1). */
  strength: number;
  shown: number;
  held: boolean;
  born: number;
}

/** What `ring` and `blast` throw about, made once per colour. */
interface Debris {
  sparks: SparkLook;
  smoke: SparkLook;
}

/**
 * Everything combat draws on the field: marks on the ground, sparks, lightning and blades of light,
 * crystals, and whatever is in flight. Each kind is one pool drawn in one call (src/render/vfx), its
 * motion worked out on the GPU, so piling effects on costs the CPU next to nothing.
 *
 * `ring`, `blast`, `lash`, `cleave`, `storm` and `zap` are the plain words anything may use with any
 * colour. The rest are what the skills' own looks are composed from (src/render/spectacles.ts). Places are always the world's,
 * also for what then follows the hero (`follow`).
 */
export class Effects {
  readonly group = new THREE.Group();
  /** Share of the particles really thrown (the power saver asks for fewer). */
  density = 1;

  /** 質變: the turn whose colour all that is drawn just now takes on (null: its own). */
  dye: TurnId | null = null;
  /** 軍魂: who casts what is drawn just now, if not the hero. */
  caster: { readonly x: number; readonly z: number } | null = null;

  private readonly uniforms = vfxUniforms();
  private readonly lasting: Marks;
  private readonly quick: Marks;
  private readonly held: Marks;
  /** The player's ink: a long stroke of it must not push anything else out, and lies under all of it. */
  private readonly inks: Marks;
  private readonly sparks: Sparks;
  private readonly glints: Sparks;
  private readonly cracks: Streaks;
  private readonly streaks: Streaks;
  private readonly shards: Shards;
  private readonly blades: Blades;
  private readonly shots: Shots;
  private readonly auras = new Map<string, Aura>();
  private readonly debris = new Map<number, Debris>();
  private readonly at = new THREE.Vector3();
  private time = 0;
  /** Where the hero stood at the last update: what follows them is kept relative to it. */
  private heroX = 0;
  private heroZ = 0;

  constructor() {
    const u = this.uniforms;
    // One game pixel is this much ground at the default zoom: nothing is drawn thinner.
    u.uPixel.value = CONFIG.viewHeightMeters / CONFIG.pixelHeight;
    // Under the enemies' warnings: their edges are over all of this (HOSTILE_ORDER), as they must read
    // through anything.
    const onGround = markMaterial(u);
    this.lasting = new Marks(onGround, 160, 0);
    this.inks = new Marks(onGround, 320, -0.1);
    this.held = new Marks(onGround, 12, 0.2);
    this.quick = new Marks(onGround, 224, 0.4);
    const inAir = sparkMaterial(u);
    this.glints = new Sparks(inAir, 640, 5.5);
    this.sparks = new Sparks(inAir, 1600, 6);
    this.cracks = new Streaks(streakMaterial(u, false), 32, 0.6);
    this.streaks = new Streaks(streakMaterial(u, true), 256, 7);
    this.shards = new Shards(u, 160, 0);
    this.blades = new Blades(u, 24, 0);
    this.shots = new Shots(u, this.glints, this.sparks, CONFIG.cameraPitchDeg);
    for (const pool of this.pools()) this.group.add(pool.mesh);
    this.group.add(this.shots.group);
  }

  /** The effects' own clock (seconds): it stands still while the game does. */
  get now(): number {
    return this.time;
  }

  // Plain words, in any colour.

  /** A shock front racing out to `radius`. */
  ring(x: number, z: number, radius: number, color: number, duration = 0.25): void {
    const tone = toneOf(color);
    this.mark(MARK.shock, x, z, radius, duration * 1.4, tone, { from: 0.25, param: 0.3 });
    if (radius >= 1)
      this.rim(this.debrisOf(color).sparks, 3 + radius * 2, x, z, radius * 0.5, radius * 2.4, 1.6);
  }

  /**
   * An explosion of `radius`: a flash, its shock front, sparks and smoke. Only its heart burns white:
   * the front shows how far it reached.
   */
  blast(x: number, z: number, radius: number, color: number, duration = 0.3): void {
    const tone = toneOf(color);
    const { sparks, smoke } = this.debrisOf(color);
    this.mark(MARK.glow, x, z, radius * 1.7, duration * 1.5, tone, { alpha: Math.min(1, HEART / radius) });
    this.mark(MARK.flash, x, z, Math.min(radius, HEART), duration * 1.7, tone, { from: 0.35 });
    this.mark(MARK.shock, x, z, radius * 1.12, duration * 1.6, tone, { from: 0.4, param: 0.24 });
    this.burst(sparks, 4 + radius * 4, x, 0.3, z, 2 + radius * 2.2, 3.2);
    this.burst(smoke, 1 + radius * 1.6, x, 0.2, z, radius * 1.3, 1.2);
  }

  /** A strike down a line from (x, z), `width` to each side: the ground splits, bursting as it goes. */
  lash(x: number, z: number, dirX: number, dirZ: number, length: number, width: number, color: number): void {
    const tone = toneOf(color);
    const { sparks } = this.debrisOf(color);
    this.rift(x, z, x + dirX * length, z + dirZ * length, tone, Math.min(width, 0.5), 0.5);
    const n = Math.min(6, Math.max(1, Math.round(length / 2)));
    for (let k = 0; k < n; k++) {
      const d = ((k + 0.5) / n) * length;
      const delay = k * 0.025;
      this.mark(MARK.flash, x + dirX * d, z + dirZ * d, Math.min(width * 1.2, 0.9), 0.34, tone, {
        from: 0.4,
        delay,
      });
      this.burst(sparks, 3, x + dirX * d, 0.3, z + dirZ * d, 3, 3, delay);
    }
  }

  /** A blow sweeping `half` radians to each side of (dirX, dirZ), out to `radius`. */
  cleave(
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    half: number,
    radius: number,
    color: number,
  ): void {
    const heading = Math.atan2(dirZ, dirX);
    this.slash(x, z, heading, half, radius, radius * 0.45, toneOf(color), 0.32);
    this.fan(this.debrisOf(color).sparks, 4 + radius * 2, x, 0.4, z, heading, half, radius * 2.4, 2);
  }

  /**
   * A strike over a whole field but for its safe circles (`safe`: x, z pairs, `safeRadius` each).
   * One flash that wide would blind the player, so its light is only a tint, and it comes down as a
   * scatter of small bursts wherever it hurt.
   */
  storm(
    x: number,
    z: number,
    radius: number,
    color: number,
    safe: readonly number[],
    safeRadius: number,
  ): void {
    const tone = toneOf(color);
    const { sparks } = this.debrisOf(color);
    this.mark(MARK.glow, x, z, radius, 0.6, tone, { alpha: 0.25 });
    this.mark(MARK.shock, x, z, radius, 0.6, tone, { from: 0.1, param: 0.06, alpha: 0.7 });
    const turn = Math.random() * TAU;
    for (let k = 0; k < STORM_BURSTS; k++) {
      // Sunflower seeds: evenly spread, in no visible order.
      const r = Math.sqrt((k + 0.5) / STORM_BURSTS) * radius;
      const a = turn + k * 2.39996;
      const bx = x + Math.cos(a) * r;
      const bz = z + Math.sin(a) * r;
      const size = 0.5 + Math.random() * 0.4;
      let spared = false;
      for (let q = 0; q < safe.length; q += 2)
        spared ||= Math.hypot(bx - safe[q], bz - safe[q + 1]) < safeRadius + size;
      if (spared) continue;
      const delay = Math.random() * 0.14;
      this.mark(MARK.flash, bx, bz, size, 0.4, tone, { from: 0.4, delay });
      this.burst(sparks, 3, bx, 0.3, bz, 2.5, 4, delay);
    }
  }

  /** Lightning from (x1, z1) to (x2, z2), at chest height. */
  zap(x1: number, z1: number, x2: number, z2: number, color: number, duration = 0.18): void {
    const tone = toneOf(color);
    this.bolt(x1, CHEST, z1, x2, CHEST, z2, tone, 0.17, duration * 1.5);
    this.bolt(x1, CHEST, z1, x2, CHEST, z2, tone, 0.07, duration * 1.9);
    // It lights the ground it passes over.
    const near = Math.max(1.2, Math.hypot(x2 - x1, z2 - z1) * 0.7);
    this.mark(MARK.glow, (x1 + x2) / 2, (z1 + z2) / 2, near, duration * 1.6, tone, { alpha: 0.6 });
    this.burst(this.debrisOf(color).sparks, 3, x2, CHEST, z2, 3, 2);
  }

  // Marks on the ground (MARK).

  mark(
    shape: number,
    x: number,
    z: number,
    radius: number,
    life: number,
    tone: Tone,
    options?: MarkOptions,
  ): void {
    const inky = shape === MARK.ink || shape === MARK.blot;
    const pool = inky ? this.inks : life + (options?.delay ?? 0) > LASTING ? this.lasting : this.quick;
    tone = dyedTone(tone, this.dye);
    if (options?.follow) {
      x -= this.heroX;
      z -= this.heroZ;
    }
    pool.add(shape, this.time, x, z, radius, life, tone.bright, tone.base, options);
  }

  /**
   * A mark round the hero that stays for as long as this is called every frame, coming and going
   * softly. `id` tells one from another.
   */
  aura(id: string, shape: number, radius: number, tone: Tone, options: MarkOptions = {}): void {
    if (this.caster) return;
    let aura = this.auras.get(id);
    if (!aura) {
      const seeded = { ...options, follow: true, seed: Math.random() };
      const strength = options.alpha ?? 1;
      aura = { shape, radius, tone, options: seeded, strength, shown: 0, held: true, born: this.time };
      this.auras.set(id, aura);
    }
    aura.held = true;
    aura.radius = radius;
    aura.tone = dyedTone(tone, this.dye);
  }

  /** An enemy's blow lands: what it looks like is by whose hand it is (vfx/landings.ts). */
  landing(h: Hazard): void {
    land(this, h);
  }

  // Sparks: `count` is what is thrown at full density.

  /** Throw sparks every way from one point: up to `speed` m/s outward and `up` m/s upward. */
  burst(
    look: SparkLook,
    count: number,
    x: number,
    y: number,
    z: number,
    speed: number,
    up: number,
    delay = 0,
  ): void {
    this.fan(look, count, x, y, z, 0, Math.PI, speed, up, delay);
  }

  /**
   * A flower of light: `petals` sparks to every side of (x, y, z), evenly spread from `turn` on, each of them
   * `reach` m on its way by the end (whatever the look's drag is), and thrown up at `up` m/s. They start
   * `from` m from the middle.
   */
  bloom(
    look: SparkLook,
    petals: number,
    x: number,
    y: number,
    z: number,
    reach: number,
    up: number,
    turn = 0,
    delay = 0,
    from = 0,
  ): void {
    const n = this.many(petals);
    look = dyedLook(look, this.dye);
    const { drag, life } = look;
    const v = reach * (drag > 0 ? drag / (1 - Math.exp(-drag * life)) : 1 / life);
    for (let k = 0; k < n; k++) {
      const a = turn + (k / n) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      this.sparks.fly(look, this.time + delay, x + c * from, y, z + s * from, c * v, up, s * v);
    }
  }

  /** Throw sparks along `heading`, up to `half` radians to either side. */
  fan(
    look: SparkLook,
    count: number,
    x: number,
    y: number,
    z: number,
    heading: number,
    half: number,
    speed: number,
    up: number,
    delay = 0,
  ): void {
    const n = this.many(count);
    look = dyedLook(look, this.dye);
    for (let k = 0; k < n; k++) {
      const a = heading + (((k + Math.random()) / n) * 2 - 1) * half;
      const v = speed * (0.4 + Math.random() * 0.6);
      const vy = up * (0.35 + Math.random() * 0.65);
      this.sparks.fly(look, this.time + delay, x, y, z, Math.cos(a) * v, vy, Math.sin(a) * v);
    }
  }

  /** Throw sparks off a circle: outward at `speed` (inward if negative), dragged round by `turn` m/s. */
  rim(
    look: SparkLook,
    count: number,
    x: number,
    z: number,
    radius: number,
    speed: number,
    up: number,
    turn = 0,
    delay = 0,
  ): void {
    const n = this.many(count);
    look = dyedLook(look, this.dye);
    for (let k = 0; k < n; k++) {
      const a = ((k + Math.random()) / n) * TAU;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const v = speed * (0.6 + Math.random() * 0.4);
      const vy = up * (0.35 + Math.random() * 0.65);
      const born = this.time + delay;
      this.sparks.fly(
        look,
        born,
        x + c * radius,
        0.15,
        z + s * radius,
        c * v - s * turn,
        vy,
        s * v + c * turn,
      );
    }
  }

  /** Let sparks rise at `up` m/s from anywhere in a circle, over `over` seconds. */
  rise(
    look: SparkLook,
    count: number,
    x: number,
    z: number,
    radius: number,
    up: number,
    over = 0,
    follow = false,
  ): void {
    const n = this.many(count);
    look = dyedLook(look, this.dye);
    if (follow) {
      x -= this.heroX;
      z -= this.heroZ;
    }
    for (let k = 0; k < n; k++) {
      const a = Math.random() * TAU;
      const r = Math.sqrt(Math.random()) * radius;
      const born = this.time + Math.random() * over;
      const vy = up * (0.6 + Math.random() * 0.4);
      this.sparks.fly(look, born, x + Math.cos(a) * r, 0.1, z + Math.sin(a) * r, 0, vy, 0, follow);
    }
  }

  /**
   * Send sparks round a point: from circles about `from` m wide to `to`, at `turn` radians a second,
   * climbing `up` m/s from height `y`, over `over` seconds.
   */
  spiral(
    look: SparkLook,
    count: number,
    x: number,
    z: number,
    from: number,
    to: number,
    turn: number,
    up: number,
    y = 0.2,
    over = 0,
    follow = false,
  ): void {
    const n = this.many(count);
    look = dyedLook(look, this.dye);
    if (follow) {
      x -= this.heroX;
      z -= this.heroZ;
    }
    for (let k = 0; k < n; k++) {
      const a = ((k + Math.random() * 0.6) / n) * TAU;
      const r = from * (0.75 + Math.random() * 0.35);
      const born = this.time + Math.random() * over;
      this.sparks.orbit(look, born, x, y, z, r, to, a, turn, up * (0.7 + Math.random() * 0.6), follow);
    }
  }

  /** One spark, exactly so. */
  spark(
    look: SparkLook,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    delay = 0,
  ): void {
    this.sparks.fly(dyedLook(look, this.dye), this.time + delay, x, y, z, vx, vy, vz);
  }

  // Lines of light.

  /** Jagged lightning between two points; `width` is half its thickness (m). */
  bolt(
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number,
    tone: Tone,
    width = 0.1,
    life = 0.25,
  ): void {
    const { bright, base } = dyedTone(tone, this.dye);
    this.streaks.bolt(this.time, x1, y1, z1, x2, y2, z2, width, bright, base, life);
  }

  /**
   * A blade's sweep round (x, z): `radius` is how far its edge reaches, `half` radians each side of
   * `heading` (negative sweeps the other way), `width` how much of the circle it cuts through.
   */
  slash(
    x: number,
    z: number,
    heading: number,
    half: number,
    radius: number,
    width: number,
    tone: Tone,
    life = 0.28,
    options: { y?: number; alpha?: number; delay?: number; follow?: boolean; tilt?: number } = {},
  ): void {
    if (options.follow) {
      x -= this.heroX;
      z -= this.heroZ;
    }
    const { bright, base } = dyedTone(tone, this.dye);
    this.streaks.arc(
      this.time + (options.delay ?? 0),
      x,
      options.y ?? 0.6,
      z,
      heading,
      half,
      radius,
      width,
      bright,
      base,
      life,
      0,
      options.follow,
      options.alpha,
      options.tilt,
    );
  }

  /**
   * A crescent flying from (x, z) along `heading`, `speed` m/s for `range` metres, that hits `width`
   * metres to each side.
   */
  flyingSlash(
    x: number,
    z: number,
    heading: number,
    width: number,
    speed: number,
    range: number,
    tone: Tone,
  ): void {
    // The crescent is a piece of a circle: its middle leads, `width` ahead of what it hits.
    const r = width * 1.5;
    const life = range / speed;
    const ox = x - Math.cos(heading) * r * 0.6;
    const oz = z - Math.sin(heading) * r * 0.6;
    const { bright, base } = dyedTone(tone, this.dye);
    this.streaks.arc(this.time, ox, 0.6, oz, heading, 1.2, r, r * 0.75, bright, base, life, speed);
    // Two fainter ones on its heels.
    for (const [back, half, size, alpha] of ECHOES) {
      const bx = ox - Math.cos(heading) * back;
      const bz = oz - Math.sin(heading) * back;
      const thick = r * size * 0.5;
      this.streaks.arc(
        this.time,
        bx,
        0.4,
        bz,
        heading,
        half,
        r * size,
        thick,
        bright,
        base,
        life,
        speed,
        false,
        alpha,
      );
    }
  }

  /** A spear of light shot from one point to another. */
  thrust(x1: number, z1: number, x2: number, z2: number, tone: Tone, width = 0.22, life = 0.24): void {
    const { bright, base } = dyedTone(tone, this.dye);
    this.streaks.thrust(this.time, x1, CHEST * 0.8, z1, x2, z2, width, bright, base, life);
  }

  /** A steady beam from the hero to a point `dx`, `dz` away from them. */
  beam(dx: number, dz: number, tone: Tone, width: number, life: number): void {
    const y = CHEST * 0.8;
    const { bright, base } = dyedTone(tone, this.dye);
    const [x, z] = this.hand;
    this.streaks.beam(this.time, x, y, z, x + dx, y, z + dz, width, bright, base, life, true);
  }

  /** A jet of fire from the hero to a point `dx`, `dz` away from them, `width` to each side there. */
  jet(dx: number, dz: number, tone: Tone, width: number, life: number): void {
    const y = CHEST * 0.8;
    const { bright, base } = dyedTone(tone, this.dye);
    const [x, z] = this.hand;
    this.streaks.jet(this.time, x, y, z, x + dx, y * 0.5, z + dz, width, bright, base, life, true);
  }

  /** Where whoever casts stands, from the hero. */
  private get hand(): readonly [number, number] {
    const { caster } = this;
    return caster ? [caster.x - this.heroX, caster.z - this.heroZ] : HERE;
  }

  /** The ground torn open from one point to another. */
  rift(x1: number, z1: number, x2: number, z2: number, tone: Tone, width: number, life: number): void {
    const { bright, base } = dyedTone(tone, this.dye);
    this.cracks.rift(this.time, x1, z1, x2, z2, width, bright, base, life);
  }

  /** A shaft of light from the sky, `width` half its thickness. */
  pillar(
    x: number,
    z: number,
    tone: Tone,
    width: number,
    life = 0.6,
    height = 12,
    options: { delay?: number; alpha?: number; follow?: boolean } = {},
  ): void {
    const born = this.time + (options.delay ?? 0);
    if (options.follow) {
      x -= this.heroX;
      z -= this.heroZ;
    }
    const { bright, base } = dyedTone(tone, this.dye);
    this.streaks.shaft(born, x, z, height, width, bright, base, life, options.follow, options.alpha);
  }

  // Things that stand, and things that fly.

  /** A spike of ice or stone bursting out of the ground, leaning along `heading`. */
  spike(
    x: number,
    z: number,
    height: number,
    heading: number,
    tone: Tone,
    life: number,
    stone = false,
    delay = 0,
    lean = 0.35,
  ): void {
    tone = dyedTone(tone, this.dye);
    this.shards.add(
      this.time,
      x,
      z,
      height,
      height * (stone ? 0.36 : 0.2),
      heading,
      lean,
      tone.base,
      tone.deep,
      life,
      stone,
      delay,
    );
  }

  /** A sword of light out of the sky, that stands in the ground at (x, z) for a moment. */
  sword(x: number, z: number, length: number, tone: Tone, life = 0.7): void {
    const { bright, base } = dyedTone(tone, this.dye);
    this.blades.add(this.time, x, z, length, length * 0.075, base, bright, life);
  }

  /** Take a thing that flies; null if too many are in the air. Its taker moves it (`position`…). */
  acquireShot(look: ShotLook, color: number): Shot | null {
    return this.shots.acquire(look, this.dye ? (TURN_TONES[this.dye]?.base ?? color) : color);
  }

  /** Give a shot back. Giving back one that is already free does nothing. */
  releaseShot(shot: Shot): void {
    this.shots.release(shot);
  }

  // The frame.

  /** Advance by `dt` (simulation seconds); (heroX, heroZ) is where the hero stands now. */
  update(dt: number, heroX = 0, heroZ = 0): void {
    this.time += dt;
    this.heroX = heroX;
    this.heroZ = heroZ;
    this.uniforms.uTime.value = this.time;
    this.uniforms.uHero.value.set(heroX, heroZ);
    this.streaks.covered *= Math.exp(-dt / CROWD.over);
    this.uniforms.uCrowd.value = fullness(this.streaks.covered / CROWD.over, CROWD);
    const smothered = fullness(this.lasting.smothered(this.time, heroX, heroZ), FLOOR);
    this.uniforms.uFloor.value += (smothered - this.uniforms.uFloor.value) * (1 - Math.exp(-dt / FLOOR.over));
    this.held.clear();
    for (const [id, a] of this.auras) {
      a.shown = Math.min(1, a.shown + (a.held ? dt : -dt) / AURA_FADE);
      a.held = false;
      if (a.shown <= 0) this.auras.delete(id);
      else {
        a.options.alpha = a.shown * a.strength;
        this.held.add(a.shape, a.born, 0, 0, a.radius, 1e6, a.tone.bright, a.tone.base, a.options);
      }
    }
    this.shots.update(dt, this.time, this.density);
    for (const pool of this.pools()) pool.commit(this.time);
  }

  /** How strongly all of it shows (0–1): the player's wish. */
  set strength(share: number) {
    this.uniforms.uStrength.value = share;
  }

  /**
   * Keep the hero in sight, seen by `camera` in a picture of `width` × `height` pixels: what is over the
   * field shows little in front of them. `size`: how big they are (1: on foot; 0: they are not there).
   */
  keepClear(camera: THREE.Camera, width: number, height: number, pixelsPerMeter: number, size: number): void {
    const { x, y } = this.at.set(this.heroX, CLEAR.middle * size, this.heroZ).project(camera);
    const r = pixelsPerMeter * size;
    this.uniforms.uClear.value.set(
      ((x + 1) * width) / 2,
      ((y + 1) * height) / 2,
      CLEAR.wide * r,
      CLEAR.high * r,
    );
  }

  /** Forget all that is only there to be seen; what is in flight stays with whoever fired it. */
  sweep(): void {
    for (const pool of this.pools()) pool.clear();
    this.auras.clear();
  }

  /** Back to an empty field (a new run). Anyone still holding a shot must have let go of it. */
  clear(): void {
    this.sweep();
    this.shots.clear();
    this.time = 0;
  }

  private pools(): readonly (Marks | Sparks | Streaks | Shards | Blades)[] {
    return (this.poolList ??= [
      this.lasting,
      this.held,
      this.quick,
      this.glints,
      this.sparks,
      this.cracks,
      this.streaks,
      this.shards,
      this.blades,
      this.inks,
    ]);
  }
  private poolList: readonly (Marks | Sparks | Streaks | Shards | Blades)[] | undefined;

  /** How many of `count` to throw at this density; the odd fraction comes up now and then. */
  private many(count: number): number {
    return Math.floor(count * this.density + Math.random());
  }

  private debrisOf(color: number): Debris {
    let made = this.debris.get(color);
    if (!made) {
      const tone = toneOf(color);
      made = {
        sparks: sparkLook({
          shape: SPARK.streak,
          color: tone.hot,
          endColor: tone.base,
          life: 0.38,
          size: 0.11,
          endSize: 0.05,
          gravity: 9,
          drag: 2.5,
        }),
        smoke: sparkLook({
          shape: SPARK.puff,
          color: tone.base,
          endColor: tone.deep,
          life: 0.5,
          size: 0.5,
          endSize: 0.8,
          gravity: -1,
          drag: 3,
          solid: true,
        }),
      };
      this.debris.set(color, made);
    }
    return made;
  }
}
