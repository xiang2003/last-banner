import { TURN_RULES, type SkillBonus, type TurnId } from "../content/affixes";
import type { FormId } from "../content/evolutions";
import type { FusionId } from "../content/fusions";
import type { EnemySwarm } from "./EnemySwarm";
import type { Cadence, CombatContext, Weapon } from "./weapons/Weapon";

/** What a turned skill acts on, besides what every weapon does. */
export interface TurnContext extends CombatContext {
  /** The HP of a common enemy just now. */
  commonHp: number;
  /** Drops a gem worth `worth` of those a common enemy leaves. */
  gem?: (x: number, z: number, worth: number) => void;
}

/** Shares `amount` out among the enemies within `r` of (x, z); of fewer than `least` none gets more for it. */
function shareOut(swarm: EnemySwarm, x: number, z: number, r: number, amount: number, least: number): void {
  let near = 0;
  swarm.forEachAliveInRadius(x, z, r, () => near++);
  const each = amount / Math.max(near, least);
  // (From where they stand: none of this pushes anyone.)
  swarm.forEachAliveInRadius(x, z, r, (i) => swarm.damage(i, each, swarm.x[i], swarm.z[i]));
}

/** One turn on one skill: it stores up what the skill deals, and lets it go every so often. */
abstract class Act {
  /** Damage dealt since the last time, and where the last blow of it landed. */
  protected stored = 0;
  protected x = 0;
  protected z = 0;
  private readyAt = 0;

  /** `times`: on how many of the pieces worn the turn is. */
  constructor(
    protected readonly times: number,
    private readonly every: number,
  ) {}

  struck(i: number, dealt: number, _died: boolean, swarm: EnemySwarm, _now: number): void {
    this.stored += dealt;
    this.x = swarm.x[i];
    this.z = swarm.z[i];
  }

  step(_dt: number, ctx: TurnContext): void {
    if (ctx.now < this.readyAt || !this.due()) return;
    this.readyAt = ctx.now + this.every;
    const { stored } = this;
    this.stored = 0;
    this.act(stored, ctx);
  }

  protected due(): boolean {
    return this.stored > 0;
  }

  protected abstract act(stored: number, ctx: TurnContext): void;
}

/** 霜噬: whoever is struck is slowed, and now and then all round the blow are frozen fast. */
class Frost extends Act {
  constructor(times: number) {
    super(times, TURN_RULES.frost.every);
  }

  override struck(i: number, dealt: number, died: boolean, swarm: EnemySwarm, now: number): void {
    super.struck(i, dealt, died, swarm, now);
    if (!died) swarm.chill(i, now + TURN_RULES.frost.chill);
  }

  protected act(stored: number, { swarm, cues, now }: TurnContext): void {
    const { radius, hold, share } = TURN_RULES.frost;
    const { x, z } = this;
    swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.root(i, now + hold));
    shareOut(swarm, x, z, radius, stored * share * this.times, 1);
    cues?.emit("turnFrost", x, z, radius);
  }
}

/** 引雷: lightning strikes those nearest to the blow. */
class Storm extends Act {
  private readonly near = new Int32Array(TURN_RULES.storm.bolts);

  constructor(times: number) {
    super(times, TURN_RULES.storm.every);
  }

  protected act(stored: number, { swarm, cues }: TurnContext): void {
    const { bolts, range, share } = TURN_RULES.storm;
    const found = swarm.nearestAlive(this.x, this.z, bolts, range, this.near);
    const each = (stored * share * this.times) / found;
    for (let k = 0; k < found; k++) {
      const i = this.near[k];
      const x = swarm.x[i];
      const z = swarm.z[i];
      cues?.emit("turnBolt", x, z);
      swarm.damage(i, each, x, z);
    }
  }
}

/** 燎原: the ground burns where the blow fell. */
class Blaze extends Act {
  private readonly patches: { x: number; z: number; next: number; ticks: number; dose: number }[] = [];

  constructor(times: number) {
    super(times, TURN_RULES.blaze.every);
  }

