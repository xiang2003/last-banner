import { ENEMY_INDEX } from "../../../content/enemies";
import { GROVE, SEASON_DEFS, SEASONS, type Season } from "../../../content/lands/forest/seasons";
import { ANIM, MODE } from "../../EnemySwarm";
import type { Hazard, HazardSpec } from "../../Hazards";
import { summonRing, ultimate, ULTIMATE, type BossBrain, type BossContext } from "../bosses";
import { fanOfLines, keepOff } from "./kit";

const THORN = 0x9ad84a;
const TREELING = ENEMY_INDEX.treeling;
const FORESTER = ENEMY_INDEX.forester;
const TURN = Math.PI * 2;
const ROOTS = "萬木歸根";
/** A running root leaves a mark this often, and it is seen this long (s). */
const TRACK = 0.1;
const TRACKED = 0.35;
/** What lies there only as long as he sees to it goes this soon after he no longer does (s). */
const HELD = 0.25;
const SEASON_CUES = {
  spring: "seasonSpring",
  summer: "seasonSummer",
  autumn: "seasonAutumn",
  winter: "seasonWinter",
} as const;
/** What the leaves are coloured, and how far to the side of the wind the `k`th of a row flies (m). */
const LEAVES = [0xf0a040, 0xe07030, 0xe8c050, 0xc85a28];
const aside = (k: number) => (k - (GROVE.gusts.leaves - 1) / 2) * GROVE.gusts.apart;

export interface Sapling {
  x: number;
  z: number;
  /** Seconds since it sprouted, and what it has given him so far (a share of his HP). */
  age: number;
  given: number;
}

/** Something that wanders over the ground: a beam of light, the shadow of a crown, a root of ice. */
export interface Wanderer {
  x: number;
  z: number;
  way: number;
}

/** Ground that burns or slows for as long as it is held, and moves with whoever holds it. */
class Held {
  private zone: Hazard | null = null;
  private id = 0;

  /** Hold it at `spec` for this step. */
  hold({ hazards, now }: BossContext, spec: HazardSpec, slow = 1): void {
    if (this.zone?.id !== this.id || !this.zone) {
      const lit = (spec.burn ?? 0) > 0;
      this.zone = lit ? hazards.fire(now, HELD, spec) : hazards.zone(now, HELD, slow, spec);
      this.zone.unseen = true;
      this.id = this.zone.id;
    }
    const { zone } = this;
    zone.at = now + HELD;
    zone.x = spec.x;
    zone.z = spec.z;
    if (spec.safe) [zone.safe[0], zone.safe[1]] = spec.safe;
  }

  drop(now: number): void {
    if (this.zone?.id === this.id && this.zone) this.zone.at = now;
    this.zone = null;
  }
}

/**
 * 古森之主: a season for every quarter of his HP, and each changes the field. Spring: saplings heal him until
 * they are trodden down. Summer: beams of light wander, and at noon only the shadow of a crown is safe.
 * Autumn: leaves blow across in rows with gaps. Winter: roots of ice hunt the hero over frozen ground. His
 * ultimate spares nothing but the ground round the living saplings.
 */
export class GroveLordBrain implements BossBrain {
  readonly enemy = "groveLord" as const;
  status: string = SEASON_DEFS.spring.name;
  /** Which season it is (0–3), and until when the year turns. */
  season = 0;
  turnsUntil = 0;
  readonly saplings: Sapling[] = [];
  readonly beams: Wanderer[] = [];
  /** The shadow of a crown: when it came, when the light falls, until when (0: it is not noon). */
  readonly shadow: Wanderer = { x: 0, z: 0, way: 0 };
  shadeAt = 0;
  glareAt = 0;
  glareUntil = 0;
  /** The root that hunts now, and for how long still (s). */
  readonly root: Wanderer = { x: 0, z: 0, way: 0 };
  hunts = 0;
  /** Until when his ultimate is on its way. */
  rootsUntil = 0;
  private begun = false;
  private castUntil = 0;
  private rootsTimer: number = ULTIMATE.first;
  private timer = 1;
  private pieceIn = 1;
  private sproutIn = 0;
  private callIn = 0;
  private trackIn = 0;
  private strikes = 0;
  /** The wind's heading; when the next row of leaves sets out, how many still will, from where, its gaps. */
  private wind = 0;
  private gustAt = 0;
  private rowsLeft = 0;
  private gustX = 0;
  private gustZ = 0;
  private readonly open: boolean[] = Array.from({ length: GROVE.gusts.leaves }, () => false);
  private readonly lights: Held[] = Array.from({ length: GROVE.beams.count }, () => new Held());
  private readonly glare = new Held();
  private readonly frost = new Held();
  private readonly spot = { x: 0, z: 0 };
  /** Scratch: what his ultimate spares (x, z pairs). */
  private readonly spared: number[] = [];

