import { MIRROR, MIRROR_ARTS } from "../../content/omens";
import type { WeaponId } from "../../content/upgrades";
import { begin, release, type Duel } from "../enemies/arts";
import type { Crossfire } from "../Hazards";
import { blow, type Omen, type OmenContext } from "./Omen";

/** Seconds until it looks again when none of its weapons reaches the hero. */
const LOOK = 0.3;

/**
 * 鏡中之我: a mirror stands across the field, and the hero's reflection has walked out of it. It is
 * always where a reflection would be, so it is the hero who moves it: up to the mirror and it comes
 * too, back and it draws back. It has the hero's own weapons and uses them in turn, against the hero
 * and whoever of the crowd is in the way. Once it is broken the shards fly, and the omen is over.
 */
export class Mirror implements Omen, Crossfire {
  readonly id = "mirror";
  over = false;
  /** Seconds it has ruled. */
  clock = 0;
  /** Where the mirror stands (it runs along x at this z), and on which side of it the hero is: 1 is nearer the camera. */
  line = 0;
  side = 1;
  /** The reflection: its uid (0: there is none any more), and where it is. */
  uid = 0;
  x = 0;
  z = 0;
  /** The weapon it is about to use, and when it lets go of it (the omen's clock). */
  arm: WeaponId | null = null;
  letsGoAt = 0;
  /** When it broke (the omen's clock; 0: it is whole). */
  brokenAt = 0;
  private nextAt: number = MIRROR.first;
  private next = 0;
  private flew = false;
  private readonly duel: Duel = { x: 0, z: 0, hx: 0, hz: 0, dirX: 0, dirZ: 1, might: 1, turn: 0 };
  private c!: OmenContext;

  /** Whose blows strike the crowd too (`Hazards.crossfire`). */
  get by(): number {
    return this.uid;
  }

  hold(c: OmenContext): void {
    this.c = c;
    c.hazards.crossfire = this;
  }

  lift(c: OmenContext): void {
    c.hazards.crossfire = null;
  }

  start(c: OmenContext): void {
    this.line = c.hz - MIRROR.gap;
    this.reflect(c);
    this.uid = Math.max(0, c.send("reflection", this.x, this.z, MIRROR.hp * c.baseHp));
  }

  update(c: OmenContext): void {
    this.clock = c.t;
    if (this.brokenAt > 0) {
      if (!this.flew) this.shatter(c);
      this.over = c.t >= this.brokenAt + MIRROR.after;
      return;
    }
    const i = c.swarm.indexOf(this.uid);
    if (i < 0 || !c.swarm.isAlive(i)) {
      // No room for it, or swept off the field.
      this.over = true;
      return;
    }
    this.follow(c);
    this.reflect(c);
    c.swarm.moveTo(i, this.x, this.z);
    this.fight(c);
  }

  /** The mirror comes after the hero, never quite as fast as it can run at it. */
  private follow(c: OmenContext): void {
    // Through it: now it stands behind the hero.
    if ((c.hz - this.line) * this.side < 0) this.side = -this.side;
    const off = c.hz - this.side * MIRROR.gap - this.line;
    this.line += Math.sign(off) * Math.min(Math.abs(off), MIRROR.drift * c.dt);
    if ((c.hz - this.line) * this.side > MIRROR.far) this.line = c.hz - this.side * MIRROR.far;
  }

  private reflect(c: OmenContext): void {
    this.x = c.hx;
    this.z = 2 * this.line - c.hz;
  }

  /** It raises one weapon after the other, whichever reaches the hero. */
  private fight(c: OmenContext): void {
    const { hazards, now, t } = c;
    if (this.arm !== null) {
      if (t < this.letsGoAt) return;
      const art = MIRROR_ARTS[this.arm];
      this.aim(c);
      hazards.actor = this.uid;
      release(art, hazards, now, this.duel);
      hazards.actor = 0;
      this.arm = null;
      this.nextAt = t + art.every;
      return;
    }
    if (t < this.nextAt) return;
    this.nextAt = t + LOOK;
    const arms = c.arms();
    const d = Math.abs(c.hz - this.z);
    for (let k = 0; k < arms.length; k++) {
      const arm = arms[(this.next + k) % arms.length];
      const art = MIRROR_ARTS[arm];
      if (art.reach < d) continue;
      this.next = (this.next + k + 1) % arms.length;
      this.aim(c);
      this.duel.turn++;
      hazards.actor = this.uid;
      begin(art, hazards, now, this.duel);
      hazards.actor = 0;
      this.arm = arm;
      this.letsGoAt = t + art.stand;
      c.cues?.emit("omenGlass", this.x, this.z);
      return;
    }
  }

  private aim(c: OmenContext): void {
    const { duel } = this;
    duel.x = this.x;
    duel.z = this.z;
    duel.hx = c.hx;
    duel.hz = c.hz;
    // Straight across the mirror.
    duel.dirX = 0;
    duel.dirZ = c.hz >= this.z ? 1 : -1;
    duel.might = 1 + MIRROR.mightPerMinute * c.minutes;
  }

  /** A blow of its has come down: on the crowd as well. */
  strike(x: number, z: number, reach: number, hits: (px: number, pz: number, r: number) => boolean): void {
    const { c } = this;
    const { swarm } = c;
    swarm.forEachAliveInRadius(x, z, reach, (i) => {
      if (swarm.uid[i] === this.uid || !hits(swarm.x[i], swarm.z[i], swarm.kinds[swarm.kind[i]].radius))
        return;
      blow(c, this.id, i, MIRROR.crowd * c.baseHp, x, z);
      swarm.shove(i, x, z, MIRROR.shove);
    });
  }

  died(c: OmenContext, x: number, z: number, _kind: number, i: number): void {
    if (this.uid === 0 || c.swarm.uid[i] !== this.uid) return;
    c.hazards.withdraw(this.uid);
    c.swarm.vanish(i);
    this.uid = 0;
    this.arm = null;
    this.brokenAt = c.t;
    c.cues?.emit("omenShatter", x, z, MIRROR.shards, this.line);
  }

  /** The step after it broke: the shards reach the crowd. */
  private shatter(c: OmenContext): void {
    const { swarm } = c;
    this.flew = true;
    swarm.forEachAliveInRadius(this.x, this.z, MIRROR.shards, (i) => {
      blow(c, this.id, i, MIRROR.cut * c.baseHp, this.x, this.z);
      swarm.shove(i, this.x, this.z, MIRROR.shove);
    });
  }

  /** Time is up: it steps back into the mirror. */
  end(c: OmenContext): void {
    if (this.uid === 0) return;
    const i = c.swarm.indexOf(this.uid);
    if (i >= 0) c.swarm.dismiss(i);
    c.hazards.withdraw(this.uid);
    this.uid = 0;
    this.arm = null;
  }
}