  override step(dt: number, ctx: TurnContext): void {
    const { radius, tick } = TURN_RULES.blaze;
    super.step(dt, ctx);
    for (let k = this.patches.length - 1; k >= 0; k--) {
      const p = this.patches[k];
      if (ctx.now < p.next) continue;
      p.next += tick;
      shareOut(ctx.swarm, p.x, p.z, radius, p.dose, 1);
      if (--p.ticks <= 0) this.patches.splice(k, 1);
    }
  }

  protected act(stored: number, { cues, now }: TurnContext): void {
    const { seconds, tick, share, radius, patches } = TURN_RULES.blaze;
    const { x, z } = this;
    const ticks = Math.round(seconds / tick);
    if (this.patches.length >= patches) this.patches.shift();
    this.patches.push({ x, z, next: now + tick, ticks, dose: (stored * share * this.times) / ticks });
    cues?.emit("turnBlaze", x, z, radius, seconds);
  }
}

/** 爆裂: whom the skill fells goes up in a blast. */
class Burst extends Act {
  /** Where they fell (x, z pairs). */
  private readonly fallen: number[] = [];

  constructor(times: number) {
    super(times, TURN_RULES.burst.every);
  }

  override struck(i: number, dealt: number, died: boolean, swarm: EnemySwarm, now: number): void {
    super.struck(i, dealt, died, swarm, now);
    if (died && this.fallen.length < TURN_RULES.burst.most * 2) this.fallen.push(this.x, this.z);
  }

  protected override due(): boolean {
    return this.fallen.length > 0;
  }

  protected act(stored: number, { swarm, cues }: TurnContext): void {
    const { radius, share } = TURN_RULES.burst;
    const each = (stored * share * this.times * 2) / this.fallen.length;
    for (let k = 0; k < this.fallen.length; k += 2) {
      const [x, z] = [this.fallen[k], this.fallen[k + 1]];
      shareOut(swarm, x, z, radius, each, 2);
      cues?.emit("turnBurst", x, z, radius);
    }
    this.fallen.length = 0;
  }
}

/** 漩渦: the ground turns where the blow fell, and drags them together. */
class Vortex extends Act {
  private cx = 0;
  private cz = 0;
  private left = 0;

  constructor(times: number) {
    super(times, TURN_RULES.vortex.every);
  }

  override step(dt: number, ctx: TurnContext): void {
    super.step(dt, ctx);
    if (this.left <= 0) return;
    this.left -= dt;
    const { radius, pull, eye } = TURN_RULES.vortex;
    const { swarm } = ctx;
    swarm.forEachAliveInRadius(this.cx, this.cz, radius, (i) => {
      const dx = this.cx - swarm.x[i];
      const dz = this.cz - swarm.z[i];
      const d = Math.hypot(dx, dz);
      if (d <= eye) return;
      // (Whoever is hard to push is hard to pull: bosses barely move.)
      const by = Math.min(d - eye, pull * swarm.kinds[swarm.kind[i]].knockback * dt) / d;
      swarm.x[i] += dx * by;
      swarm.z[i] += dz * by;
    });
  }

  protected act(stored: number, { swarm, cues }: TurnContext): void {
    const { radius, seconds, share } = TURN_RULES.vortex;
    this.cx = this.x;
    this.cz = this.z;
    this.left = seconds;
    shareOut(swarm, this.x, this.z, radius, stored * share * this.times, 1);
    cues?.emit("turnVortex", this.x, this.z, radius, seconds);
  }
}

/** 汲血: what the skill takes from them comes back to the hero as life. */
class Leech extends Act {
  constructor(times: number) {
    super(times, TURN_RULES.leech.every);
  }

  protected act(stored: number, { heal, cues, commonHp, heroX, heroZ }: TurnContext): void {
    const { heal: worth, perSecond, every } = TURN_RULES.leech;
    const amount = Math.min((stored / commonHp) * worth, perSecond * every) * this.times;
    heal?.(amount);
    cues?.emit("turnLeech", heroX, heroZ, 1.2, amount);
  }
}

/** 點金: every so many of those the skill fells leave a gem worth several. */
class Gold extends Act {
  private kills = 0;

  constructor(times: number) {
    super(times, 0);
  }