  constructor(readonly uid: number) {}

  get now(): Season {
    return SEASONS[this.season];
  }

  update(ctx: BossContext, i: number): void {
    const { swarm: s, dt, now } = ctx;
    if (!this.begun) {
      this.begun = true;
      this.wind = ctx.rng() * TURN;
      this.opens(ctx, i);
    }
    this.grow(ctx, i);
    if (now < this.turnsUntil) {
      s.mode[i] = MODE.hold;
      return;
    }
    s.invulnerable[i] = 0;
    // (One season after the other, whatever a blow takes off.)
    const end = 1 - (this.season + 1) / SEASONS.length;
    if (this.season < SEASONS.length - 1 && s.hp[i] <= s.maxHp[i] * end) {
      s.hp[i] = s.maxHp[i] * end;
      this.turn(ctx, i);
      return;
    }
    if (now < this.castUntil) s.mode[i] = MODE.hold;
    else keepOff(ctx, i, GROVE.keepDistance);
    if (ctx.watching) return;
    this.rootsTimer -= dt;
    this.status = now < this.rootsUntil ? ROOTS : SEASON_DEFS[this.now].name;
    if (this.rootsTimer <= 0 && now >= this.glareUntil) {
      this.ultimate(ctx, i);
      return;
    }
    const still = now < this.rootsUntil || this.rootsTimer < GROVE.hush;
    this.timer -= dt;
    this[this.now](ctx, i, still);
  }

  /** He has fallen, or gone: nothing he holds stays. */
  fell({ hazards, now }: BossContext): void {
    hazards.withdraw(this.uid);
    this.let(now);
    this.saplings.length = 0;
  }

  /** The next season: what the last one held is let go, and nobody can hurt him while the year turns. */
  private turn(ctx: BossContext, i: number): void {
    const { swarm: s, hazards, now } = ctx;
    this.season++;
    hazards.withdraw(this.uid);
    this.let(now);
    this.turnsUntil = now + GROVE.turn;
    // A season begins with what is its own, not with his ultimate.
    this.rootsTimer = Math.max(this.rootsTimer, GROVE.turn + 6);
    this.rootsUntil = 0;
    s.invulnerable[i] = 1;
    s.mode[i] = MODE.hold;
    s.act(i, ANIM.cast, GROVE.turn);
    this.opens(ctx, i);
  }

  /** The first moments of a season. */
  private opens(ctx: BossContext, i: number): void {
    const { swarm: s, hazards } = ctx;
    const { name, line } = SEASON_DEFS[this.now];
    this.status = name;
    this.timer = this.pieceIn = GROVE.turn + 0.4;
    this.callIn = 0;
    this.sproutIn = GROVE.saplings.every;
    this.sprout(ctx, i, this.season === 0 ? GROVE.saplings.ring : GROVE.saplings.few);
    ctx.announce?.(line);
    if (this.season > 0) hazards.cues?.emit("bossPhase", s.x[i], s.z[i], 0, this.season + 1);
    hazards.cues?.emit(SEASON_CUES[this.now], s.x[i], s.z[i]);
  }

  private let(now: number): void {
    for (const light of this.lights) light.drop(now);
    this.glare.drop(now);
    this.frost.drop(now);
    this.beams.length = 0;
    this.shadeAt = this.glareAt = this.glareUntil = 0;
    this.hunts = this.rowsLeft = 0;
  }

  private cast({ swarm: s, now }: BossContext, i: number, seconds: number = GROVE.castTime): void {
    s.act(i, ANIM.cast, seconds);
    this.castUntil = now + seconds;
  }

  // ---- The saplings ----

