import { FAVOUR, GIFT, GIFT_IDS, GIFTS, PRIZE, type GiftId } from "../../content/arena";
import type { Rng } from "../../util/rng";

/** Something thrown into the ring. */
export interface Gift {
  readonly id: GiftId;
  /** Where it comes down, and where from. */
  readonly x: number;
  readonly z: number;
  readonly fromX: number;
  readonly fromZ: number;
  /** When it was thrown, comes down, and is gone (shared clock). */
  readonly born: number;
  readonly lands: number;
  readonly until: number;
}

/** What the shades did last: they show it for a while. */
export type Uproar = "none" | "gasp" | "cheer" | "boo";

/**
 * 喝采: the shades around the ring want to be entertained. Blows that miss by a hair, a fight at close
 * quarters and quick work please them, a hero who is hit or keeps away does not. When they are delighted
 * something is thrown in for the hero; when nothing has pleased them for a while, a beast.
 */
export class Crowd {
  /** 0–100: how much they like what they see. */
  favour: number = FAVOUR.start;
  /** So often they were delighted. */
  cheers = 0;
  readonly gifts: Gift[] = [];
  uproar: Uproar = "none";
  uproarAt = 0;
  /** 名聲: everything pleases them more. */
  fame = 0;

  /** They are delighted (a gift is due), or have had enough (beasts are). */
  onCheer?: () => void;
  onBoo?: () => void;

  private bored = 0;
  private hairAt = 0;
  private hurtAt = 0;
  /** Gifts thrown so far, by kind: the ones not seen for long come sooner. */
  private readonly thrown = new Map<GiftId, number>();

  reset(): void {
    this.favour = FAVOUR.start;
    this.cheers = 0;
    this.gifts.length = 0;
    this.uproar = "none";
    this.uproarAt = 0;
    this.fame = 0;
    this.bored = this.hairAt = this.hurtAt = 0;
    this.thrown.clear();
  }

  /** `points` more of their favour (less than none: they mind it). */
  please(points: number): void {
    const gain = points > 0 ? points * (1 + this.fame * PRIZE.fame) : points;
    this.favour = Math.min(FAVOUR.most, Math.max(0, this.favour + gain));
  }

  /** A second-by-second look at a fight. `close`: the hero is within reach of an opponent. */
  watch(dt: number, now: number, close: boolean): void {
    if (this.favour >= FAVOUR.most) {
      this.favour = FAVOUR.after;
      this.cheers++;
      this.stir("cheer", now);
      this.onCheer?.();
    }
    if (close) this.please(FAVOUR.daring * dt);
    this.please(-FAVOUR.bores * dt);
    this.bored = this.favour > 0 ? 0 : this.bored + dt;
    if (this.bored < FAVOUR.patience) return;
    this.bored = 0;
    this.favour = FAVOUR.afterBoo;
    this.stir("boo", now);
    this.onBoo?.();
  }

  /** A blow has missed the hero by a hair. False: another did a moment ago. */
  hair(now: number): boolean {
    if (now < this.hairAt) return false;
    this.hairAt = now + FAVOUR.dodgeEvery;
    this.please(FAVOUR.dodge);
    if (this.uproar !== "cheer" || now > this.uproarAt + 1) this.stir("gasp", now);
    return true;
  }

  hurt(now: number): void {
    if (now < this.hurtAt) return;
    this.hurtAt = now + FAVOUR.hurtEvery;
    this.please(-FAVOUR.hurt);
  }

  /** Throw something in from (fromX, fromZ) that comes down at (x, z). */
  throw(now: number, x: number, z: number, fromX: number, fromZ: number, rng: Rng): Gift {
    const id = this.choose(rng);
    this.thrown.set(id, (this.thrown.get(id) ?? 0) + 1);
    const lands = now + GIFT.flies;
    const gift = { id, x, z, fromX, fromZ, born: now, lands, until: lands + GIFT.lies };
    this.gifts.push(gift);
    return gift;
  }

  /** What the hero at (x, z) picks up now; what has lain there too long is gone. */
  take(now: number, x: number, z: number): Gift[] {
    const out: Gift[] = [];
    for (let k = this.gifts.length - 1; k >= 0; k--) {
      const g = this.gifts[k];
      const taken = now >= g.lands && Math.hypot(g.x - x, g.z - z) <= GIFT.reach;
      if (taken) out.push(g);
      if (taken || now >= g.until) this.gifts.splice(k, 1);
    }
    return out;
  }

  /** The kind that is most overdue, by its weight and a little luck. */
  private choose(rng: Rng): GiftId {
    let best: GiftId = "fruit";
    let least = Infinity;
    for (const id of GIFT_IDS) {
      const due = ((this.thrown.get(id) ?? 0) + rng()) / GIFTS[id].weight;
      if (due >= least) continue;
      least = due;
      best = id;
    }
    return best;
  }

  stir(uproar: Uproar, now: number): void {
    this.uproar = uproar;
    this.uproarAt = now;
  }
}
