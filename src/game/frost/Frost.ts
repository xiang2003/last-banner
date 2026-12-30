import type { FrostDef } from "../../content/lands/frost/terrain";
import { BOON } from "../../content/secrets";
import { defaultRng, type Rng } from "../../util/rng";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import { ANIM, type EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import { Blizzard } from "./Blizzard";
import { Fires, type Haven } from "./Fires";
import { Ice } from "./Ice";

/** The warm circles are walked this often (s), and hold the crowd up for a little longer than that. */
const HESITATE_TICK = 0.25;
const HESITATE_FOR = 0.4;
/** Fires farther from the hero than this hold nobody up (m). */
const HESITATE_REACH = 30;
/** The nearest brazier is pointed out from this far (m); one that burns must do so for so long yet (s). */
const HAVEN = 45;
const LASTING = 5;
/** The first brazier the hero comes this near to says what it wants (m). */
const MEETS = 6;
/** Slower than this a glide is over (m/s). */
const STANDS = 0.2;
/** Nobody walks through a brazier: this near to its middle the hero is put beside it (m). */
const SOLID = 0.85;
/** At most so many lie on the ice at a time. */
const MOST_DOWN = 64;

export interface FrostHost {
  readonly hero: Hero;
  readonly swarm: EnemySwarm;
  readonly army: Pick<Army, "freeze">;
  readonly cues?: Cues;
  /** Nothing else rules the field, and its master is not on it: a blizzard may come. */
  quiet(): boolean;
  /** A line for the player. */
  announce?(text: string): void;
}

/**
 * What the land of 霜嶺雪原 does: fires to light, blizzards that bite whoever is not near one, and ice on
 * which the hero glides and the crowd falls. Idle on every other battlefield. Simulation only
 * (render/FrostView draws it); its random numbers come from a stream of their own.
 */
export class Frost {
  def: FrostDef | null = null;
  readonly fires = new Fires();
  readonly blizzard = new Blizzard();
  readonly ice = new Ice(this.fires);
  /** 不滅火種: the hero is a fire himself. */
  ember = false;
  /** The hero stands in a blizzard with no fire near him. */
  cold = false;
  /** A blizzard is coming, or here, and nothing warms the hero: the brazier to run to. */
  refuge: Haven | null = null;
  /** The hero is in another world: here everything rests. */
  private away = false;
  /** The first brazier has been met, and the giant under the ice. */
  private met = false;
  private seen = false;
  /** Enemies that have slipped in this run. */
  slips = 0;
  private hx = 0;
  private hz = 0;
  /** Where the hero was before this step, and how fast he glides (m/s). */
  private fromX = 0;
  private fromZ = 0;
  private vx = 0;
  private vz = 0;
  private hesitateAt = 0;
  private emberAt = 0;
  private emberDamage = 0;
  private now = 0;
  /** Those who lie on the ice, and until when. */
  private readonly downUid = new Uint32Array(MOST_DOWN);
  private readonly downUntil = new Float64Array(MOST_DOWN);
  private down = 0;

  private readonly warm = (x: number, z: number): boolean => this.warms(x, z);
  private readonly slip = (i: number, ux: number, uz: number, speed: number) =>
    this.slipped(i, ux, uz, speed);
  private readonly hesitate = (i: number) => {
    const { swarm } = this.host;
    if (swarm.common(i)) swarm.chill(i, this.now + HESITATE_FOR);
  };
  private readonly meet = () => {
    if (this.met) return;
    this.met = true;
    this.host.announce?.("站在火盆旁，把火點起來");
  };
  private readonly holdUp = (x: number, z: number, state: { left: number } | undefined) => {
    if (state && state.left > 0)
      this.host.swarm.forEachAliveInRadius(x, z, this.def!.fires.warm, this.hesitate);
  };
  /** Whoever is being kept out of a brazier. */
  private feet: Record<"x" | "z", number> = { x: 0, z: 0 };
  private readonly keepOut = (x: number, z: number) => {
    const position = this.feet;
    const dx = position.x - x;
    const dz = position.z - z;
    const d = Math.hypot(dx, dz);
    // (Right in the middle of it: out to the south, where he is seen.)
    position.x = d > 1e-4 ? x + (dx / d) * SOLID : x;
    position.z = d > 1e-4 ? z + (dz / d) * SOLID : z + SOLID;
  };
  private readonly singe = (i: number) => {
    const { swarm } = this.host;
    swarm.damage(i, this.emberDamage, swarm.x[i], swarm.z[i]);
    // (A whole ring of them flashing at every tick would be all one sees.)
    swarm.flashUntil[i] = 0;
  };

  constructor(private readonly host: FrostHost) {}

  /** Onto a field with this ground (none: an ordinary one), its blizzards drawn from `rng`. */
  use(def: FrostDef | undefined, rng: Rng = defaultRng): void {
    this.def = def ?? null;
    this.fires.use(def?.fires);
    this.ice.use(def?.ice);
    this.blizzard.use(def?.blizzard, rng);
    this.cold = this.ember = this.met = this.seen = this.away = false;
    this.refuge = null;
    this.slips = this.down = 0;
    this.vx = this.vz = 0;
    this.hesitateAt = this.emberAt = 0;
    this.host.swarm.onPush = def ? this.slip : null;
  }

  /** Whether (x, z) is warm: by a fire, or by a hero who is one. */
  warms(x: number, z: number): boolean {
    const { def } = this;
    if (!def) return false;
    if (this.ember && (x - this.hx) ** 2 + (z - this.hz) ** 2 <= def.fires.warm ** 2) return true;
    return this.fires.warms(x, z);
  }

  /** What a soldier's attack speed at (x, z) is multiplied by. */
  hasteAt(x: number, z: number): number {
    return this.def && !this.away && this.fires.warms(x, z) ? this.def.fires.haste : 1;
  }

  /** What is left of the hero's speed. */
  get slow(): number {
    return this.cold ? this.def!.blizzard.slow : 1;
  }

  /** The hero is about to take a step from here. */
  hold({ x, z }: Readonly<Record<"x" | "z", number>>): void {
    this.fromX = x;
    this.fromZ = z;
  }

  /**
   * The hero has taken it: on the ice his feet follow the stick only after a while (`sure`: not his), and
   * he goes round a brazier. `elsewhere`: he is not on this field at all.
   */
  slide(dt: number, position: Record<"x" | "z", number>, sure: boolean, elsewhere = false): void {
    const { def, fromX, fromZ } = this;
    if (!def || dt <= 0) return;
    this.away = elsewhere;
    if (elsewhere) {
      this.cold = false;
      this.refuge = null;
      this.vx = this.vz = 0;
      return;
    }
    const wantX = (position.x - fromX) / dt;
    const wantZ = (position.z - fromZ) / dt;
    this.ice.follow(fromX, fromZ);
    if (sure || !this.ice.holds(fromX, fromZ)) {
      this.vx = wantX;
      this.vz = wantZ;
      this.feet = position;
      this.fires.forEachFire(position.x, position.z, SOLID, this.keepOut);
      return;
    }
    const still = wantX === 0 && wantZ === 0;
    const follow = 1 - Math.exp(-dt / (still ? def.ice.glide : def.ice.grip));
    this.vx += (wantX - this.vx) * follow;
    this.vz += (wantZ - this.vz) * follow;
    if (still && Math.hypot(this.vx, this.vz) < STANDS) this.vx = this.vz = 0;
    position.x = fromX + this.vx * dt;
    position.z = fromZ + this.vz * dt;
  }

  /** How fast the hero glides (m/s; 0: his feet hold). */
  get gliding(): number {
    return this.def && !this.away && this.ice.holds(this.hx, this.hz) ? Math.hypot(this.vx, this.vz) : 0;
  }

  /** `dt` seconds later; `torch`: the hero carries fire. */
  update(dt: number, now: number, torch: boolean): void {
    if (!this.def) return;
    const { hero, cues } = this.host;
    const hx = (this.hx = hero.position.x);
    const hz = (this.hz = hero.position.z);
    this.now = now;
    this.fires.update(dt, hx, hz, torch || this.ember, cues);
    this.weather(dt, now, hx, hz);
    if (!this.met) this.fires.forEachFire(hx, hz, MEETS, this.meet);
    if (!this.seen) this.see(hx, hz);
    if (now >= this.hesitateAt) {
      this.hesitateAt = now + HESITATE_TICK;
      this.fires.forEachFire(hx, hz, HESITATE_REACH, this.holdUp);
    }
    this.getUp(now);
  }

  /** 不滅火種: whoever is near the hero at (hx, hz) burns, wherever he is, `minutes` into the run. */
  scorch(now: number, minutes: number, hx: number, hz: number): void {
    if (now < this.emberAt) return;
    const { swarm, cues } = this.host;
    const { every, radius, damage, perMinute } = BOON.undyingEmber;
    this.emberAt = now + every;
    this.emberDamage = damage + perMinute * minutes;
    swarm.sourceKind = "secret";
    swarm.source = "undyingEmber";
    swarm.forEachAliveInRadius(hx, hz, radius, this.singe);
    swarm.sourceKind = "weapon";
    swarm.source = "";
    cues?.emit("emberBurn", hx, hz, radius);
  }

  /** Out on the giant's lake for the first time, the hero sees what lies under him. */
  private see(hx: number, hz: number): void {
    const [x, z, r] = this.def!.ice.giant;
    this.seen = (hx - x) ** 2 + (hz - z) ** 2 < (r * 0.6) ** 2;
    if (this.seen) this.host.announce?.("冰層底下，躺著一個巨人");
  }

  private weather(dt: number, now: number, hx: number, hz: number): void {
    const { blizzard, host } = this;
    const what = blizzard.update(dt, host.quiet());
    const blows = blizzard.phase === "blowing";
    const warm = this.warms(hx, hz);
    this.cold = blows && !warm && !host.hero.guard;
    this.refuge = blizzard.phase === "calm" || warm ? null : this.fires.haven(hx, hz, HAVEN, LASTING);
    if (what === "coming") {
      host.cues?.emit("blizzardComing", hx, hz, 0, blizzard.wind);
      host.announce?.(blizzard.blown === 0 ? "起風了……暴風雪要來，快到火盆旁" : "暴風雪要來了");
    }
    if (what === "begin") host.cues?.emit("blizzardBegin", hx, hz, 0, blizzard.wind);
    else if (what === "end") host.cues?.emit("blizzardEnd", hx, hz);
    else if (what === "gust") {
      host.cues?.emit("gust", hx, hz, 0, blizzard.wind);
      this.bite(now);
    }
  }

  /** A gust goes over everybody who has no fire near. */
  private bite(now: number): void {
    const { hero, army, swarm } = this.host;
    const { bite, floor, crowdBite, crowdFloor, falter } = this.def!.blizzard;
    if (this.cold) hero.freeze(bite, floor, now);
    army.freeze(bite, floor, this.warm);
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i) || !swarm.common(i) || swarm.invulnerable[i]) continue;
      if (this.warms(swarm.x[i], swarm.z[i])) continue;
      swarm.chill(i, now + falter);
      const most = swarm.maxHp[i];
      // Not a blow: nobody flashes, and nobody falls to it.
      swarm.hp[i] = Math.max(Math.min(swarm.hp[i], most * crowdFloor), swarm.hp[i] - most * crowdBite);
    }
  }

  /** Enemy `i` has been pushed: on the ice whoever is of the crowd loses his feet. */
  private slipped(i: number, ux: number, uz: number, speed: number): void {
    const { swarm } = this.host;
    const { from, slide, air, daze } = this.def!.ice.slip;
    if (this.away || speed < from || this.down >= MOST_DOWN || !swarm.common(i) || swarm.isRooted(i)) return;
    const { x, z } = swarm;
    if (!this.ice.holds(x[i], z[i])) return;
    swarm.toss(i, x[i] + ux * slide, z[i] + uz * slide, air, daze);
    swarm.act(i, ANIM.death, air);
    this.downUid[this.down] = swarm.uid[i];
    this.downUntil[this.down++] = this.now + air + daze;
    this.slips++;
    this.host.cues?.emit("iceSlip", x[i], z[i]);
  }

  /** Those who have lain long enough are on their feet again. */
  private getUp(now: number): void {
    const { swarm } = this.host;
    for (let k = this.down - 1; k >= 0; k--) {
      if (now < this.downUntil[k]) continue;
      const i = swarm.indexOf(this.downUid[k]);
      this.down--;
      this.downUid[k] = this.downUid[this.down];
      this.downUntil[k] = this.downUntil[this.down];
      if (i >= 0 && swarm.isAlive(i)) swarm.walk(i);
    }
  }
}