  /** `n` of them in a ring round him, as many as there is room for. */
  private sprout(ctx: BossContext, i: number, n: number): void {
    const { swarm: s, rng } = ctx;
    const { most, radius } = GROVE.saplings;
    const from = rng() * TURN;
    for (let k = 0; k < n && this.saplings.length < most; k++) {
      const a = from + (k / n) * TURN;
      this.plant(ctx, s.x[i] + Math.cos(a) * radius, s.z[i] + Math.sin(a) * radius);
    }
  }

  /** One at (x, z), or as near to it as the arena allows. */
  private plant({ hazards }: BossContext, x: number, z: number): void {
    const { bounds, cues } = hazards;
    const d = bounds ? Math.hypot(x - bounds.x, z - bounds.z) : 0;
    const k = bounds && d > bounds.radius - 1.5 ? (bounds.radius - 1.5) / d : 1;
    if (bounds) [x, z] = [bounds.x + (x - bounds.x) * k, bounds.z + (z - bounds.z) * k];
    this.saplings.push({ x, z, age: 0, given: 0 });
    cues?.emit("saplingSprouts", x, z);
  }

  /** They grow, in spring they heal him, and under the hero's foot they end. */
  private grow({ swarm: s, hazards, dt, now, hx, hz }: BossContext, i: number): void {
    const { grows, foot, heals, gives } = GROVE.saplings;
    const safe = now < this.rootsUntil;
    for (let k = this.saplings.length - 1; k >= 0; k--) {
      const p = this.saplings[k];
      p.age += dt;
      if (p.age < grows) continue;
      if (!safe && Math.hypot(hx - p.x, hz - p.z) <= foot) {
        this.saplings.splice(k, 1);
        hazards.cues?.emit("saplingTrodden", p.x, p.z);
        continue;
      }
      if (this.season > 0 || p.given >= gives || s.hp[i] >= s.maxHp[i]) continue;
      p.given += heals * dt;
      s.hp[i] = Math.min(s.maxHp[i], s.hp[i] + s.maxHp[i] * heals * dt);
    }
  }

  // ---- The seasons (named as in SEASONS) ----

  private spring(ctx: BossContext, i: number, still: boolean): void {
    this.sproutIn -= ctx.dt;
    if (still) return;
    if (this.sproutIn <= 0) {
      this.sproutIn = GROVE.saplings.every;
      this.cast(ctx, i);
      this.sprout(ctx, i, GROVE.saplings.ring);
      summonRing(ctx, i, TREELING, GROVE.treelings, THORN);
    } else if (this.timer <= 0) this.thorns(ctx, i);
  }

  private summer(ctx: BossContext, i: number, still: boolean): void {
    const { now, dt } = ctx;
    if (now < this.glareUntil) {
      this.noon(ctx);
      return;
    }
    this.shadeAt = 0;
    this.wander(ctx);
    this.pieceIn -= dt;
    const { shade, lasts } = GROVE.noon;
    // (Never into his ultimate: two things that spare one place each could spare none.)
    if (!still && this.pieceIn <= 0 && this.rootsTimer > shade + lasts) this.rise(ctx, i);
    else if (!still && this.timer <= 0) this.thorns(ctx, i);
  }

  private autumn(ctx: BossContext, i: number, still: boolean): void {
    this.blow(ctx);
    this.callIn -= ctx.dt;
    if (still) return;
    if (this.callIn <= 0) {
      this.callIn = GROVE.gusts.calls;
      summonRing(ctx, i, FORESTER, GROVE.gusts.foresters, THORN);
    }
    if (this.timer <= 0) this.gust(ctx, i);
  }

  private winter(ctx: BossContext, i: number, still: boolean): void {
    const { swarm: s } = ctx;
    const { slow, radius } = GROVE.frost;
    const color = SEASON_DEFS.winter.color;
    this.frost.hold(ctx, { shape: "circle", x: s.x[i], z: s.z[i], radius, color }, slow);
    if (this.hunts > 0) this.hunt(ctx);
    else if (!still && this.timer <= 0) this.send(ctx, i);
  }

  // ---- What he does in them ----

  private thorns(ctx: BossContext, i: number): void {
    const { every, count, fan, warn, length, width, damage } = GROVE.thorns;
    this.timer = every;
    this.cast(ctx, i);
    fanOfLines(ctx, i, count, fan, { warn, damage, length, width, color: THORN });
  }

