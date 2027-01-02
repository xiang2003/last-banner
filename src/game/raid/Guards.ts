import { SEATS } from "../../content/campGround";
import { HERO_IDS, type HeroId } from "../../content/heroes";
import { RAID } from "../../content/raid";
import { turnToward, yawToward } from "../angles";
import type { Blockers } from "../EnemySwarm";
import type { Guest } from "../Hazards";
import { carryTo } from "../squeeze";
import { GUARD_WAYS, type GuardWay } from "./arts";
import { FIRE } from "./night";
import type { Place } from "./Place";

const { guard: G } = RAID;
/** Nobody does what they are known for to fewer than these. */
const ENOUGH = 3;
/** They turn so fast (per second). */
const TURNS = 12;
/** So far apart they keep (m). */
const APART = 0.9;
/** So long the swing of a blow and of an art is seen (s). */
export const SWING = { hit: 0.45, art: 0.9 } as const;

/** One of the heroes from the fire. */
export class Guard implements Guest {
  x: number;
  z: number;
  yaw = 0;
  /** How well they are (0–1). */
  hp = 1;
  /** Where they are needed (a place, or the fire; −1: nowhere). */
  post = -1;
  /** When they get up again (0: they stand). */
  upAt = 0;
  /** When they last struck, and did their art (shared clock). */
  hitAt = -Infinity;
  artAt = -Infinity;
  struckAt = -Infinity;
  moving = false;
  readonly radius = G.body;
  readonly way: GuardWay;
  readonly stood: { x: number; z: number };
  nextHit = 0;
  nextArt: number;
  /** Which of those who stand in the way they are this step (−1: they lie). */
  body = -1;

  constructor(
    readonly id: HeroId,
    readonly seat: { readonly x: number; readonly z: number },
    now: number,
    /** What a blow of so much takes off them. */
    private readonly share: (amount: number) => number,
  ) {
    this.x = seat.x;
    this.z = seat.z;
    this.stood = { x: this.x, z: this.z };
    this.way = GUARD_WAYS[id];
    // (Not all of them at once.)
    this.nextArt = now + 4 + (HERO_IDS.indexOf(id) % 5) * 1.3;
  }

  get up(): boolean {
    return this.upAt === 0;
  }

  get stands(): boolean {
    return this.up;
  }

  hurt(amount: number): void {
    this.hp = Math.max(0, this.hp - this.share(amount));
  }
}

/** What the guards see of the night, and do in it. */
export interface GuardsHost {
  readonly now: number;
  /** What is to be kept, and the fire last. */
  readonly places: readonly Place[];
  nearest(x: number, z: number, reach: number): number;
  at(i: number): { x: number; z: number };
  many(x: number, z: number, reach: number): number;
  hit(guard: Guard, i: number): void;
  art(guard: Guard, x: number, z: number): void;
  fell(guard: Guard): void;
  rose(guard: Guard): void;
}

/** The heroes round the fire: each goes where most of them are and fewest of ours, and comes back to the fire. */
export class Guards {
  readonly list: Guard[] = [];
  /** What each of them is worth. */
  worth = 1;
  private thinkAt = 0;
  private now = 0;

  /** How much of the time `guard` has to lie there is left (0–1). */
  waits({ upAt }: Guard): number {
    return upAt === 0 ? 0 : Math.max(0, Math.min(1, (upAt - this.now) / G.down));
  }

  reset(ids: readonly HeroId[], now: number, share: (amount: number) => number): void {
    this.list.length = 0;
    ids.slice(0, SEATS.length).forEach((id, k) => this.list.push(new Guard(id, SEATS[k], now, share)));
    this.worth = this.list.length > 0 ? G.worth(this.list.length) : 1;
    this.thinkAt = 0;
  }

  update(dt: number, host: GuardsHost): void {
    const { now } = host;
    this.now = now;
    for (const g of this.list) this.fares(g, host);
    if (now >= this.thinkAt) {
      this.thinkAt = now + G.thinks;
      this.assign(host);
    }
    for (const g of this.list) if (g.up) this.step(g, dt, host);
    this.spread();
  }

  /** Down with them, or up again. */
  private fares(g: Guard, host: GuardsHost): void {
    if (g.up && g.hp <= 0) {
      g.upAt = host.now + G.down;
      g.moving = false;
      host.fell(g);
    } else if (!g.up && host.now >= g.upAt) {
      g.upAt = 0;
      g.hp = G.up;
      host.rose(g);
    }
  }

