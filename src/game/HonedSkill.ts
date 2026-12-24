import type { SkillBonus, TurnId } from "../content/affixes";
import type { FusionId } from "../content/fusions";
import type { Effects } from "../render/Effects";
import type { EnemySwarm } from "./EnemySwarm";
import { cadenceOf, castOf, isSteady, TurnedSkill, type Cast, type TurnContext } from "./turns";
import type { Cadence, Weapon } from "./weapons";
import { formed } from "./weapons/formed";

/** Who and what a honed skill is cast among. */
export interface Hands {
  swarm: EnemySwarm;
  time: { readonly value: number };
  effects?: Effects;
  /** 軍魂: the strongest soldier on their feet, or null. */
  champion: () => { readonly x: number; readonly z: number } | null;
}

/**
 * 詞墜: one of the hero's skills as the lines of the equipment worn have changed it: its numbers, what
 * its blows lead to (turns.ts), and how it is cast. One of these lasts as long as the skill keeps its
 * form; it wields whatever fights in the skill's slot (the weapon, and its 殘響).
 */
export class HonedSkill {
  /** How it is cast. */
  readonly cast: Cast;
  /** The same in a form that never pauses. */
  private readonly steady: Cast;
  /** The turn whose colour the skill has taken on. */
  readonly dye: TurnId | null;
  private readonly turned: TurnedSkill;
  /** 連珠: how far each weapon is through its burst. */
  private readonly bursts = new Map<Weapon, Cadence>();
  /** 軍魂: for each weapon the same one in a soldier's hands. */
  private readonly twins = new Map<Weapon, Weapon>();

  constructor(
    { ...bonus }: SkillBonus,
    /** What the skill was fused into when this was made. */
    readonly fusion: FusionId | undefined,
    private readonly hands: Hands,
  ) {
    this.cast = castOf(bonus);
    this.steady = castOf(bonus, true);
    this.turned = new TurnedSkill(bonus.turns, hands.swarm, hands.time);
    this.dye = [...bonus.turns.keys()].at(-1) ?? null;
  }

  /** These fight in its slot now, at these levels. */
  match(weapons: readonly Weapon[], ctx: TurnContext): void {
    if (this.cast.legion === 0) return;
    for (const [of, twin] of this.twins) {
      if (weapons.includes(of)) continue;
      twin.clear(ctx);
      this.twins.delete(of);
    }
    for (const of of weapons) {
      let twin = this.twins.get(of);
      if (!twin) this.twins.set(of, (twin = formed(of)));
      twin.level = of.level;
    }
  }

  /** What `w.update` is for a skill without lines. The swarm's multipliers are set for `w` already. */
  wield(w: Weapon, dt: number, ctx: TurnContext): void {
    const { turned } = this;
    const cast = this.castOf(w);
    const { swarm, effects } = this.hands;
    const { areaMul, cooldownMul } = ctx;
    const { damageMul, critChance } = swarm;
    ctx.areaMul = areaMul * cast.area;
    ctx.cooldownMul = cooldownMul * cast.cooldown;
    swarm.damageMul = damageMul * cast.damage;
    if (turned.answers) swarm.onBlow = turned.struck;
    if (effects) effects.dye = this.dye;

    ctx.cadence = this.burst(w);
    w.update(dt, ctx);
    const twin = this.twins.get(w);
    if (twin) this.lend(twin, dt, ctx);

    ctx.cadence = undefined;
    ctx.areaMul = areaMul;
    ctx.cooldownMul = cooldownMul;
    swarm.onBlow = undefined;
    // What its turns do has been multiplied already.
    swarm.damageMul = 1;
    swarm.critChance = 0;
    turned.step(dt, ctx);
    swarm.damageMul = damageMul;
    swarm.critChance = critChance;
    if (effects) effects.dye = null;
  }

  /** What is in flight is gone. */
  clear(ctx: TurnContext): void {
    for (const twin of this.twins.values()) twin.clear(ctx);
  }

  /** 軍魂: `twin` has its turn where the soldier stands: all it asks of the hero's place it asks of theirs. */
  private lend(twin: Weapon, dt: number, ctx: TurnContext): void {
    const { swarm, effects, champion } = this.hands;
    const { heroX, heroZ } = ctx;
    const soldier = champion();
    if (!soldier) return twin.clear(ctx);
    ctx.heroX = soldier.x;
    ctx.heroZ = soldier.z;
    ctx.power = this.cast.legion;
    swarm.damageMul *= this.cast.legion;
    if (effects) effects.caster = soldier;
    ctx.cadence = this.burst(twin);
    twin.update(dt, ctx);
    if (effects) effects.caster = null;
    ctx.power = 1;
    ctx.heroX = heroX;
    ctx.heroZ = heroZ;
  }

  private castOf(w: Weapon): Cast {
    return isSteady(w) ? this.steady : this.cast;
  }

  private burst(of: Weapon): Cadence | undefined {
    const cadence = this.bursts.get(of) ?? cadenceOf(this.castOf(of));
    if (cadence) this.bursts.set(of, cadence);
    return cadence;
  }
}
