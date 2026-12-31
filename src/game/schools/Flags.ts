import { FLAGS } from "../../content/schools";
import type { MoveVector } from "../Input";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

export interface Flag {
  x: number;
  z: number;
  /** How long it has stood (s). */
  age: number;
}

/** A cord of light between two flags. */
export interface Cord {
  readonly a: Flag;
  readonly b: Flag;
}

/** How far (x, z) is from the cord. */
export function fromCord({ a, b }: Cord, x: number, z: number): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const along = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - dx * along, z - a.z - dz * along);
}

/** 旗陣: flags mark his way, and the cords between them cut whoever comes across. */
export class Flags implements SchoolRule {
  /** Oldest first. */
  readonly flags: Flag[] = [];
  /** One flag to the next, and the last to the first when they are near enough. */
  readonly cords: Cord[] = [];
  /** The ring is closed: whoever is in it is hit harder by everybody. */
  closed = false;
  private due: number = FLAGS.tick;

  constructor(private readonly host: SchoolHost) {}

  clear(): void {
    this.flags.length = this.cords.length = 0;
    this.closed = false;
  }

  /** Is (x, z) in the closed ring? */
  inside(x: number, z: number): boolean {
    if (!this.closed) return false;
    const { flags } = this;
    let within = false;
    for (let k = 0, j = flags.length - 1; k < flags.length; j = k++) {
      const [a, b] = [flags[k], flags[j]];
      if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) within = !within;
    }
    return within;
  }

  rallies(x: number, z: number): boolean {
    return this.flags.some((f) => Math.hypot(f.x - x, f.z - z) <= FLAGS.rally) || this.inside(x, z);
  }

  update(dt: number, move: MoveVector): void {
    const { flags, host } = this;
    host.meter.tick("trait", "banner", dt);
    for (const f of flags) f.age += dt;
    const { x, z } = host.hero.position;
    const walks = host.hero.alive && (move.x !== 0 || move.z !== 0);
    if (walks && flags.every((f) => Math.hypot(f.x - x, f.z - z) >= FLAGS.apart)) this.plant(x, z);
    this.due -= dt;
    if (this.due > 0) return;
    this.due += FLAGS.tick;
    this.cut();
  }

  private plant(x: number, z: number): void {
    const { flags, cords, host } = this;
    flags.push({ x, z, age: 0 });
    if (flags.length > FLAGS.most) flags.shift();
    cords.length = 0;
    for (let k = 1; k < flags.length; k++) {
      const [a, b] = [flags[k - 1], flags[k]];
      if (Math.hypot(a.x - b.x, a.z - b.z) <= FLAGS.cord) cords.push({ a, b });
    }
    const was = this.closed;
    const [first, last] = [flags[0], flags[flags.length - 1]];
    this.closed =
      flags.length > 2 &&
      cords.length === flags.length - 1 &&
      Math.hypot(first.x - last.x, first.z - last.z) <= FLAGS.closes;
    if (this.closed) cords.push({ a: last, b: first });
    host.cues?.emit("flagPlanted", x, z, 0, flags.length);
    if (!this.closed || was) return;
    const [cx, cz] = this.middle;
    const wide = Math.max(...flags.map((f) => Math.hypot(f.x - cx, f.z - cz)));
    host.cues?.emit("flagsClosed", cx, cz, wide);
  }

  /** The middle of the flags. */
  get middle(): [number, number] {
    const { flags } = this;
    const sum = (of: (f: Flag) => number) => flags.reduce((n, f) => n + of(f), 0) / flags.length;
    return [sum((f) => f.x), sum((f) => f.z)];
  }

  private cut(): void {
    const { cords, host } = this;
    if (cords.length === 0) return;
    const { swarm } = host;
    const until = host.now() + FLAGS.chill;
    const damage = FLAGS.damage * armed(FLAGS.perWeaponLevel, host.arms());
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const [x, z] = [swarm.x[i], swarm.z[i]];
      if (this.inside(x, z)) swarm.expose(i, until);
      const reach = FLAGS.reach + swarm.kinds[swarm.kind[i]].radius;
      if (!cords.some((cord) => fromCord(cord, x, z) <= reach)) continue;
      swarm.chill(i, until);
      blow(host, "banner", i, damage, FLAGS.big);
    }
  }
}