  override struck(i: number, dealt: number, died: boolean, swarm: EnemySwarm, now: number): void {
    super.struck(i, dealt, died, swarm, now);
    if (died) this.kills += this.times;
  }

  protected override due(): boolean {
    return this.kills >= TURN_RULES.gold.kills;
  }

  protected act(_stored: number, { gem, cues }: TurnContext): void {
    this.kills -= TURN_RULES.gold.kills;
    gem?.(this.x, this.z, TURN_RULES.gold.worth);
    cues?.emit("turnGold", this.x, this.z);
  }
}

/** The turns that answer the skill's blows; the others change how it is cast (`cast`). */
const ACTS: Partial<Record<TurnId, new (times: number) => Act>> = {
  frost: Frost,
  storm: Storm,
  blaze: Blaze,
  burst: Burst,
  vortex: Vortex,
  leech: Leech,
  gold: Gold,
};

/** 質變: what the blows of one skill lead to, as its turns have it. */
export class TurnedSkill {
  private readonly acts: Act[] = [];

  constructor(
    turns: ReadonlyMap<TurnId, number>,
    private readonly swarm: EnemySwarm,
    private readonly time: { readonly value: number },
  ) {
    for (const [id, times] of turns) {
      const Turn = ACTS[id];
      if (Turn) this.acts.push(new Turn(times));
    }
  }

  /** Whether any of its turns answers its blows. */
  get answers(): boolean {
    return this.acts.length > 0;
  }

  /** (For `EnemySwarm.onBlow`, while the skill is being wielded.) */
  readonly struck = (i: number, dealt: number, died: boolean): void => {
    for (const act of this.acts) act.struck(i, dealt, died, this.swarm, this.time.value);
  };

  /** After the skill has had its turn. What this hurts counts as the skill's, but stores up nothing. */
  step(dt: number, ctx: TurnContext): void {
    for (const act of this.acts) act.step(dt, ctx);
  }
}

/** How a skill is cast once its lines are counted in. */
export interface Cast {
  damage: number;
  cooldown: number;
  area: number;
  shots: number;
  /** 連珠: how many times it goes off each time (1: as ever). */
  casts: number;
  /** 軍魂: how strongly a soldier casts it too (0: not at all). */
  legion: number;
}

/**
 * Forms and fused skills that never pause between casts, or of which there is only ever one on the field:
 * 連珠 has nothing to repeat there, and makes them as much stronger instead.
 */
const STEADY: ReadonlySet<FormId | FusionId | undefined> = new Set<FormId | FusionId | undefined>([
  "bladeStorm",
  "flamethrower",
  "ballLightning",
  "permafrost",
  "blizzard",
  "beam",
  "singularity",
  "sanctuary",
  "lanceFlurry",
  "bloodTornado",
  "abyssRift",
  "pilgrimLight",
  "stillTime",
  "frostfire",
  "constellation",
]);
export const isSteady = ({ fusion, form }: Pick<Weapon, "fusion" | "form">): boolean =>
  STEADY.has(fusion ?? form);

/** What a skill's lines make of it; `steady`: in a form of that kind. */
export function castOf({ damage, cooldown, area, shots, turns }: SkillBonus, steady = false): Cast {
  const { giant, volley, legion } = TURN_RULES;
  const big = turns.get("giant") ?? 0;
  const quick = turns.get("volley") ?? 0;
  // All its casts together are worth so much more than one; each is worth its part of that.
  const casts = steady ? 1 : 1 + (volley.casts - 1) * quick;
  const each = (1 + (volley.casts * volley.power - 1) * quick) / casts;
  return {
    damage: damage * (1 + (giant.damage - 1) * big) * each,
    cooldown: cooldown * (1 + (giant.cooldown - 1) * big),
    area: area * (1 + (giant.area - 1) * big),
    shots,
    casts,
    legion: legion.power * (turns.get("legion") ?? 0),
  };
}

export const cadenceOf = ({ casts }: Cast): Cadence | undefined =>
  casts > 1 ? { casts, left: casts, gap: TURN_RULES.volley.gap } : undefined;
