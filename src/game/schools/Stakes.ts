import { STAKES } from "../../content/schools";
import { blow, type SchoolHost, type SchoolRule } from "./school";

/** Between one card and the next (s). */
const APART = 0.07;

/** A card on its way. */
export interface Card {
  x: number;
  z: number;
  readonly dx: number;
  readonly dz: number;
  /** How far it may still fly (m). */
  left: number;
}

/** 加注: the cards themselves are played for in the draft (progression.ts); what he takes flies at the enemy. */
export class Stakes implements SchoolRule {
  /** Cards in his hand that are still to fly. */
  hand = 0;
  readonly cards: Card[] = [];
  private due = 0;
  private readonly near = new Int32Array(16);

  constructor(private readonly host: SchoolHost) {}

  /** He has taken so many. */
  won(cards: number): void {
    this.hand += cards * STAKES.throws;
  }

  clear(): void {
    this.hand = 0;
    this.cards.length = 0;
  }

  update(dt: number): void {
    const { cards } = this;
    this.host.meter.tick("trait", "gambler", dt);
    for (let k = cards.length - 1; k >= 0; k--) if (this.lands(cards[k], dt)) cards.splice(k, 1);
    if (this.hand === 0) return;
    this.due -= dt;
    if (this.due > 0) return;
    this.due = APART;
    this.hand--;
    this.throwOne();
  }

  /** At one of those near him, another each time. */
  private throwOne(): void {
    const { swarm, hero, cues } = this.host;
    const { x, z } = hero.position;
    const found = swarm.nearestAlive(x, z, this.near.length, STAKES.reach, this.near);
    if (found === 0) return;
    const i = this.near[this.hand % found];
    const [dx, dz] = [swarm.x[i] - x, swarm.z[i] - z];
    const far = Math.hypot(dx, dz) || 1;
    // (Whoever it was meant for may have moved on by the time it is there.)
    this.cards.push({ x, z, dx: dx / far, dz: dz / far, left: STAKES.reach + 1 });
    cues?.emit("cardThrown", x, z, far, Math.atan2(dz, dx));
  }

  /** It flies on; true once it has hit somebody, or has gone far enough. */
  private lands(card: Card, dt: number): boolean {
    const step = Math.min(card.left, STAKES.speed * dt);
    card.x += card.dx * step;
    card.z += card.dz * step;
    card.left -= step;
    let hit = -1;
    this.host.swarm.forEachAliveInRadius(card.x, card.z, STAKES.touch, (i) => {
      if (hit < 0) hit = i;
    });
    if (hit >= 0) blow(this.host, "gambler", hit, STAKES.damage, STAKES.big);
    return hit >= 0 || card.left <= 0;
  }
}
