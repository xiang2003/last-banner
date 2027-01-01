import { ENEMY_INDEX } from "../../../content/enemies";
import { SLEEPLESS } from "../../../content/tales";
import type { Heading } from "../../EnemySwarm";
import { Pack } from "../../Pack";
import { around, gap, TAU, Tide, type Spot, type Story, type TaleContext } from "../story";

export interface Grave extends Spot {
  /** Whose: his kind in the swarm. */
  kind: number;
  /** How far he is out (0: he lies there; 1: he is up, and it is empty). */
  open: number;
}

const { gate, near, most } = SLEEPLESS;
/** How long one stands at a grave (s), and how many that fall leave one. */
const CALLS = 0.3;
const LEAVES = 2;
/** A living enemy at one's throat costs the dead so many seconds a second. */
const HACKED = 1.6;
const THROAT = 1;
/** What a blow of theirs takes off a common enemy, and off a great one (common lives). */
const BLOW = 0.55;
/** They keep so near him without prey (m). */
const BESIDE = 2;

/** 不眠: the dead get up for him, and only they can break the gate. */
export class Sleepless implements Story {
  readonly graves: Grave[] = [];
  readonly pack = new Pack(most, {
    wake: 0.5,
    seconds: SLEEPLESS.lasts,
    sight: 7,
    reach: 0.6,
    speed: SLEEPLESS.speed,
    every: 0.65,
    apart: 0.95,
  });
  /** What is left of the gate (1: whole), and when it was last struck (shared clock). */
  gate = 1;
  struckAt = -Infinity;
  private t = 0;
  private strikes = 0;
  private fallen = 0;
  private readonly tide = new Tide(SLEEPLESS.rate, SLEEPLESS.crowd, [0.4, 0.65, 0.85]);
  private c!: TaleContext;

  get score(): number {
    return Math.ceil(Math.max(0, this.t));
  }

  get bar(): number {
    return this.gate;
  }

  get tally(): string {
    return `亡者 ${this.pack.count}　${this.score} 秒`;
  }

  /** The pack's own time. */
  get clock(): number {
    return this.t;
  }

  start(c: TaleContext): void {
    this.c = c;
    c.hero.position.z = 8;
    const dead = [ENEMY_INDEX.skeleton, ENEMY_INDEX.gravedigger];
    for (let k = 0; k < SLEEPLESS.graves; k++) {
      // (Spread like the seeds of a sunflower: no two on top of each other.)
      const r = SLEEPLESS.field * Math.sqrt((k + 0.7) / SLEEPLESS.graves);
      const a = k * 2.4 + c.rng() * 0.3;
      this.graves.push({ x: Math.cos(a) * r, z: 5 + Math.sin(a) * r * 0.72, kind: dead[k % 2], open: 0 });
    }
  }

  step(c: TaleContext): void {
    if (c.t < 0) return;
    this.t = c.t;
    // The living come from beside the gate, and out of the dark.
    this.tide.flow(c, () =>
      c.rng() < 0.5
        ? { x: (c.rng() < 0.5 ? -1 : 1) * (7 + c.rng() * 4), z: -gate + 2 }
        : around(c.rng, c.hx, c.hz, SLEEPLESS.from),
    );
    for (const grave of this.graves) this.call(c, grave);
    for (let k = this.graves.length - 1; k >= 0; k--) if (this.graves[k].open >= 1) this.graves.splice(k, 1);
    this.march(c);
  }

  private call(c: TaleContext, grave: Grave): void {
    const comes = gap(c.hx, c.hz, grave) < near && this.pack.count < most;
    grave.open = Math.max(0, grave.open + (comes ? c.dt / CALLS : -c.dt));
    if (grave.open < 1) return;
    this.pack.enter(c.swarm, grave.kind, grave.x, grave.z, c.rng() * TAU, this.t);
    c.cues?.emit("graveOpens", grave.x, grave.z, 0, grave.kind);
  }

