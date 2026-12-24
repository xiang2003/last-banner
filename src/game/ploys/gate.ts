import { GATE } from "../../content/ploys";
import { angleFrom } from "../angles";
import { place, standing, trap, type Outcome, type Ploy, type PloyContext } from "./Ploy";

/** So near the shields nobody gets (m). */
const KEEP = 1.5;

/**
 * 關門捉賊: shields all round close in on the hero. In one part of the ring the banners sway: there they are in
 * disorder, and that is where he breaks out.
 */
export class Gate implements Ploy {
  readonly id = "gate";
  /** The ring: its middle, how wide it is now, and where it is weak (rad). */
  x = 0;
  z = 0;
  radius: number = GATE.from;
  weak = 0;
  /** Those who make it (uids), and where in it they stand (rad). */
  readonly men: { uid: number; a: number }[] = [];

  start(c: PloyContext): void {
    this.x = c.hx;
    this.z = c.hz;
    this.weak = c.rng() * Math.PI * 2;
    for (let k = 0; k < GATE.men; k++) {
      const a = (k / GATE.men) * Math.PI * 2;
      const uid = place(
        c,
        c.cast.heavy,
        this.x + Math.cos(a) * GATE.from,
        this.z + Math.sin(a) * GATE.from,
        GATE.hp,
      );
      if (uid >= 0) this.men.push({ uid, a });
    }
    c.cues?.emit("ployShields", this.x, this.z, GATE.from);
  }

  /** Whether a man of the ring at angle `a` stands where it is weak. */
  loose(a: number): boolean {
    return Math.abs(angleFrom(this.weak, a)) < GATE.gap / 2;
  }

  update(c: PloyContext): Outcome | null {
    const { swarm, hero } = c;
    const share = Math.min(1, c.t / GATE.closes);
    this.radius = GATE.from + (GATE.to - GATE.from) * share;
    let held = 0;
    for (const { uid, a } of this.men) {
      const i = swarm.indexOf(uid);
      if (i < 0 || !swarm.isAlive(i)) continue;
      const loose = this.loose(a);
      // (They cannot keep in line there.)
      const r = this.radius + (loose ? Math.sin(c.t * 4 + a * 9) * GATE.sway : 0);
      swarm.moveTo(i, this.x + Math.cos(a) * r, this.z + Math.sin(a) * r);
      if (loose) held++;
    }
    const [dx, dz] = [c.hx - this.x, c.hz - this.z];
    const d = Math.hypot(dx, dz) || 1e-4;
    if (d > this.radius + 0.6) return "seen";
    // Half of the loose ones are down: there is a way out.
    const open = held <= this.looseMen() / 2 && this.loose(Math.atan2(dz, dx));
    const edge = this.radius - KEEP;
    if (d > edge && !open)
      hero.position.set(this.x + (dx / d) * edge, hero.position.y, this.z + (dz / d) * edge);
    c.army.confine(this.x, this.z, Math.max(1.5, edge));
    if (share < 1) return null;
    c.cues?.emit("ploySpears", this.x, this.z, this.radius);
    trap(c);
    return "fallen";
  }

  guard(c: PloyContext, i: number, amount: number): number {
    const man = this.men.find(({ uid }) => uid === c.swarm.uid[i]);
    if (!man) return amount;
    return amount * (this.loose(man.a) ? GATE.weak : GATE.tough);
  }

  /** The ring falls apart: they are a crowd like any other now. */
  end(c: PloyContext, outcome: Outcome | null): void {
    const { swarm } = c;
    for (const i of standing(
      c,
      this.men.map((m) => m.uid),
    )) {
      swarm.hp[i] = Math.min(swarm.hp[i], c.baseHp);
      if (outcome === "seen") swarm.root(i, c.now + 2);
    }
  }

  private looseMen(): number {
    return this.men.filter(({ a }) => this.loose(a)).length;
  }
}
