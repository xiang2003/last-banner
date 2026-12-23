import { DREAM, HUNT, LILLIPUT, type RiftId } from "../../content/rifts";
import type { Rng } from "../../util/rng";
import type { Cues } from "../cues";
import { ANIM, type EnemySwarm, type Heading } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";

const TAU = Math.PI * 2;

/** What a world on the far side of a rift works with, and the step being taken. */
export interface RiftContext {
  readonly swarm: EnemySwarm;
  readonly hazards: Hazards;
  readonly hero: Hero;
  readonly cues?: Cues;
  readonly rng: Rng;
  dt: number;
  /** The shared clock, and the seconds since it began to count in there (below 0: not yet). */
  now: number;
  t: number;
  hx: number;
  hz: number;
  /** The common enemies of this hour and the battlefield's master, by their swarm kind. */
  crowd: readonly number[];
  master: number;
  /** So many more. */
  score(n: number): void;
  /** Out of there, before the time is up. */
  wake(): void;
}

export interface Spot {
  x: number;
  z: number;
}

/** The rules of one world. */
export interface World {
  start(c: RiftContext): void;
  /** A step, before the enemies move. */
  update(c: RiftContext): void;
  /** Where chasing enemy `i` turns (`way` is toward the hero). */
  heading?(i: number, way: Heading): void;
  /** Where a player would run now; null: to where they stand thickest. */
  lure(c: RiftContext): Spot | null;
}

const at = (c: RiftContext, r: number, a: number): Spot => ({
  x: c.hx + Math.cos(a) * r,
  z: c.hz + Math.sin(a) * r,
});

const between = (rng: Rng, a: number, b: number) => a + rng() * (b - a);

/** Everybody on the field, from the last to the first (`visit` may take the one it is told of away). */
function each(swarm: EnemySwarm, visit: (i: number) => void): void {
  for (let i = swarm.count - 1; i >= 0; i--) if (swarm.isAlive(i)) visit(i);
}

/** Those left so far behind are gone. How many there still are. */
function follow({ swarm, hx, hz }: RiftContext, lost: number): number {
  let alive = 0;
  each(swarm, (i) => {
    if (Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) > lost) swarm.dismiss(i);
    else alive++;
  });
  return alive;
}

/** 小人國: the hero is a giant, and its feet do the rest. They come to look, and run once it is near. */
class Lilliput implements World {
  private walked = 0;
  private x = 0;
  private z = 0;
  private c!: RiftContext;

  start(c: RiftContext): void {
    this.c = c;
    this.x = c.hx;
    this.z = c.hz;
    c.swarm.girth = LILLIPUT.girth;
    for (let k = 0; k < LILLIPUT.crowd; k++) this.put(c);
  }

  update(c: RiftContext): void {
    const alive = follow(c, LILLIPUT.lost);
    for (let k = Math.min(LILLIPUT.most, LILLIPUT.crowd - alive); k > 0; k--) this.put(c);
    this.walked += Math.hypot(c.hx - this.x, c.hz - this.z);
    this.x = c.hx;
    this.z = c.hz;
    if (this.walked < LILLIPUT.stride) return;
    this.walked %= LILLIPUT.stride;
    this.tread(c);
  }

  /** A foot comes down. */
  private tread({ swarm, hx, hz, cues, score }: RiftContext): void {
    let flat = 0;
    swarm.forEachAliveInRadius(hx, hz, LILLIPUT.foot, (i) => {
      swarm.damage(i, 1e9, hx, hz);
      flat++;
    });
    cues?.emit("riftTread", hx, hz, LILLIPUT.foot, flat);
    score(flat);
  }

  private put(c: RiftContext): void {
    const { swarm, rng, crowd } = c;
    const { x, z } = at(c, between(rng, LILLIPUT.near, LILLIPUT.far), rng() * TAU);
    const i = swarm.spawnAt(x, z, 1, crowd[Math.floor(rng() * crowd.length)], c.hx, c.hz);
    if (i < 0) return;
    swarm.scale[i] *= LILLIPUT.size;
    swarm.hasten(i, LILLIPUT.pace);
  }

  heading(i: number, way: Heading): void {
    const { swarm, hx, hz } = this.c;
    if (Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) > LILLIPUT.panic) return;
    way.x = -way.x;
    way.z = -way.z;
  }

  lure(): null {
    return null;
  }
}

