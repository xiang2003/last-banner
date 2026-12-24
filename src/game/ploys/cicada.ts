import { CICADA } from "../../content/ploys";
import { place, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

const TAU = Math.PI * 2;

/**
 * 金蟬脫殼: an elite and five empty shells of it circle the hero, and blows go through all of them. Now and
 * then they change places. Only what has a body casts a shadow: whoever walks up to that one has him; a shell
 * bursts in the hand.
 */
export class Cicada implements Ploy {
  readonly id = "cicada";
  /** All of them (uids), and which place in the ring each has, and had before the last change. */
  readonly men: { uid: number; at: number; was: number }[] = [];
  real = 0;
  private x = 0;
  private z = 0;
  private turn = 0;
  private changed = 0;
  private uids?: PloyContext["swarm"]["uid"];

  start(c: PloyContext): void {
    this.uids = c.swarm.uid;
    this.x = c.hx;
    this.z = c.hz;
    this.turn = c.rng() * TAU;
    const n = CICADA.shells + 1;
    this.real = Math.floor(c.rng() * n);
    for (let k = 0; k < n; k++) {
      const [x, z] = this.spot(k);
      this.men.push({ uid: place(c, c.cast.elite, x, z, CICADA.hp), at: k, was: k });
      c.cues?.emit("ploySplit", x, z);
    }
  }

  update(c: PloyContext): Outcome | null {
    this.turn += CICADA.spin * c.dt;
    const forming = c.t < CICADA.forms;
    if (forming) [this.x, this.z] = [c.hx, c.hz];
    if (this.changed < CICADA.changes.length && c.t >= CICADA.changes[this.changed]) this.change(c);
    const since = this.changed === 0 ? Infinity : c.t - CICADA.changes[this.changed - 1];
    const share = Math.min(1, since / CICADA.change);
    for (const [k, man] of this.men.entries()) {
      const i = man.uid < 0 ? -1 : c.swarm.indexOf(man.uid);
      if (i < 0 || !c.swarm.isAlive(i)) continue;
      const [ax, az] = this.spot(man.was);
      const [bx, bz] = this.spot(man.at);
      const [x, z] = [ax + (bx - ax) * share, az + (bz - az) * share];
      c.swarm.moveTo(i, x, z);
      if (forming || share < 1 || Math.hypot(x - c.hx, z - c.hz) > CICADA.touch) continue;
      if (k === this.real) {
        c.swarm.expose(i, c.now + CICADA.caught);
        c.swarm.chill(i, c.now + CICADA.caught);
        return "seen";
      }
      c.cues?.emit("ployBurst", x, z, CICADA.burst);
      trap(c);
      return "fallen";
    }
    return null;
  }

  guard(c: PloyContext, i: number, amount: number): number {
    return this.men.some(({ uid }) => uid === c.swarm.uid[i]) ? 0 : amount;
  }

  shadows(i: number): number {
    const k = this.uids ? this.men.findIndex(({ uid }) => uid === this.uids![i]) : -1;
    if (k < 0) return 1;
    return k === this.real ? CICADA.shadows : 0;
  }

  /** The shells are gone; the true one with them, unless he was caught. */
  end(c: PloyContext, outcome: Outcome | null): void {
    for (const [k, { uid }] of this.men.entries()) {
      const i = uid < 0 ? -1 : c.swarm.indexOf(uid);
      if (i < 0 || !c.swarm.isAlive(i) || (k === this.real && outcome === "seen")) continue;
      c.cues?.emit("ploySplit", c.swarm.x[i], c.swarm.z[i]);
      c.swarm.dismiss(i);
    }
  }

  /** Everybody goes to where another one stood. */
  private change(c: PloyContext): void {
    this.changed++;
    const by = 1 + Math.floor(c.rng() * (this.men.length - 1));
    const mirrored = c.rng() < 0.5;
    const n = this.men.length;
    for (const man of this.men) {
      man.was = man.at;
      man.at = mirrored ? (by - man.at + n) % n : (man.at + by) % n;
    }
  }

  private spot(seat: number): [number, number] {
    const a = this.turn + (seat / (CICADA.shells + 1)) * TAU;
    return [this.x + Math.cos(a) * CICADA.ring, this.z + Math.sin(a) * CICADA.ring];
  }
}
