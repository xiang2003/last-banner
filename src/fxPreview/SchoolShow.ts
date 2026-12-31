import type * as THREE from "three";
import { FEAST, type SchoolId } from "../content/schools";
import { DamageMeter } from "../game/DamageMeter";
import type { MoveVector } from "../game/Input";
import { ruleOf, type SchoolHost, type SchoolRule } from "../game/schools";
import { DrawnSword } from "../game/schools/DrawnSword";
import { Feast } from "../game/schools/Feast";
import { Stakes } from "../game/schools/Stakes";
import { SchoolView } from "../render/SchoolView";

type Parts = Pick<SchoolHost, "hero" | "swarm" | "army" | "cues" | "baseHp" | "now">;

/** A blow is meant for the hero so often (s), and is worth so much. */
const STRUCK = { every: 3.2, for: 24 } as const;
/** 居合: he runs for so long, and stands for so long (s). */
const RUNS = 4.6;
const STANDS = 1.1;
/** 加注: so many cards are won, so often (s). */
const WINS = { cards: 3, every: 2.6 } as const;

/** 流派 on the gallery's card: its rule as it is in a run, with somebody to strike the hero and cards to win. */
export class SchoolShow {
  readonly rule: SchoolRule;
  readonly group: THREE.Group;
  private readonly view: SchoolView;
  private clock = 0;

  constructor(
    private readonly school: SchoolId,
    private readonly parts: Parts,
  ) {
    this.rule = ruleOf(school, {
      ...parts,
      meter: new DamageMeter(),
      level: () => 1,
      arms: () => 5,
      rng: Math.random,
      floor: () => null,
    });
    this.view = new SchoolView({ school: this.rule }, parts.swarm);
    this.group = this.view.group;
  }

  /** Where the hero goes, if the rule asks for more than running round (`move`). */
  steer(move: MoveVector): MoveVector {
    const { rule, school } = this;
    if (school === "oath") return { x: 0, z: 0 };
    if (rule instanceof DrawnSword && this.clock % (RUNS + STANDS) > RUNS) return { x: 0, z: 0 };
    if (rule instanceof Feast && rule.barrels.length > 0 && rule.barrels[0].age > 1) {
      const { x, z } = this.parts.hero.position;
      const [dx, dz] = [rule.barrels[0].x - x, rule.barrels[0].z - z];
      const d = Math.hypot(dx, dz) || 1;
      return { x: dx / d, z: dz / d };
    }
    return move;
  }

  fell(x: number, z: number): void {
    this.rule.fell?.(x, z);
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
    rule.update(dt, move);
    const { x, z } = parts.hero.position;
    this.view.update(parts.now(), { x, z }, false);
  }
}