/** 倒轉獵場: herds that run from the hero until they are out of breath. (Their mark: how long they ran.) */
export class Hunt implements World {
  /** The ones of gold, by their uid. */
  readonly golden = new Set<number>();
  private goldAt: number = HUNT.goldEvery / 2;
  private c!: RiftContext;

  start(c: RiftContext): void {
    this.c = c;
    for (let k = 0; k < HUNT.herds; k++) this.herd(c, (k / HUNT.herds) * TAU);
  }

  update(c: RiftContext): void {
    const { swarm, hx, hz, dt, cues, score } = c;
    if (follow(c, HUNT.lost) <= HUNT.herd * (HUNT.herds - 1)) this.herd(c, c.rng() * TAU);
    if (c.t >= this.goldAt) {
      this.goldAt += HUNT.goldEvery;
      this.gild(c);
    }
    each(swarm, (i) => {
      const d = Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz);
      if (d < HUNT.reach) {
        const worth = this.golden.delete(swarm.uid[i]) ? HUNT.gold : 1;
        cues?.emit("riftCatch", swarm.x[i], swarm.z[i], worth > 1 ? 1.6 : 1, worth);
        swarm.dismiss(i);
        score(worth);
        return;
      }
      const ran = swarm.mark[i];
      if (ran < 0) swarm.mark[i] = Math.min(0, ran + dt);
      else if (d < HUNT.sees) swarm.mark[i] = ran + dt > HUNT.breath ? -HUNT.rest : ran + dt;
      else swarm.mark[i] = Math.max(0, ran - dt);
    });
  }

  private put(c: RiftContext, spot: Spot, speed: number): number {
    const { swarm, rng, crowd } = c;
    const i = swarm.spawnAt(spot.x, spot.z, 1e6, crowd[Math.floor(rng() * crowd.length)], c.hx, c.hz);
    if (i >= 0) swarm.hasten(i, (speed * between(rng, 0.92, 1.08)) / swarm.speedOf(i));
    return i;
  }

  private herd(c: RiftContext, a: number): void {
    const { rng } = c;
    const middle = at(c, between(rng, HUNT.near, HUNT.far), a);
    for (let k = 0; k < HUNT.herd; k++) {
      const b = (k / HUNT.herd) * TAU;
      this.put(c, { x: middle.x + Math.cos(b) * 1.1, z: middle.z + Math.sin(b) * 1.1 }, HUNT.speed);
    }
  }

  private gild(c: RiftContext): void {
    const i = this.put(c, at(c, HUNT.near, c.rng() * TAU), HUNT.goldSpeed);
    if (i < 0) return;
    const { swarm } = c;
    swarm.scale[i] *= HUNT.goldSize;
    this.golden.add(swarm.uid[i]);
    c.cues?.emit("riftGold", swarm.x[i], swarm.z[i]);
  }

  heading(i: number, way: Heading): void {
    const { swarm, hx, hz } = this.c;
    const near = Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) < HUNT.sees;
    // Away from the hero, each a little to its own side; out of breath, hardly; unseen, it strolls.
    const side = ((swarm.uid[i] % 7) - 3) * 0.14;
    const pace = swarm.mark[i] < 0 ? HUNT.winded : near ? 1 : 0.12;
    const { x, z } = way;
    way.x = (-x + z * side) * pace;
    way.z = (-z - x * side) * pace;
  }

  lure({ swarm, hx, hz }: RiftContext): Spot | null {
    let best: Spot | null = null;
    let least = Infinity;
    each(swarm, (i) => {
      const x = swarm.x[i];
      const z = swarm.z[i];
      const d = Math.hypot(x - hx, z - hz) * (swarm.mark[i] < 0 ? 0.6 : 1);
      const worth = this.golden.has(swarm.uid[i]) ? d / 2 : d;
      if (worth < least) {
        least = worth;
        best = { x, z };
      }
    });
    return best;
  }
}

/** 王的夢境: the master of the battlefield walks after the hero; what one is here for is his flames. */
export class Dream implements World {
  uid = 0;
  /** Blows of his that landed. */
  blows = 0;
  stolen = 0;
  readonly flames: Spot[] = [];
  /** Where he is about to step out of the dark, and when (null: nowhere). */
  landing: (Spot & { at: number }) | null = null;
  private leapAt: number = DREAM.leap;
  private strikesAt = 0;
  private lastX = 0;
  private lastZ = 0;

  start(c: RiftContext): void {
    const { swarm, hx, hz } = c;
    this.lastX = hx;
    this.lastZ = hz;
    const i = swarm.spawnAt(hx, hz - DREAM.off, 1e9, c.master, hx, hz);
    if (i < 0) return;
    swarm.invulnerable[i] = 1;
    this.uid = swarm.uid[i];
  }

