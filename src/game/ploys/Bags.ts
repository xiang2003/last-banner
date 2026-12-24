import { BAG, BAG_IDS, BAG_RULES, type BagId } from "../../content/ploys";
import { ENEMIES, ENEMY_IDS } from "../../content/enemies";
import { seededRng, shuffled, type Rng } from "../../util/rng";
import { openSpot } from "../Relics";
import type { PloyContext } from "./Ploy";

const BOSSES = ENEMY_IDS.map((id) => "boss" in ENEMIES[id]);

/**
 * 錦囊: sealed bags, one for each stratagem seen through. Nobody knows what is in them until the need for it
 * arises: then the bag opens by itself.
 */
export class Bags {
  /** Those carried. */
  readonly carried: BagId[] = [];
  /** The last one that opened, and when (shared clock). */
  opened: { id: BagId; at: number } | null = null;
  /** All that have opened in this run, in order. */
  readonly record: BagId[] = [];
  private rng: Rng = seededRng(0);
  private order: BagId[] = [];

  reset(seed: number): void {
    this.rng = seededRng(seed);
    this.carried.length = 0;
    this.order = [];
    this.opened = null;
    this.record.length = 0;
  }

  /** One more to carry. False: he carries as many as he can. */
  win(c: PloyContext): boolean {
    if (this.carried.length >= BAG.most) return false;
    if (this.order.length === 0) this.order = shuffled(BAG_IDS, this.rng);
    this.carried.push(this.order.pop()!);
    c.cues?.emit("bagWon", c.hx, c.hz);
    return true;
  }

  /** Does the need for one of them arise? One at a time. */
  update(c: PloyContext): void {
    if (!c.hero.alive || (this.opened && c.now < this.opened.at + BAG.apart)) return;
    const k = this.carried.findIndex((id) => this.needs(c, id));
    if (k >= 0) this.open(c, this.carried.splice(k, 1)[0]);
  }

  /** Open bag `id` now. */
  open(c: PloyContext, id: BagId): void {
    this.opened = { id, at: c.now };
    this.record.push(id);
    this[id](c);
    c.cues?.emit("bagOpen", c.hero.position.x, c.hero.position.z, BAG_RULES.douse.reach, BAG_IDS.indexOf(id));
  }

  private needs(c: PloyContext, id: BagId): boolean {
    const { flee, rise, douse } = BAG_RULES;
    switch (id) {
      case "flee":
        return c.hero.hp < c.hero.maxHp * flee.below;
      case "king":
        return this.boss(c) >= 0;
      case "rise":
        return c.army.list.filter((s) => s.fallen).length >= rise.fallen;
      case "douse": {
        let n = 0;
        c.swarm.forEachAliveInRadius(c.hx, c.hz, douse.near, () => n++);
        return n >= douse.many;
      }
    }
  }

  /** The boss beside the hero (-1: none). */
  private boss({ swarm, hx, hz }: PloyContext): number {
    for (let i = 0; i < swarm.count; i++) {
      if (!BOSSES[swarm.kind[i]] || !swarm.isAlive(i)) continue;
      if (Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) < BAG_RULES.king.near) return i;
    }
    return -1;
  }

  private flee(c: PloyContext): void {
    const { hero, swarm } = c;
    const { leap, heal, safe } = BAG_RULES.flee;
    const [x, z] = openSpot(swarm, c.hx, c.hz, leap, this.rng() * Math.PI * 2);
    c.cues?.emit("bagLeap", c.hx, c.hz, leap, Math.atan2(z - c.hz, x - c.hx));
    hero.position.set(x, hero.position.y, z);
    hero.heal(hero.maxHp * heal);
    hero.spare(c.now + safe);
  }

  private king(c: PloyContext): void {
    const i = this.boss(c);
    if (i < 0) return;
    c.swarm.chill(i, c.now + BAG_RULES.king.seconds);
    c.swarm.expose(i, c.now + BAG_RULES.king.seconds);
  }

  private rise(c: PloyContext): void {
    c.army.raiseFallen(BAG_RULES.rise.hp);
  }

  private douse(c: PloyContext): void {
    const { swarm, hx, hz, now } = c;
    const { reach, root, blow } = BAG_RULES.douse;
    swarm.sourceKind = "ploy";
    swarm.source = "douse";
    swarm.forEachAliveInRadius(hx, hz, reach, (i) => {
      swarm.root(i, now + root);
      swarm.damage(i, blow * c.baseHp, hx, hz);
    });
    swarm.sourceKind = "weapon";
    swarm.source = "";
  }
}
