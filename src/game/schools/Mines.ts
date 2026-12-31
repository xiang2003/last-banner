import { MINES } from "../../content/schools";
import type { MoveVector } from "../Input";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

export interface Mine {
  x: number;
  z: number;
  /** How long it has lain there (s). */
  age: number;
  /** Seconds until it goes off (Infinity: until somebody steps on it), and which of a chain it is. */
  fuse: number;
  link: number;
}

/** 佈雷: her way is lined with mines, and one sets off the next. */
export class Mines implements SchoolRule {
  /** Oldest first. */
  readonly mines: Mine[] = [];
  /** The longest chain of this run. */
  longest = 0;
  private walked = 0;

  constructor(private readonly host: SchoolHost) {}

  get most(): number {
    return this.host.level() >= MINES.from ? MINES.more : MINES.most;
  }

  clear(): void {
    this.mines.length = 0;
    this.walked = 0;
  }

  update(dt: number, move: MoveVector): void {
    const { host, mines } = this;
    const { swarm } = host;
    host.meter.tick("trait", "sapper", dt);
    if (move.x !== 0 || move.z !== 0) this.walked += dt;
    if (this.walked >= MINES.every) this.lay();
    for (const mine of mines) {
      mine.age += dt;
      mine.fuse -= dt;
      if (mine.fuse !== Infinity || mine.age < MINES.arms) continue;
      for (let i = 0; i < swarm.count; i++) {
        if (!swarm.isAlive(i) || Math.hypot(swarm.x[i] - mine.x, swarm.z[i] - mine.z) > MINES.hears) continue;
        mine.fuse = 0;
        break;
      }
    }
    // (One by one: a blast lights the ones beside it.)
    for (
      let k = mines.findIndex(({ fuse }) => fuse <= 0);
      k >= 0;
      k = mines.findIndex(({ fuse }) => fuse <= 0)
    )
      this.blast(mines.splice(k, 1)[0]);
    while (mines.length > 0 && mines[0].age > MINES.lasts) mines.shift();
  }

  private lay(): void {
    const { mines, host } = this;
    const { x, z } = host.hero.position;
    if (mines.some((m) => Math.hypot(m.x - x, m.z - z) < MINES.apart)) return;
    this.walked = 0;
    mines.push({ x, z, age: 0, fuse: Infinity, link: 1 });
    // (One too many: the oldest goes off, wherever it lies.)
    if (mines.length > this.most) mines[0].fuse = 0;
    host.cues?.emit("mineLaid", x, z);
  }

  private blast({ x, z, link }: Mine): void {
    const { host, mines } = this;
    const { after, mul, most } = MINES.chain;
    this.longest = Math.max(this.longest, link);
    const damage = MINES.damage * mul ** Math.min(most, link - 1) * armed(MINES.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, MINES.radius, (i) => blow(host, "sapper", i, damage, MINES.big));
    for (const m of mines) {
      if (m.fuse !== Infinity || Math.hypot(m.x - x, m.z - z) > MINES.radius) continue;
      m.fuse = after;
      m.link = link + 1;
    }
    host.cues?.emit("mineBlast", x, z, MINES.radius, link);
  }
}
