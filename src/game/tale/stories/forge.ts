import { FORGE } from "../../../content/tales";
import type { Heading } from "../../EnemySwarm";
import { around, each, gap, mix, Tide, toward, type Spot, type Story, type TaleContext } from "../story";

/** One out of every so many goes for the fire, with a bucket. */
const BUCKETS = 3;
const SPLASH = 1.9;
/** The hearth is so wide: nobody walks through it (m). */
const HEARTH = 1.25;

/** 爐火: whoever falls leaves coal; the coal keeps the fire, and the fire makes the axe. */
export class Forge implements Story {
  /** What lies about. */
  readonly coal: Spot[] = [];
  /** In the hero's arms, and on the way from there into the fire (how many seconds ago each was thrown). */
  carried = 0;
  readonly thrown: { x: number; z: number; at: number }[] = [];
  heat: number = FORGE.start;
  /** Blows struck, and when the last one was (shared clock). */
  score = 0;
  blowAt = -Infinity;
  private throwAt = 0;
  private readonly tide = new Tide(FORGE.rate, FORGE.most, [0.3, 0.55, 0.75, 0.9]);
  private c!: TaleContext;

  get bar(): number {
    return this.heat / 100;
  }

  get pace(): number {
    return 1 - this.carried * FORGE.heavy;
  }

  get tally(): string {
    return `${this.score}/${FORGE.pieces} 鎚`;
  }

  start(c: TaleContext): void {
    this.c = c;
    c.hero.position.z = 3.4;
    for (let k = 0; k < 7; k++) this.coal.push(around(c.rng, 0, 0, 4 + c.rng() * 3.5));
  }

  step(c: TaleContext): void {
    if (c.t < 0) return;
    this.tide.flow(c, () => around(c.rng, c.hx * 0.6, c.hz * 0.6, FORGE.from));
    this.gather(c);
    this.feed(c);
    this.heat -= mix(FORGE.cools, c.u) * c.dt;
    each(c.swarm, (i) => {
      if (!this.carriesWater(c.swarm.uid[i]) || Math.hypot(c.swarm.x[i], c.swarm.z[i]) > SPLASH) return;
      this.heat -= FORGE.douse;
      c.cues?.emit("forgeDoused", c.swarm.x[i], c.swarm.z[i]);
      c.swarm.dismiss(i);
    });
    if (this.heat >= 100) this.strike(c);
    else if (this.heat <= 0) this.cold(c);
  }

  private gather(c: TaleContext): void {
    for (let k = this.coal.length - 1; k >= 0 && this.carried < FORGE.carry; k--) {
      if (gap(c.hx, c.hz, this.coal[k]) > FORGE.pick) continue;
      this.coal.splice(k, 1);
      this.carried++;
      c.cues?.emit("coalPicked", c.hx, c.hz, 0, this.carried);
    }
  }

  private feed(c: TaleContext): void {
    while (this.thrown.length > 0 && c.now - this.thrown[0].at > 0.4) this.thrown.shift();
    if (this.carried === 0 || c.now < this.throwAt || Math.hypot(c.hx, c.hz) > FORGE.near) return;
    this.throwAt = c.now + FORGE.throws;
    this.carried--;
    this.thrown.push({ x: c.hx, z: c.hz, at: c.now });
    this.heat += FORGE.coal;
    c.cues?.emit("coalThrown", c.hx, c.hz, 0, this.heat);
  }

  /** The fire is at its height: the hammer falls, and the field feels it. */
  private strike(c: TaleContext): void {
    this.score++;
    this.heat = FORGE.left;
    this.blowAt = c.now;
    c.cues?.emit("forgeBlow", 0, 0, 0, this.score);
    c.blast(0, 0, FORGE.blow, FORGE.might);
    if (this.score >= FORGE.pieces) c.end(true);
  }

  private cold(c: TaleContext): void {
    this.heat = FORGE.left;
    this.score = Math.max(0, this.score - 1);
    c.cues?.emit("forgeCold", 0, 0);
    c.say(this.score > 0 ? "爐火熄了！上一鎚白打了" : "爐火熄了！快送煤");
  }

  private carriesWater(uid: number): boolean {
    return uid % BUCKETS === 0;
  }

  heading(i: number, way: Heading): void {
    const { swarm } = this.c;
    if (this.carriesWater(swarm.uid[i])) toward(swarm, i, { x: 0, z: 0 }, way);
  }

  fell(x: number, z: number): void {
    if (this.coal.length < FORGE.lie && this.c.rng() < FORGE.drops) this.coal.push({ x, z });
  }

  confine({ hero }: TaleContext): void {
    const { position } = hero;
    const r = Math.hypot(position.x, position.z);
    if (r >= HEARTH) return;
    const k = HEARTH / (r || 1);
    position.x = r ? position.x * k : HEARTH;
    position.z *= r ? k : 1;
  }

  lure(c: TaleContext): Spot | null {
    const full = this.carried >= FORGE.carry - 1 || (this.carried > 2 && this.heat < 30);
    if (full || (this.carried > 0 && Math.hypot(c.hx, c.hz) < FORGE.near)) return { x: 0, z: 0 };
    const [next] = this.coal.toSorted((a, b) => gap(c.hx, c.hz, a) - gap(c.hx, c.hz, b));
    return next ?? null;
  }
}
