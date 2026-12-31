import { STITCHED } from "../../content/schools";
import { turnToward, yawToward } from "../angles";
import type { Heading } from "../EnemySwarm";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

export interface Monster {
  x: number;
  z: number;
  yaw: number;
  /** In whose shape it is (the swarm's kind), of how many parts, and what they were. */
  kind: number;
  parts: number;
  readonly sewn: number[];
  /** How long it holds yet (s), and how long ago it rose, grew and struck. */
  holds: number;
  age: number;
  grown: number;
  struck: number;
}

/** So many parts one can see on it. */
export const SEWN = 9;
/** How it comes round (share a second), and how long it takes to get up (s). */
const TURNS = 9;
const RISES = 0.7;
/** A great one who falls is as many parts. */
const GREAT = 4;
/** It waits this far beside him (m). */
const BESIDE = 2.2;

/** 縫屍: the fallen are sewn into one creature that fights for him and grows, until it bursts. */
export class Stitched implements SchoolRule {
  monster: Monster | null = null;
  /** The largest there was in this run (parts). */
  largest = 0;
  /** The shape of whoever fell last (the swarm's kind; -1: nobody yet): it will be in that one. */
  last = -1;
  private fallen = 0;
  private floorAt = 0;
  private held = 0;
  private readonly found = new Int32Array(1);

  constructor(private readonly host: SchoolHost) {}

  clear(): void {
    this.monster = null;
    this.fallen = 0;
    this.host.swarm.lure = undefined;
  }

  /** How large it is, among those of its shape. */
  static size({ parts }: Monster): number {
    return STITCHED.size + STITCHED.grows * parts;
  }

  fell(x: number, z: number, i = -1): void {
    const { hero, swarm } = this.host;
    if (Math.hypot(x - hero.position.x, z - hero.position.z) > STITCHED.near) return;
    const common = i < 0 || swarm.common(i);
    this.fallen += common ? 1 : GREAT;
    if (i >= 0 && common) this.last = swarm.kind[i];
  }

  update(dt: number): void {
    const { host } = this;
    host.meter.tick("trait", "lich", dt);
    if (host.floor()) this.dig(dt);
    if (!this.monster && this.fallen >= STITCHED.first && this.last >= 0) this.rise();
    const { monster } = this;
    if (!monster) return;
    monster.age += dt;
    monster.grown += dt;
    monster.struck += dt;
    while (this.fallen >= STITCHED.every && monster.parts < STITCHED.parts) this.sew(monster);
    monster.holds -= dt * (1 + STITCHED.wear * this.held);
    this.held = 0;
    if (monster.holds <= 0) return this.burst(monster);
    if (monster.age >= RISES) this.hunt(monster, dt);
  }

  /** Where nobody falls but bosses, the floor is full of bones. */
  private dig(dt: number): void {
    if (this.last < 0) this.last = this.host.bones();
    if ((this.floorAt += dt) < STITCHED.floor) return;
    this.floorAt = 0;
    this.fallen++;
  }

  private rise(): void {
    const { hero, swarm, cues } = this.host;
    const { x, z } = hero.position;
    const yaw = hero.object.rotation.y;
    const at = { x: x - Math.sin(yaw) * BESIDE, z: z - Math.cos(yaw) * BESIDE };
    this.fallen = 0;
    this.monster = {
      ...at,
      yaw,
      kind: this.last,
      parts: 0,
      sewn: [],
      holds: STITCHED.holds,
      age: 0,
      grown: 0,
      struck: Infinity,
    };
    swarm.lure = this.lure;
    cues?.emit("stitchedRises", at.x, at.z, 2);
  }

  private sew(monster: Monster): void {
    this.fallen -= STITCHED.every;
    monster.parts++;
    monster.grown = 0;
    monster.holds += STITCHED.longer;
    this.largest = Math.max(this.largest, monster.parts);
    monster.sewn.push(this.last);
    if (monster.sewn.length > SEWN) monster.sewn.shift();
    this.host.cues?.emit("stitchedGrows", monster.x, monster.z, Stitched.size(monster), monster.parts);
  }

  /** On to whoever is nearest, or back to its master. */
  private hunt(monster: Monster, dt: number): void {
    const { host, found } = this;
    const { hero, swarm } = host;
    const { x: hx, z: hz } = hero.position;
    const size = Stitched.size(monster);
    const far = Math.hypot(monster.x - hx, monster.z - hz);
    const sees =
      far < STITCHED.leash && swarm.nearestAlive(monster.x, monster.z, 1, STITCHED.sight, found) > 0;
    const [tx, tz] = sees ? [swarm.x[found[0]], swarm.z[found[0]]] : [hx, hz];
    const [dx, dz] = [tx - monster.x, tz - monster.z];
    const d = Math.hypot(dx, dz) || 1;
    const reach = sees ? 0.55 * size + swarm.kinds[swarm.kind[found[0]]].radius : BESIDE;
    if (d > reach) {
      // (Left behind, it runs.)
      const step = Math.min(d - reach, STITCHED.speed * (far > STITCHED.leash ? 2 : 1) * dt);
      monster.x += (dx / d) * step;
      monster.z += (dz / d) * step;
    }
    monster.yaw = turnToward(monster.yaw, yawToward(dx, dz), Math.min(1, TURNS * dt));
    if (sees && d <= reach + 0.4 && monster.struck >= STITCHED.pace)
      this.strike(monster, dx / d, dz / d, size);
  }

  private strike(monster: Monster, wx: number, wz: number, size: number): void {
    const { host } = this;
    monster.struck = 0;
    const [x, z] = [monster.x + wx * 0.6 * size, monster.z + wz * 0.6 * size];
    const r = STITCHED.sweep + 0.35 * (size - STITCHED.size);
    const each = this.might(STITCHED.damage + STITCHED.each * monster.parts);
    host.swarm.forEachAliveInRadius(x, z, r, (i) => {
      host.swarm.shove(i, monster.x, monster.z, STITCHED.shove);
      blow(host, "lich", i, each, STITCHED.big);
    });
    host.cues?.emit("stitchedStrikes", x, z, r, Math.atan2(wz, wx));
  }

  private burst(monster: Monster): void {
    const { host } = this;
    const { x, z, parts } = monster;
    const { radius, damage, shove } = STITCHED.burst;
    const r = radius + 0.05 * parts;
    const each = this.might(damage + STITCHED.each * 1.5 * parts);
    this.clear();
    host.swarm.forEachAliveInRadius(x, z, r, (i) => {
      host.swarm.shove(i, x, z, shove);
      blow(host, "lich", i, each, STITCHED.big);
    });
    host.cues?.emit("stitchedBursts", x, z, r, parts);
  }

  private might(times: number): number {
    return times * armed(STITCHED.perWeaponLevel, this.host.arms());
  }

  /** Whoever is near it turns on it instead of on him, and wears it down. */
  private readonly lure = (i: number, way: Heading): void => {
    const { monster } = this;
    if (!monster) return;
    const { x, z } = this.host.swarm;
    const [dx, dz] = [monster.x - x[i], monster.z - z[i]];
    const d = Math.hypot(dx, dz);
    const more = 0.4 * (Stitched.size(monster) - STITCHED.size);
    if (d > STITCHED.lure + more) return;
    const holds = d < STITCHED.grip + more;
    if (holds) this.held++;
    const close = d < 0.7 + more;
    way.x = close ? 0 : dx / d;
    way.z = close ? 0 : dz / d;
  };
}
