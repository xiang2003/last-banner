import type { SoldierId } from "../../../content/army";
import { ROAD, TALES } from "../../../content/tales";
import { around, each, mix, Tide, type Spot, type Story, type TaleContext } from "../story";

/** A fire by the way, and who sits at it. */
export interface Camp extends Spot {
  readonly men: readonly SoldierId[];
  /** When they got up (shared clock; below 0: they still sit there). */
  upAt: number;
  /** Somebody else has found it first: they come out as the hero comes near. */
  held: boolean;
}

/** Who sits where (three of a kind make one who is worth three; with three kinds there is room for all). */
const MEN: readonly (readonly SoldierId[])[] = [
  ["footman", "footman", "archer"],
  ["archer", "priest", "archer"],
  ["footman", "archer", "priest"],
  ["footman", "footman", "priest"],
  ["archer", "archer", "footman"],
  ["priest", "footman", "archer"],
  ["footman", "priest", "archer"],
  ["footman", "archer", "priest"],
];

/** 向前: a heavy flag, a long way, and the snow behind. Whoever falls stays there. */
export class Road implements Story {
  readonly pace = ROAD.pace;
  readonly haste = ROAD.haste;
  readonly camps: Camp[] = [];
  /** Where the snow is by now (everything south of it is lost). */
  storm: number = ROAD.behind;
  score = 1;
  private readonly tide = new Tide(ROAD.rate, ROAD.most, [0.3, 0.55, 0.78]);
  private c!: TaleContext;

  /** How far it still is to the gate (0–1). */
  get bar(): number {
    return this.c ? Math.max(0, 1 + this.c.hz / ROAD.length) : 1;
  }

  get tally(): string {
    return `${this.score} 人同行`;
  }

  start(c: TaleContext): void {
    this.c = c;
    c.army.mortal = true;
    for (let k = 0; k < ROAD.fires; k++) {
      const side = (k + Math.floor(c.rng() * 1.3)) % 2 ? 1 : -1;
      this.camps.push({
        x: side * (7 + c.rng() * 4.5),
        z: (-(k + 0.8) * ROAD.length) / (ROAD.fires + 0.6),
        men: MEN[k % MEN.length],
        upAt: -1,
        held: true,
      });
    }
  }

  step(c: TaleContext): void {
    this.score = c.army.list.reduce((n, s) => n + (s.fallen ? 0 : 3 ** (s.star - 1)), 0);
    if (c.t < 0) return;
    // From the sides and from ahead; nobody comes out of the snow.
    this.tide.flow(c, () => {
      const at = around(c.rng, c.hx * 0.4, c.hz - 3, ROAD.from, -Math.PI / 2, 1.9);
      return { x: at.x, z: Math.min(at.z, this.storm - 2) };
    });
    // It follows closer and closer, and never lets one get out of its hearing.
    this.storm = Math.min(this.storm - mix(ROAD.storm, -c.hz / ROAD.length) * c.dt, c.hz + ROAD.behind + 9);
    this.camps.forEach((camp, k) => {
      if (!camp.held || Math.hypot(camp.x - c.hx, camp.z - c.hz) > ROAD.seen) return;
      camp.held = false;
      for (let n = 0; n < ROAD.guards + k; n++) {
        const { x, z } = around(c.rng, camp.x, camp.z, 2.6 + c.rng() * 2.4);
        c.send(c.cast[n % 3 === 2 ? 3 : 0], x, z);
      }
    });
    for (const camp of this.camps) {
      if (camp.upAt >= 0 || Math.hypot(camp.x - c.hx, camp.z - c.hz) > ROAD.hears) continue;
      camp.upAt = c.now;
      for (const man of camp.men) c.enlist(man, camp.x, camp.z);
      c.cues?.emit("fireJoined", camp.x, camp.z, 0, camp.men.length);
    }
    this.swallow(c);
    if (c.hz <= -ROAD.length) c.end(this.score >= TALES.banner.marks[0]);
  }

  /** What the snow has caught up with. */
  private swallow(c: TaleContext): void {
    const { swarm, army, hero } = c;
    each(swarm, (i) => {
      if (swarm.z[i] > this.storm) swarm.dismiss(i);
    });
    for (const s of army.list)
      if (s.alive && s.position.z > this.storm + 0.4) army.hurt(s, s.maxHp * 0.5 * c.dt, c.now);
    if (c.hz > this.storm) hero.takeDamage(ROAD.burns, c.now);
  }

  confine({ hero, swarm }: TaleContext): void {
    const { position } = hero;
    position.x = Math.max(-ROAD.wide, Math.min(ROAD.wide, position.x));
    position.z = Math.min(position.z, ROAD.behind - 3);
    each(swarm, (i) => {
      // (Whoever has been left behind has given up.)
      if (swarm.z[i] > position.z + 22) swarm.dismiss(i);
    });
  }

  late(c: TaleContext): void {
    c.end(false);
  }

  /** On, by way of every fire there is still time for. */
  lure(c: TaleContext): Spot | null {
    const next = this.camps.find((camp) => camp.upAt < 0 && camp.z < c.hz + 2);
    const time = this.storm - c.hz > 6;
    return next && time && next.z > c.hz - 24 ? next : { x: c.hx * 0.6, z: c.hz - 10 };
  }
}
