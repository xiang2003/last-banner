import { BRIDGE, TALES } from "../../../content/tales";
import type { Heading } from "../../EnemySwarm";
import { between, each, gap, Tide, toward, type Spot, type Story, type TaleContext } from "../story";

export interface Cart extends Spot {
  /** How much of it is left (1: whole). */
  whole: number;
  state: "waits" | "rolls" | "away" | "lost";
}

const { bank, half, road, apart } = BRIDGE;
/** Out of sight to the west they are out of reach as well. */
const IN_REACH = 13;
/** So near one tears at a cart (m). */
const ARM = 1.55;
const ON_BRIDGE = half - 0.35;

/** 斷橋: nobody crosses the river but over the bridge; the carts behind it roll away one by one. */
export class Bridge implements Story {
  readonly carts: Cart[] = [];
  /** How far the two ropes are cut. */
  readonly ropes = [0, 0];
  /** When it fell (shared clock; below 0: it stands). */
  fellAt = -1;
  score = 0;
  private next = 0;
  private lost = 0;
  private starts = 5;
  private cut = 0;
  private readonly tide = new Tide(BRIDGE.rate, BRIDGE.most, [0.28, 0.48, 0.62]);
  private c!: TaleContext;

  /** All the carts are gone, one way or the other. */
  get clear(): boolean {
    return this.next >= BRIDGE.carts;
  }

  get tally(): string {
    return this.clear ? "砍斷繩索！" : `${this.score} 輛車脫險`;
  }

  get bar(): number {
    return this.clear ? 1 - this.cut / 2 : 1 - this.next / BRIDGE.carts;
  }

  start(c: TaleContext): void {
    this.c = c;
    for (let k = 0; k < BRIDGE.carts; k++)
      this.carts.push({ x: -k * apart, z: road, whole: 1, state: "waits" });
    c.hero.position.z = bank + 2;
  }

  step(c: TaleContext): void {
    if (this.fellAt >= 0) return;
    this.tide.flow(c, () => ({ x: between(c.rng, -9, 9), z: -BRIDGE.from - c.rng() * 3 }));
    this.roll(c);
    if (this.lost > BRIDGE.carts - TALES.commander.marks[0]) c.end(false);
    else if (this.clear) this.hew(c);
  }

  /** The carts move up; every so often the first of them sets out. */
  private roll(c: TaleContext): void {
    const { carts } = this;
    if (c.t >= this.starts && !this.clear) {
      const first = carts[this.next];
      if (first.state === "waits") first.state = "rolls";
      this.next++;
      this.starts += BRIDGE.every;
      while (!this.clear && carts[this.next].state === "lost") this.next++;
      if (this.clear) c.say("車都上路了！砍斷橋頭兩邊的繩索");
    }
    const biters = carts.map(() => 0);
    each(c.swarm, (i) => {
      const k = this.nearest(c.swarm.x[i], c.swarm.z[i]);
      if (k >= 0 && gap(c.swarm.x[i], c.swarm.z[i], carts[k]) < ARM) biters[k]++;
    });
    carts.forEach((cart, k) => {
      if (cart.state === "away" || cart.state === "lost") return;
      const to = cart.state === "rolls" ? BRIDGE.away : -(k - this.next) * apart;
      cart.x = Math.min(to, cart.x + BRIDGE.pace * c.dt);
      if (biters[k] > 0) {
        cart.whole -= (Math.min(4, biters[k]) * c.dt) / (BRIDGE.bite * BRIDGE.holds);
        c.cues?.emit("cartBitten", cart.x, cart.z, k, cart.whole);
      }
      if (cart.whole <= 0) {
        cart.state = "lost";
        this.lost++;
        c.cues?.emit("cartLost", cart.x, cart.z);
        c.say("一輛車被攔下了！");
      } else if (cart.x >= BRIDGE.away - 0.01) {
        cart.state = "away";
        this.score++;
        c.cues?.emit("cartAway", BRIDGE.away - 7, cart.z, 0, this.score);
      }
    });
  }

  /** The cart next to (x, z) that can be reached, or −1. */
  private nearest(x: number, z: number): number {
    let best = -1;
    let near = Infinity;
    this.carts.forEach((cart, k) => {
      if (cart.state === "away" || cart.state === "lost" || Math.abs(cart.x) > IN_REACH) return;
      const d = gap(x, z, cart);
      if (d < near) [best, near] = [k, d];
    });
    return best;
  }

  /** The ropes, and with the second one the bridge, and whoever is on it. */
  private hew(c: TaleContext): void {
    for (const k of [0, 1]) {
      if (this.ropes[k] >= 1 || gap(c.hx, c.hz, this.post(k)) > BRIDGE.near) continue;
      this.ropes[k] = Math.min(1, this.ropes[k] + c.dt / BRIDGE.cut);
      if (this.ropes[k] < 1) continue;
      this.cut++;
      c.cues?.emit("ropeCut", this.post(k).x, this.post(k).z, 0, this.cut);
    }
    if (this.cut < 2) return;
    this.fellAt = c.now;
    c.cues?.emit("bridgeFalls", 0, 0);
    each(c.swarm, (i) => {
      if (Math.abs(c.swarm.z[i]) < bank + 0.5 && Math.abs(c.swarm.x[i]) < half + 0.6) c.swarm.dismiss(i);
    });
    c.end(true);
  }

  /** Where rope `k` is made fast. */
  post(k: number): Spot {
    return { x: k === 0 ? -BRIDGE.post : BRIDGE.post, z: bank + 0.9 };
  }

  heading(i: number, way: Heading): void {
    const { swarm } = this.c;
    const x = swarm.x[i];
    const z = swarm.z[i];
    if (z < bank + 0.2) {
      // To the bridge's head first, and straight over it.
      const lane = Math.max(-ON_BRIDGE, Math.min(ON_BRIDGE, x));
      const before = z < -bank - 0.4 && Math.abs(x) > ON_BRIDGE;
      toward(swarm, i, { x: lane, z: before ? -bank - 0.3 : bank + 1 }, way);
      return;
    }
    // (Whoever stands in the way is struck in passing: it is the carts they want.)
    const k = this.nearest(x, z);
    if (k >= 0 && !this.clear) toward(swarm, i, this.carts[k], way, ARM - 0.3);
  }

  confine(c: TaleContext): void {
    const { swarm, hero, army } = c;
    each(swarm, (i) => {
      const at = this.ashore(swarm.x[i], swarm.z[i]);
      if (at) swarm.moveTo(i, at.x, at.z);
    });
    for (const { position } of [hero, ...army.list]) {
      const at = this.ashore(position.x, position.z);
      if (at) [position.x, position.z] = [at.x, at.z];
    }
    hero.position.z = Math.min(hero.position.z, road + 4);
    hero.position.x = Math.max(-IN_REACH, Math.min(IN_REACH, hero.position.x));
  }

  /** Where one in the water at (x, z) comes out again (null: that is no water). */
  private ashore(x: number, z: number): Spot | null {
    const stands = this.fellAt < 0;
    if (Math.abs(z) >= bank || (stands && Math.abs(x) <= half)) return null;
    const out = bank - Math.abs(z);
    const over = Math.abs(x) - half;
    return stands && over < out ? { x: Math.sign(x) * half, z } : { x, z: z < 0 ? -bank : bank };
  }

  late(c: TaleContext): void {
    c.end(false);
  }

  lure(): Spot | null {
    if (!this.clear) return { x: 0, z: bank + 1.6 };
    return this.post(this.ropes[0] < 1 ? 0 : 1);
  }
}
