import type * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { FEAST, FORGE, type SchoolId } from "../content/schools";
import { DamageMeter } from "../game/DamageMeter";
import type { MoveVector } from "../game/Input";
import { ruleOf, type SchoolHost, type SchoolRule } from "../game/schools";
import { BloodFrenzy } from "../game/schools/BloodFrenzy";
import { DraggedBomb } from "../game/schools/DraggedBomb";
import { DrawnSword } from "../game/schools/DrawnSword";
import { Feast } from "../game/schools/Feast";
import { Forge } from "../game/schools/Forge";
import { Shade } from "../game/schools/Shade";
import { Stakes } from "../game/schools/Stakes";
import { Vanguard } from "../game/schools/Vanguard";
import { SchoolView } from "../render/SchoolView";

type Parts = Pick<SchoolHost, "hero" | "swarm" | "army" | "cues" | "baseHp" | "now">;

/** A blow is meant for the hero so often (s), and is worth so much. */
const STRUCK = { every: 3.2, for: 24 } as const;
/** 居合: he runs for so long, and stands for so long (s). */
const RUNS = 4.6;
const STANDS = 1.1;
/** 加注: so many cards are won, so often (s). */
const WINS = { cards: 3, every: 2.6 } as const;
/** 先鋒 and 影舞 go to and fro: so long each way (s). */
const LEGS = { vanguard: 4, shade: 2.3 } as const;
/** 血戰: how much blood he has left, one after the other, for so long each (s). */
const BLED = { shares: [0.6, 0.38, 0.17], each: 2.8 } as const;
/** 滾雷: so far it has rolled when the curtain rises (m). */
const ROLLED = 18;

/** 流派 on the gallery's card: its rule as it is in a run, with somebody to strike the hero and cards to win. */
export class SchoolShow {
  readonly rule: SchoolRule;
  readonly group: THREE.Group;
  private readonly view: SchoolView;
  private clock = 0;

  constructor(
    private readonly school: SchoolId,
    private readonly parts: Parts,
    /** The hero's model, for a school with another of him. */
    source?: UnitSource,
  ) {
    this.rule = ruleOf(school, {
      ...parts,
      meter: new DamageMeter(),
      level: () => 1,
      arms: () => 5,
      rng: Math.random,
      floor: () => null,
      bones: () => -1,
    });
    this.view = new SchoolView({ school: this.rule }, parts.swarm);
    if (source) this.view.wear(source);
    this.group = this.view.group;
  }

  /** Where the hero goes, if the rule asks for more than running round (`move`). */
  steer(move: MoveVector): MoveVector {
    const { rule, school } = this;
    if (school === "oath") return { x: 0, z: 0 };
    if (rule instanceof DrawnSword && this.clock % (RUNS + STANDS) > RUNS) return { x: 0, z: 0 };
    if (rule instanceof Vanguard || rule instanceof Shade) {
      const leg = rule instanceof Vanguard ? LEGS.vanguard : LEGS.shade;
      return { x: this.clock % (2 * leg) < leg ? 1 : -1, z: 0 };
    }
    const { errand } = this.rule;
    if (errand) {
      const { x, z } = this.parts.hero.position;
      const [dx, dz] = [errand.x - x, errand.z - z];
      const d = Math.hypot(dx, dz);
      return d < 0.8 ? { x: 0, z: 0 } : { x: dx / d, z: dz / d };
    }
    return move;
  }

  fell(x: number, z: number, i: number): void {
    this.rule.fell?.(x, z, i);
  }

  /** His weapon has gone off. */
  cast(): void {
    this.rule.cast?.();
  }

  update(dt: number, move: MoveVector): void {
    const { rule, parts } = this;
    const was = this.clock;
    this.clock += dt;
    const comes = (every: number) => Math.floor(this.clock / every) > Math.floor(was / every);
    if (comes(STRUCK.every)) rule.hurt?.(STRUCK.for);
    if (rule instanceof Stakes && comes(WINS.every)) rule.won(WINS.cards);
    // (The first barrel need not be waited for.)
    if (rule instanceof Feast && was === 0) rule["due"] = FEAST.first * 0.1;
    if (rule instanceof Forge && was === 0) rule["due"] = FORGE.first * 0.1;
    if (rule instanceof DraggedBomb && rule.ball?.rolled === 0) rule.ball.rolled = ROLLED;
    if (rule instanceof BloodFrenzy) {
      const { hero } = parts;
      hero.hp = hero.maxHp * BLED.shares[Math.floor(this.clock / BLED.each) % BLED.shares.length];
    }
    rule.update(dt, move);
    const { x, z } = parts.hero.position;
    this.view.prepare();
    this.view.update(parts.now(), { x, z }, false);
  }
}
