import { PUPPETS, RIFT } from "../../content/rifts";
import type { Heading } from "../EnemySwarm";
import { between, each, type RiftContext, type Spot, type World } from "./world";

/** A lantern on its string: where it hangs, and when it was last knocked alight (seconds in there; -1: never). */
export interface Lantern {
  x: number;
  y: number;
  litAt: number;
}

/** What the hero landed on last: when (shared clock), where, and how many in a row it was. */
interface Landing extends Spot {
  at: number;
  y: number;
  row: number;
}

/**
 * 皮影戲: the world is a lit cloth seen from the side, and everybody on it a puppet. Processions pass both
 * ways along one line; the hero runs along it, hops, and is thrown up again by every head it lands on and
 * every lantern it knocks. The longer it stays off the boards, the more each of them counts. (Whoever plays
 * pushes the stick up to hop and down to drop: what moves the hero up and down the field elsewhere.)
 */
export class Puppets implements World {
  /** It leaps over them: nobody makes way for it. */
  readonly body = 0;
  /** The line they walk on; the hero's height above it (m), and how fast it rises (m/s). */
  z = 0;
  y = 0;
  private vy = 0;
  /** Heads and lanterns in a row since the hero last stood on the boards, and the longest row. */
  row = 0;
  best = 0;
  /** Seconds in there (below 0: the curtain is still going up). */
  t: number = -RIFT.overture;
  readonly lanterns: Lantern[] = [];
  landed: Landing = { at: -1, x: 0, y: 0, z: 0, row: 0 };
  /** Knocked over: which way it flies (0: on its own feet), and until when nobody can do so again. */
  private thrown = 0;
  private spared = 0;
  private x = 0;
  /** The next procession: when, and from which side. */
  private nextAt = 0;
  private side = 1;
  /** Lanterns hang in every stretch of the line from here to there. */
  private from = 0;
  private to = 0;
  private pressed = false;
  /** The bot's aim: how far beside the next head it will come down (m). */
  private off = 0;
  private c!: RiftContext;

  start(c: RiftContext): void {
    this.c = c;
    this.x = c.hx;
    this.z = c.hz;
    c.swarm.girth = PUPPETS.girth;
    this.from = this.to = Math.round(c.hx / PUPPETS.lantern.every);
    this.hang(c);
    for (const dir of [1, -1]) this.send(c, dir, PUPPETS.near);
    this.nextAt = PUPPETS.every;
  }

  /** The hero's one button in there. */
  press(): void {
    this.pressed = true;
  }

  update(c: RiftContext): void {
    this.t = c.t;
    this.walk(c);
    this.march(c);
    this.hang(c);
    if (c.t < 0) return;
    if (this.y > 0 || this.vy > 0) this.touch(c);
    else this.stumble(c);
  }