  /** The dead: at whoever is near, or at the gate once they stand before it, or along with him. */
  private march(c: TaleContext): void {
    const { pack } = this;
    const { swarm } = c;
    const before = c.hz < -gate + SLEEPLESS.reach + 4 && Math.abs(c.hx) < 7;
    let blows = 0;
    for (let k = pack.count - 1; k >= 0; k--) {
      const a = k * 2.4;
      const r = BESIDE + 0.32 * Math.sqrt(k);
      const home = before
        ? { x: ((k % 9) - 4) * 0.95, z: -gate + 1.1 + Math.floor(k / 9) * 0.8 }
        : { x: c.hx + Math.cos(a) * r, z: c.hz + Math.sin(a) * r };
      if (pack.hunt(swarm, k, this.t, c.dt, home)) {
        const i = pack.target(k);
        swarm.sourceKind = "risen";
        swarm.source = "lich";
        swarm.damage(i, c.hp * BLOW, pack.x[k], pack.z[k]);
        swarm.sourceKind = "weapon";
        swarm.source = "";
      }
      if (Math.hypot(pack.x[k], pack.z[k] + gate) < SLEEPLESS.reach) blows++;
      let held = 0;
      swarm.forEachAliveInRadius(pack.x[k], pack.z[k], THROAT, () => held++);
      pack.until[k] -= Math.min(3, held) * HACKED * c.dt;
      if (this.t < pack.until[k]) continue;
      // He lies down where he stands, and can be called again.
      this.graves.push({ x: pack.x[k], z: pack.z[k], kind: pack.kind[k], open: -1.5 });
      pack.leave(k);
    }
    this.strikes += (blows * c.dt) / SLEEPLESS.strikes;
    if (this.strikes < 1) return;
    const n = Math.floor(this.strikes);
    this.strikes -= n;
    this.gate = Math.max(0, this.gate - n / SLEEPLESS.life);
    if (c.now - this.struckAt > 0.22) {
      this.struckAt = c.now;
      c.cues?.emit("gateStruck", (c.rng() - 0.5) * 4, -gate, 0, this.gate);
    }
    if (this.gate > 0) return;
    c.cues?.emit("gateFalls", 0, -gate);
    c.end(true);
  }

  /** Those near the dead turn on them. */
  heading(i: number, way: Heading): void {
    const { swarm } = this.c;
    const { pack } = this;
    for (let k = i % 3; k < pack.count; k += 3) {
      const dx = pack.x[k] - swarm.x[i];
      const dz = pack.z[k] - swarm.z[i];
      const d = Math.hypot(dx, dz);
      if (d > 4 || d < 0.01) continue;
      way.x = dx / d;
      way.z = dz / d;
      return;
    }
  }

  /** Every other one of the living that falls will get up as well. */
  fell(x: number, z: number, kind: number): void {
    if (++this.fallen % LEAVES > 0 || this.graves.length >= 60) return;
    this.graves.push({ x, z, kind, open: -0.6 });
  }

  confine({ hero, swarm }: TaleContext): void {
    const { position } = hero;
    position.z = Math.max(-gate + 1.6, Math.min(22, position.z));
    position.x = Math.max(-21, Math.min(21, position.x));
    for (let i = 0; i < swarm.count; i++)
      if (swarm.isAlive(i) && swarm.z[i] < -gate + 0.6) swarm.moveTo(i, swarm.x[i], -gate + 0.6);
  }

  late(c: TaleContext): void {
    c.end(false);
  }

  /** From grave to grave, and with enough of them to the gate. */
  lure(c: TaleContext): Spot | null {
    const enough = this.pack.count >= 22 || (c.hz < -gate + 7 && this.pack.count > 8);
    if (enough) return { x: 0, z: -gate + 4 };
    const asleep = this.graves.filter(({ open }) => open >= 0);
    const [next] = asleep.toSorted((a, b) => gap(c.hx, c.hz, a) - gap(c.hx, c.hz, b));
    return next ?? null;
  }
}
