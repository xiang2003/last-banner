import { FORGE } from "../../content/schools";
import { armed, blow, broughtTo, nearestTo, type SchoolHost, type SchoolRule } from "./school";

export interface Ingot {
  x: number;
  z: number;
  /** How long it has lain there (s). */
  age: number;
}

/** 鍛爐: iron falls from the enemies; he carries it to an anvil and beats his weapons sharper. */
export class Forge implements SchoolRule {
  /** Oldest first. */
  readonly ingots: Ingot[] = [];
  carried = 0;
  /** Strokes in this run, and how long ago the last one was (s). */
  strokes = 0;
  since = Infinity;
  anvil: Ingot | null = null;
  /** He is at it. */
  works = false;
  private due: number = FORGE.first;
  private fallen = 0;

  constructor(private readonly host: SchoolHost) {}

  get damageMul(): number {
    return FORGE.begins + (FORGE.gains * this.strokes) / (this.strokes + FORGE.half);
  }

  get hurtMul(): number {
    return (1 - FORGE.guards * this.carried) * (this.works ? FORGE.shelter : 1);
  }

  get speedMul(): number {
    return 1 - FORGE.slows * this.carried;
  }

  /** Where he has something to do: at the anvil with enough on his back, or at the next ingot. */
  get errand(): Readonly<{ x: number; z: number }> | null {
    const { anvil, ingots } = this;
    if (anvil && (this.works || this.carried >= FORGE.least + 1)) return anvil;
    return this.carried < FORGE.carries ? nearestTo(this.host, ingots) : null;
  }

  clear(): void {
    // (What he carries goes with him.)
    this.ingots.length = 0;
    this.anvil = null;
    this.works = false;
    this.due = Math.max(this.due, FORGE.next);
  }

  fell(x: number, z: number): void {
    const { position } = this.host.hero;
    if (Math.hypot(x - position.x, z - position.z) > FORGE.near || ++this.fallen < FORGE.every) return;
    this.drop(x, z);
  }

  update(dt: number): void {
    const { host, ingots } = this;
    const { hero } = host;
    host.meter.tick("trait", "thane", dt);
    this.since += dt;
    // Where nobody falls but bosses, there is iron in the floor.
    if (host.floor() && (this.fallen += (FORGE.every / 3) * dt) >= FORGE.every) {
      const { x, z } = broughtTo(host, 2.5, 4.5);
      this.drop(x, z);
    }
    for (const g of ingots) g.age += dt;
    while (ingots.length > 0 && ingots[0].age > FORGE.lasts) ingots.shift();
    const { x, z } = hero.position;
    const near = (at: Ingot, r: number) => Math.hypot(at.x - x, at.z - z) < r;
    const k = this.carried < FORGE.carries ? ingots.findIndex((g) => near(g, FORGE.picks)) : -1;
    if (k >= 0) {
      ingots.splice(k, 1);
      this.carried++;
      host.cues?.emit("ingotTaken", x, z, 0, this.carried);
    }
    this.due -= dt;
    if (!this.anvil && this.due <= 0) this.raise();
    const { anvil } = this;
    if (!anvil) return;
    anvil.age += dt;
    if (!near(anvil, FORGE.left)) return this.raise();
    const at = near(anvil, FORGE.works);
    this.works = at && this.carried > 0 && (this.works || this.carried >= FORGE.least);
    if (this.works && this.since >= FORGE.stroke) this.beat(anvil);
  }

  private drop(x: number, z: number): void {
    this.fallen = 0;
    if (this.ingots.length >= FORGE.lies) this.ingots.shift();
    this.ingots.push({ x, z, age: 0 });
    this.host.cues?.emit("ingotFalls", x, z);
  }

  private raise(): void {
    const { x, z } = broughtTo(this.host, FORGE.from, FORGE.to);
    this.anvil = { x, z, age: 0 };
    this.host.cues?.emit("anvilStands", x, z);
  }

  /** One stroke: the iron is in his weapons for good, and whoever stands round the anvil is thrown back. */
  private beat({ x, z }: Ingot): void {
    const { host } = this;
    this.carried--;
    this.strokes++;
    this.since = 0;
    const each = FORGE.damage * armed(FORGE.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, FORGE.radius, (i) => {
      host.swarm.shove(i, x, z, FORGE.shove);
      blow(host, "thane", i, each, FORGE.big);
    });
    host.hero.heal(host.hero.maxHp * FORGE.heals);
    host.cues?.emit("anvilRings", x, z, FORGE.radius, this.carried);
    if (this.carried > 0) return;
    // The work is done: the next anvil stands somewhere else.
    this.works = false;
    this.anvil = null;
    this.due = FORGE.next;
  }
}