  /** Beams of light circle the hero, now nearer, now farther. */
  private wander(ctx: BossContext): void {
    const { swarm: s, dt, now, hx, hz } = ctx;
    const { count, radius, near, far, pace } = GROVE.beams;
    const i = s.indexOf(this.uid);
    while (this.beams.length < count) this.beams.push({ x: s.x[i], z: s.z[i], way: 0 });
    for (const [k, beam] of this.beams.entries()) {
      const a = (k / count) * TURN + now * 0.45;
      const r = near + (far - near) * (0.5 + 0.5 * Math.sin(now * 0.8 + k * 2.1));
      const [dx, dz] = [hx + Math.cos(a) * r - beam.x, hz + Math.sin(a) * r - beam.z];
      const d = Math.hypot(dx, dz);
      const go = Math.min(d, pace * dt) / (d || 1);
      beam.x += dx * go;
      beam.z += dz * go;
      const { beam: burn } = GROVE.burn;
      this.lights[k].hold(ctx, { shape: "circle", x: beam.x, z: beam.z, radius, burn, burnLethal: true });
    }
  }

  /** The shadow of a crown comes over the field: soon nothing else will be safe. */
  private rise(ctx: BossContext, i: number): void {
    const { hazards, now, rng, hx, hz } = ctx;
    const { every, shade, lasts, from, shadow } = GROVE.noon;
    const a = rng() * TURN;
    this.pieceIn = every;
    this.timer = Math.max(this.timer, 1);
    this.shadow.x = hx + Math.cos(a) * from;
    this.shadow.z = hz + Math.sin(a) * from;
    this.shadow.way = a + Math.PI / 2;
    this.shadeAt = now;
    this.glareAt = now + shade;
    this.glareUntil = this.glareAt + lasts;
    for (const light of this.lights) light.drop(now);
    this.beams.length = 0;
    this.cast(ctx, i, shade);
    hazards.cues?.emit("groveNoon", this.shadow.x, this.shadow.z, shadow, shade);
  }

  private noon(ctx: BossContext): void {
    const { hazards, dt, now, hx, hz } = ctx;
    const { radius, shadow: safeRadius, pace } = GROVE.noon;
    const { shadow, spot } = this;
    // It goes round in a wide bow, and stays inside an arena.
    shadow.way += dt * 0.35;
    spot.x = shadow.x + Math.cos(shadow.way) * pace * dt;
    spot.z = shadow.z + Math.sin(shadow.way) * pace * dt;
    const { bounds } = hazards;
    if (bounds && Math.hypot(spot.x - bounds.x, spot.z - bounds.z) > bounds.radius - safeRadius)
      shadow.way += dt * 4;
    else [shadow.x, shadow.z] = [spot.x, spot.z];
    if (now < this.glareAt) return;
    this.spared.length = 0;
    this.spared.push(shadow.x, shadow.z);
    this.glare.hold(ctx, {
      shape: "storm",
      x: hx,
      z: hz,
      radius,
      safe: this.spared,
      safeRadius,
      burn: GROVE.burn.noon,
      burnLethal: true,
    });
  }

  /** Rows of leaves will cross the field: their lanes are shown, the gaps between them are left bare. */
  private gust(ctx: BossContext, i: number): void {
    const { hazards, now, rng, hx, hz } = ctx;
    const { every, warn, leaves, gaps, gap, from, speed, rows, after } = GROVE.gusts;
    this.timer = every;
    this.cast(ctx, i);
    // From another side every time, a quarter round or so.
    this.wind += Math.PI / 2 + (rng() - 0.5) * 0.8;
    const [dirX, dirZ] = [Math.cos(this.wind), Math.sin(this.wind)];
    this.open.fill(false);
    const part = Math.floor(leaves / gaps);
    for (let g = 0; g < gaps; g++) {
      // One gap in each half, never at the very edge.
      const at = g * part + 1 + Math.floor(rng() * (part - gap - 1));
      this.open.fill(true, at, at + gap);
    }
    this.gustAt = now + warn;
    this.rowsLeft = rows;
    this.gustX = hx - dirX * from;
    this.gustZ = hz - dirZ * from;
    const seconds = warn + rows * after + (from + 2) / speed;
    let first = -1;
    for (let k = 0; k <= leaves; k++) {
      const blows = k < leaves && !this.open[k];
      if (blows && first < 0) first = k;
      if (blows || first < 0) continue;
      const middle = (aside(first) + aside(k - 1)) / 2;
      hazards.warning(now, seconds, {
        shape: "line",
        x: this.gustX - dirZ * middle,
        z: this.gustZ + dirX * middle,
        dirX,
        dirZ,
        length: from * 2,
        width: (aside(k - 1) - aside(first)) / 2 + 0.3,
        color: SEASON_DEFS.autumn.color,
      });
      first = -1;
    }
    hazards.cues?.emit("groveGust", this.gustX, this.gustZ, from * 2, this.wind);
  }

