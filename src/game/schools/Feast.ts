import { FEAST } from "../../content/schools";
import { armed, blow, broughtTo, nearestTo, type SchoolHost, type SchoolRule } from "./school";

export interface Barrel {
  x: number;
  z: number;
  /** How long it has stood there (s). */
  age: number;
}

/** So near its end (s) it is time for another. */
const OVER = 2;

/** 酒宴: barrels are brought to the field, and whoever drinks fights the harder for a while. */
export class Feast implements SchoolRule {
  /** Oldest first. */
  readonly barrels: Barrel[] = [];
  /** How long he is drunk yet (s). */
  drunk = 0;
  private due: number = FEAST.first;
  private wait = 0;

  constructor(private readonly host: SchoolHost) {}

  get hurtMul(): number {
    return this.drunk > 0 ? FEAST.guard : 1;
  }

  /** Sober, he looks for the next barrel. */
  get errand(): Readonly<{ x: number; z: number }> | null {
    return this.drunk < OVER ? nearestTo(this.host, this.barrels) : null;
  }

  clear(): void {
    this.barrels.length = 0;
    this.due = Math.max(this.due, FEAST.first);
  }

  /** Drunk, he does not take a blow quietly. */
  hurt(): void {
    if (this.drunk <= 0 || this.wait > 0) return;
    const { host } = this;
    const { every, radius, damage, shove } = FEAST.lash;
    this.wait = every;
    const { x, z } = host.hero.position;
    const each = damage * armed(FEAST.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, radius, (i) => {
      blow(host, "thane", i, each, FEAST.big);
      host.swarm.shove(i, x, z, shove);
    });
    host.cues?.emit("aleLash", x, z, radius);
  }

  update(dt: number): void {
    const { host, barrels } = this;
    host.meter.tick("trait", "thane", dt);
    this.drunk = Math.max(0, this.drunk - dt);
    this.wait = Math.max(0, this.wait - dt);
    this.due -= dt;
    if (this.due <= 0 && barrels.length < FEAST.most) this.bring();
    for (const b of barrels) b.age += dt;
    const { hero } = host;
    const k = barrels.findIndex(
      ({ x, z }) => Math.hypot(x - hero.position.x, z - hero.position.z) < FEAST.drinks,
    );
    if (k >= 0 && hero.alive) this.drink(barrels.splice(k, 1)[0]);
    // (One he has left far behind, or cannot get at, is brought again.)
    while (barrels.length > 0 && barrels[0].age > FEAST.lasts) barrels.shift();
  }

  private bring(): void {
    const { x, z } = broughtTo(this.host, FEAST.from, FEAST.to);
    this.due = FEAST.every;
    this.barrels.push({ x, z, age: 0 });
    this.host.cues?.emit("aleBarrel", x, z);
  }

  private drink({ x, z }: Barrel): void {
    const { hero, army, cues } = this.host;
    // (A second one on top keeps him going for longer, but not for ever.)
    this.drunk = Math.min(FEAST.seconds * 1.5, this.drunk + FEAST.seconds);
    hero.heal(hero.maxHp * FEAST.heals);
    army.mend(FEAST.mends);
    army.hearten(FEAST.haste, this.drunk);
    cues?.emit("aleDrunk", x, z, 5);
  }
}