  /** The hero on its line: across as the stick says, up when it is pushed up, down faster when pulled down. */
  private walk({ hero, dt, cues, t }: RiftContext): void {
    const { position } = hero;
    const dx = position.x - this.x;
    const dz = position.z - this.z;
    const step = Math.hypot(dx, dz);
    const lifts = this.pressed || dz < -PUPPETS.slant * step;
    const drops = dz > PUPPETS.slant * step;
    this.pressed = false;
    if (this.thrown) this.x += this.thrown * PUPPETS.thrown * dt;
    // (Aslant it runs no slower than straight on.)
    else if (Math.abs(dx) > PUPPETS.slack * step) this.x += Math.sign(dx) * step;
    if (this.y === 0 && this.vy === 0) {
      if (lifts && t >= 0 && !this.thrown) {
        this.vy = PUPPETS.hop;
        cues?.emit("riftSpring", this.x, this.z);
      }
    } else {
      let pull: number = PUPPETS.fall;
      if (drops && !this.thrown) pull *= PUPPETS.dives;
      else if (lifts && this.vy > 0) pull *= PUPPETS.floats;
      this.vy -= pull * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) this.land();
    }
    position.x = this.x;
    position.z = this.z;
    this.c.hx = this.x;
    this.c.hz = this.z;
  }

  /** On the boards again: the row is over. */
  private land(): void {
    this.y = this.vy = this.row = this.thrown = 0;
  }

  /** How high the head of puppet `i` is (m). */
  headOf(i: number): number {
    const { swarm } = this.c;
    const { radius } = swarm.kinds[swarm.kind[i]];
    return (PUPPETS.head + radius) * (swarm.scale[i] / swarm.kinds[swarm.kind[i]].scale);
  }

  /** In the air: a lantern in reach, or a head under the hero's feet. */
  private touch(c: RiftContext): void {
    const { swarm } = c;
    if (this.thrown) return;
    const lantern = this.lanterns.find(
      ({ x, y, litAt }) =>
        litAt < 0 &&
        Math.abs(x - this.x) < PUPPETS.lantern.wide &&
        Math.abs(y - this.y - PUPPETS.lantern.waist) < PUPPETS.lantern.tall,
    );
    if (lantern) {
      lantern.litAt = c.t;
      this.bounce(c, lantern.y, "riftLantern");
      return;
    }
    if (this.vy >= 0) return;
    let under = -1;
    let least = Infinity;
    each(swarm, (i) => {
      const beside = Math.abs(swarm.x[i] - this.x);
      const above = this.y - this.headOf(i);
      const wide = swarm.kinds[swarm.kind[i]].radius + PUPPETS.foot;
      if (beside > wide || beside > least || above > 0.05 || above < -PUPPETS.sinks) return;
      least = beside;
      under = i;
    });
    if (under < 0) return;
    this.y = this.headOf(under);
    swarm.damage(under, 1e9, this.x, this.z);
    this.bounce(c, this.y, "riftHead");
  }

  private bounce({ now, cues, rng, score }: RiftContext, y: number, cue: "riftHead" | "riftLantern"): void {
    this.vy = PUPPETS.bounce;
    this.row++;
    this.best = Math.max(this.best, this.row);
    this.landed = { at: now, x: this.x, y, z: this.z, row: this.row };
    this.off = between(rng, -PUPPETS.misses, PUPPETS.misses);
    score(Math.min(PUPPETS.most, this.row));
    cues?.emit(cue, this.x, this.z, y, this.row);
    if (PUPPETS.cheers.includes(this.row)) cues?.emit("riftCheer", this.x, this.z, y, this.row);
  }

  /** On the boards: whoever walks into the hero knocks it over. */
  private stumble({ swarm, now, cues }: RiftContext): void {
    if (now < this.spared) return;
    let by = 0;
    each(swarm, (i) => {
      const dx = this.x - swarm.x[i];
      if (Math.abs(dx) < swarm.kinds[swarm.kind[i]].radius + PUPPETS.elbow) by = dx < 0 ? -1 : 1;
    });
    if (by === 0) return;
    this.thrown = by;
    this.vy = PUPPETS.trips;
    this.spared = now + PUPPETS.spares;
    cues?.emit("riftCaught", this.x, this.z);
  }

  /** The processions go on, each on its own side of the line; whoever has gone by is gone. */
  private march(c: RiftContext): void {
    const { swarm } = c;
    let alive = 0;
    each(swarm, (i) => {
      if (Math.abs(swarm.x[i] - this.x) > PUPPETS.gone) swarm.dismiss(i);
      else {
        alive++;
        swarm.z[i] = this.z + swarm.mark[i] * PUPPETS.lane;
      }
    });
    if (c.t < this.nextAt || alive > PUPPETS.crowd) return;
    this.nextAt = c.t + PUPPETS.every;
    this.side = -this.side;
    this.send(c, this.side, PUPPETS.edge);
  }

  /** A procession that walks `dir`, its first puppet `off` metres away; now and then a tall one leads it. */
  private send({ swarm, rng, crowd }: RiftContext, dir: number, off: number): void {
    const [few, many] = PUPPETS.troupe;
    const kind = crowd[Math.floor(rng() * crowd.length)];
    const n = few + Math.floor(rng() * (many - few + 1));
    for (let k = 0; k < n; k++) {
      const x = this.x - dir * (off + k * PUPPETS.apart);
      const i = swarm.spawnAt(x, this.z + dir * PUPPETS.lane, 1, kind, x + dir, this.z);
      if (i < 0) return;
      swarm.mark[i] = dir;
      if (k === 0) swarm.scale[i] *= PUPPETS.leads;
      swarm.hasten(i, PUPPETS.pace / swarm.speedOf(i));
    }
  }

  /** A lantern in every stretch of the line that comes into sight; those knocked alight burn out and are hung anew. */
  private hang({ rng, t }: RiftContext): void {
    const { every, near, high, low, burns } = PUPPETS.lantern;
    const here = this.x / every;
    while (this.to < here + near) this.string(++this.to, rng);
    while (this.from > here - near) this.string(this.from--, rng);
    for (const lantern of this.lanterns)
      if (lantern.litAt >= 0 && t > lantern.litAt + burns) {
        lantern.litAt = -1;
        lantern.y = between(rng, low, high + low);
      }
  }

  private string(place: number, rng: () => number): void {
    const { every, low, high } = PUPPETS.lantern;
    this.lanterns.push({
      x: (place + between(rng, -0.25, 0.25)) * every,
      y: between(rng, low, high + low),
      litAt: -1,
    });
  }

  heading(i: number, way: Heading): void {
    way.x = this.c.swarm.mark[i];
    way.z = 0;
  }

  /** The way a player would push the stick: at the next head, and up to get off the boards. */
  lure({ swarm, hero }: RiftContext): Spot {
    const { x, z, y, vy } = this;
    const run = hero.speed * hero.speedMul;
    /** Seconds until it is as low as a head again. */
    const falls =
      y > 0 ? (vy + Math.sqrt(Math.max(0, vy * vy + 2 * PUPPETS.fall * (y - 1.6)))) / PUPPETS.fall : 0;
    let goal = 0;
    let least = Infinity;
    each(swarm, (i) => {
      const dx = swarm.x[i] + swarm.mark[i] * PUPPETS.pace * falls - x;
      if (Math.abs(dx) < Math.abs(least)) {
        least = dx;
        goal = dx;
      }
    });
    if (y > 0) {
      const way = goal + this.off;
      if (Math.abs(way) < 0.15) return { x, z };
      // Out of reach: hold it up and hope.
      return { x: x + Math.sign(way), z: Math.abs(way) > run * falls + 1 ? z - 1 : z };
    }
    if (Math.abs(goal) > PUPPETS.springs) return { x: x + Math.sign(goal), z };
    return { x: x + Math.sign(goal) * (Math.abs(goal) < 1 ? 0.2 : 1), z: z - 1 };
  }
}