  /** The rows that have been announced set out, one after the other. */
  private blow({ hazards, now }: BossContext): void {
    if (this.rowsLeft === 0 || now < this.gustAt) return;
    const { leaves, after, from, speed, damage } = GROVE.gusts;
    this.rowsLeft--;
    this.gustAt = now + after;
    const [dirX, dirZ] = [Math.cos(this.wind), Math.sin(this.wind)];
    for (let k = 0; k < leaves; k++) {
      if (this.open[k]) continue;
      const [x, z] = [this.gustX - dirZ * aside(k), this.gustZ + dirX * aside(k)];
      const color = LEAVES[k % LEAVES.length];
      hazards.shoot(x, z, dirX, dirZ, speed, damage, from * 2, color, 0, undefined, { look: "leaf" });
    }
  }

  /** A root sets out from his feet; or, now and then, a fan of ice. */
  private send(ctx: BossContext, i: number): void {
    const { swarm: s, hazards } = ctx;
    const { warn, length, width, damage } = GROVE.thorns;
    const { fanEvery, count, fan } = GROVE.frost;
    this.timer = GROVE.roots.every;
    this.cast(ctx, i, 0.6);
    if (++this.strikes % (fanEvery + 1) === 0) {
      fanOfLines(ctx, i, count, fan, { warn, damage, length, width, color: SEASON_DEFS.winter.color });
      return;
    }
    this.root.x = s.x[i];
    this.root.z = s.z[i];
    this.hunts = GROVE.roots.hunts;
    this.trackIn = 0;
    hazards.cues?.emit("groveRoot", s.x[i], s.z[i]);
  }

  /** It runs after the hero under the ground, stops where it is when its time is up, and bursts out. */
  private hunt({ hazards, dt, now, hx, hz }: BossContext): void {
    const { pace, stops, radius, damage } = GROVE.roots;
    const { root } = this;
    const color = SEASON_DEFS.winter.color;
    const [dx, dz] = [hx - root.x, hz - root.z];
    const d = Math.hypot(dx, dz);
    const go = Math.min(d, pace * dt) / (d || 1);
    root.x += dx * go;
    root.z += dz * go;
    if (d > 0.1) root.way = Math.atan2(dz, dx);
    this.hunts -= dt;
    this.trackIn -= dt;
    if (this.trackIn <= 0) {
      this.trackIn = TRACK;
      hazards.warning(now, TRACKED, { shape: "circle", x: root.x, z: root.z, radius: 0.55, color });
    }
    if (this.hunts > 0) return;
    this.hunts = 0;
    this.timer = GROVE.roots.every - GROVE.roots.hunts;
    hazards.strike(now, stops, damage, { shape: "circle", x: root.x, z: root.z, radius, color });
  }

  /** His ultimate: roots break up everywhere but round the living saplings. */
  private ultimate(ctx: BossContext, i: number): void {
    const { rng, now, hx, hz } = ctx;
    const { radius, circle, within, last } = GROVE.ultimate;
    this.rootsTimer = ULTIMATE.every;
    this.rootsUntil = now + ULTIMATE.warn;
    this.timer = Math.max(this.timer, ULTIMATE.warn);
    this.status = ROOTS;
    // Whoever has trodden them all down has but one place left, some way off.
    if (!this.saplings.some((p) => Math.hypot(p.x - hx, p.z - hz) <= within)) {
      const a = rng() * TURN;
      this.plant(ctx, hx + Math.cos(a) * last, hz + Math.sin(a) * last);
    }
    this.spared.length = 0;
    for (const p of this.saplings) this.spared.push(p.x, p.z);
    this.cast(ctx, i, 1.4);
    ultimate(ctx, i, ROOTS, {
      shape: "storm",
      x: hx,
      z: hz,
      radius,
      safe: this.spared,
      safeRadius: circle,
      color: THORN,
    });
  }
}