  update(c: RiftContext): void {
    const { swarm, hx, hz, now, t } = c;
    while (this.flames.length < DREAM.flames) this.light(c);
    this.steal(c);
    const i = swarm.indexOf(this.uid);
    if (i < 0 || t < 0) return;
    const walks = now < this.strikesAt ? 0.05 : 1 + DREAM.anger * this.stolen;
    swarm.hasten(i, (DREAM.walk * walks) / swarm.speedOf(i));
    if (this.landing) {
      if (now >= this.landing.at) this.land(c, i);
    } else if (t >= this.leapAt) this.leap(c);
    else if (now >= this.strikesAt && Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) < DREAM.reach)
      this.blow(c, i);
    this.lastX = hx;
    this.lastZ = hz;
  }

  /** A flame somewhere about the hero, not at his feet. */
  private light(c: RiftContext): void {
    const { swarm, rng } = c;
    const i = swarm.indexOf(this.uid);
    let spot = at(c, DREAM.far, rng() * TAU);
    for (let k = 0; k < 8; k++) {
      const clear =
        (i < 0 || Math.hypot(spot.x - swarm.x[i], spot.z - swarm.z[i]) > DREAM.shy) &&
        this.flames.every((f) => Math.hypot(f.x - spot.x, f.z - spot.z) > DREAM.shy);
      if (clear) break;
      spot = at(c, between(rng, DREAM.near, DREAM.far), rng() * TAU);
    }
    this.flames.push(spot);
  }

  private steal({ hx, hz, cues, score }: RiftContext): void {
    for (let k = this.flames.length - 1; k >= 0; k--) {
      const { x, z } = this.flames[k];
      const d = Math.hypot(x - hx, z - hz);
      if (d < DREAM.hands) {
        this.stolen++;
        cues?.emit("riftFlame", x, z);
        score(1);
      } else if (d < DREAM.lost) continue;
      this.flames.splice(k, 1);
    }
  }

  /** He will stand where the hero is running to. */
  private leap(c: RiftContext): void {
    const dx = c.hx - this.lastX;
    const dz = c.hz - this.lastZ;
    const d = Math.hypot(dx, dz);
    const k = d > 1e-4 ? DREAM.ahead / d : 0;
    this.landing = { x: c.hx + dx * k, z: c.hz + dz * k, at: c.now + DREAM.warn };
    const { x, z } = this.landing;
    c.hazards.strike(c.now, DREAM.warn, 0, { shape: "circle", x, z, radius: DREAM.wide, color: 0x9a6aff });
    c.cues?.emit("riftLeap", x, z, DREAM.wide);
  }

  private land(c: RiftContext, i: number): void {
    const { x, z } = this.landing!;
    this.landing = null;
    this.leapAt = c.t + DREAM.leap;
    c.swarm.moveTo(i, x, z);
    if (Math.hypot(x - c.hx, z - c.hz) < DREAM.wide) this.blow(c, i);
  }

  /** It hurts, but nobody dies in a dream: one wakes up. */
  private blow({ swarm, hero, now, hx, hz, cues, wake }: RiftContext, i: number): void {
    this.strikesAt = now + DREAM.stands;
    swarm.act(i, ANIM.attack, DREAM.stands / 2);
    const pain = Math.min(hero.hp - 1, hero.maxHp * DREAM.blow);
    // (Whoever steps aside in time has not been touched.)
    if (pain > 0 && !hero.takeDamage(pain / (hero.hurtMul || 1), now)) return;
    this.blows++;
    cues?.emit("riftBlow", hx, hz, 1, this.blows);
    if (this.blows >= DREAM.wakes) wake();
  }

  lure({ swarm, hx, hz }: RiftContext): Spot | null {
    const i = swarm.indexOf(this.uid);
    let best: Spot | null = null;
    let least = Infinity;
    for (const f of this.flames) {
      const his = i < 0 ? 0 : Math.max(0, 6 - Math.hypot(f.x - swarm.x[i], f.z - swarm.z[i]));
      const cost = Math.hypot(f.x - hx, f.z - hz) + his * 2;
      if (cost < least) {
        least = cost;
        best = f;
      }
    }
    return best;
  }
}

export function createWorld(id: RiftId): World {
  if (id === "lilliput") return new Lilliput();
  return id === "hunt" ? new Hunt() : new Dream();
}