  /** Where there are most of them for each of ours, somebody goes; whoever is nearest goes first. */
  private assign({ places }: GuardsHost): void {
    const need = places.map((p) => (p.stands ? p.round : 0));
    const free = new Set(this.list.filter((g) => g.up));
    for (const g of this.list) g.post = -1;
    while (free.size > 0) {
      const most = Math.max(...need);
      if (most < 1) return;
      const post = need.indexOf(most);
      const { x, z } = places[post];
      let best: Guard | null = null;
      for (const g of free)
        if (!best || Math.hypot(g.x - x, g.z - z) < Math.hypot(best.x - x, best.z - z)) best = g;
      best!.post = post;
      free.delete(best!);
      // (One of them is enough for a handful.)
      need[post] = most > 5 ? most * 0.45 : 0;
    }
  }

  private step(g: Guard, dt: number, host: GuardsHost): void {
    const { now } = host;
    g.moving = false;
    const place = g.post >= 0 ? host.places[g.post] : g.seat;
    const away = Math.hypot(g.x - place.x, g.z - place.z);
    // (Whoever is on the way is dealt with first, but nobody is run after.)
    const i = host.nearest(g.x, g.z, away < G.strays ? G.strays : g.way.reach);
    const foe = i >= 0 ? host.at(i) : null;
    if (!foe) g.hp = Math.min(1, g.hp + G.mends * dt);
    const reach = g.way.reach + 0.3;
    if (foe && Math.hypot(foe.x - g.x, foe.z - g.z) <= reach) {
      this.face(g, foe.x, foe.z, dt);
      const there = g.way.reach > 2 ? foe : g;
      if (now >= g.nextArt && host.many(there.x, there.z, g.way.wide) >= ENOUGH) {
        g.nextArt = now + g.way.every;
        g.artAt = now;
        host.art(g, there.x, there.z);
      } else if (now >= g.nextHit && now - g.artAt > SWING.art) {
        g.nextHit = now + g.way.beat;
        g.hitAt = now;
        host.hit(g, i);
      }
      return;
    }
    const to = foe ?? place;
    const near = foe ? reach - 0.15 : g.post === FIRE ? 2 : g.post >= 0 ? 1.1 : 0.08;
    const dx = to.x - g.x;
    const dz = to.z - g.z;
    const d = Math.hypot(dx, dz);
    if (d <= near) {
      if (g.post < 0) this.face(g, 0, 0, dt);
      return;
    }
    // (Round the fire, and not through it.)
    const r = Math.hypot(g.x, g.z);
    const inward = r > 1e-3 && r < RAID.fire.body + 0.7 ? Math.max(0, -(g.x * dx + g.z * dz) / (r * d)) : 0;
    const go = Math.min(d - near, G.speed * dt);
    g.x += ((dx / d) * (1 - inward) + (-g.z / (r || 1)) * inward) * go;
    g.z += ((dz / d) * (1 - inward) + (g.x / (r || 1)) * inward) * go;
    g.moving = true;
    this.face(g, to.x, to.z, dt);
  }

  /** They do not stand in one another. */
  private spread(): void {
    for (const [k, a] of this.list.entries())
      for (const b of this.list.slice(k + 1)) {
        if (!a.up || !b.up) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d >= APART || d < 1e-4) continue;
        const push = (APART - d) * 0.1;
        a.x -= (dx / d) * push;
        a.z -= (dz / d) * push;
        b.x += (dx / d) * push;
        b.z += (dz / d) * push;
      }
  }

  private face(g: Guard, x: number, z: number, dt: number): void {
    const dx = x - g.x;
    const dz = z - g.z;
    if (dx * dx + dz * dz > 1e-6) g.yaw = turnToward(g.yaw, yawToward(dx, dz), Math.min(1, TURNS * dt));
  }

  /** They stand in the way of the enemy, as the soldiers do. */
  stand(b: Blockers): void {
    for (const g of this.list) {
      g.body = g.up && b.count < b.bodies.length ? b.count++ : -1;
      if (g.body < 0) continue;
      const body = b.bodies[g.body];
      carryTo(body, g.x, g.z, g.stood.x, g.stood.z);
      body.radius = G.body;
      body.weight = 1;
    }
  }

  /** What those who touch them have done. */
  suffer(b: Blockers, dt: number): void {
    for (const g of this.list) {
      if (g.body >= 0) {
        g.x += b.bodies[g.body].backX;
        g.z += b.bodies[g.body].backZ;
        const pressure = b.pressure[g.body] * Math.min(1, G.attackers / Math.max(1, b.touching[g.body]));
        if (pressure > 0) g.hurt(pressure * dt);
      }
      g.stood.x = g.x;
      g.stood.z = g.z;
    }
  }
}
