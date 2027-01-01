import type { EnemyId } from "../../../content/enemies";
import type { EnemySwarm } from "../../EnemySwarm";
import type { Hazards } from "../../Hazards";
import { firstStep, Ways, type Way } from "../ways";
import { boarRider, charging } from "./boarRider";
import { burrow, digging, dwarfMiner } from "./dwarfMiner";
import { frostGrunt } from "./frostGrunt";
import { chanting, frostShaman } from "./frostShaman";
import { iceAxer, throwing } from "./iceAxer";
import { IceWalls, type Block } from "./IceWalls";
import { heaving, mountainBrute } from "./mountainBrute";
import { leaping, ramRider } from "./ramRider";
import { Snowballs, type Ball, type Dizzy } from "./Snowballs";
import { Wedges, type Wedge } from "./Wedges";
import type { FrostStep } from "./step";

/** Who of the frost moves in a way of its own. */
const WAYS: Partial<Record<EnemyId, Way<FrostStep>>> = {
  frostGrunt: { step: frostGrunt, comes: (c, i) => c.wedges.join(c, i) },
  dwarfMiner: { step: dwarfMiner, seen: burrow, busy: digging },
  iceAxer: { step: iceAxer, busy: throwing },
  frostShaman: { step: frostShaman, busy: chanting },
  boarRider: { step: boarRider, busy: charging },
  ramRider: { step: ramRider, busy: leaping },
  mountainBrute: { step: mountainBrute, busy: heaving },
};

/** After a gap this long (s) the hero has been elsewhere (通天塔), or a new run has begun. */
const GAP = 0.5;

/** 霜嶺雪原's crowd. */
export class FrostCrowd extends Ways<FrostStep> {
  constructor(swarm: EnemySwarm, hazards: Hazards) {
    super(
      {
        ...firstStep(swarm, hazards),
        lanes: [],
        ice: new IceWalls(),
        balls: new Snowballs(),
        wedges: new Wedges(),
      },
      WAYS,
    );
  }

  /** The blocks of ice that stand on the field. */
  get blocks(): readonly Block[] {
    return this.c.ice.blocks;
  }

  /** Who walks behind whom. */
  get wedges(): readonly Wedge[] {
    return this.c.wedges.list;
  }

  /** The snowballs under way, and whoever has just been thrown out of one. */
  get balls(): readonly Ball[] {
    return this.c.balls.list;
  }

  get dizzy(): readonly Dizzy[] {
    return this.c.balls.dizzy;
  }

  /** …with the hero at (hx, hz): who is under the snow goes on there whatever else happens. */
  look(dt: number, now: number, baseHp: number, hx: number, hz: number): void {
    if (Math.abs(now - this.c.now) > GAP) this.drop();
    this.c.hx = hx;
    this.c.hz = hz;
    this.prepare(dt, now, baseHp);
    this.c.wedges.muster(this.c);
    this.c.ice.update(this.c);
    this.c.balls.update(this.c);
  }

  override moves(i: number, hx: number, hz: number): boolean {
    const { away, phase, uid } = this.c.swarm;
    // Whoever is inside a snowball does nothing at all. (Under the snow a miner is at one of his steps.)
    if (away[i] === 1 && phase[i] === 0) {
      if (this.c.balls.holds(uid[i])) return true;
      // The ball is gone, and he still thinks he is in it.
      away[i] = 0;
    }
    return super.moves(i, hx, hz);
  }

  override forget(): void {
    super.forget();
    this.drop();
    this.c.wedges.forget();
  }

  /** What was under way is not announced any more: it is over. */
  private drop(): void {
    const { lanes, ice, balls } = this.c;
    lanes.length = ice.blocks.length = balls.list.length = balls.dizzy.length = 0;
  }
}
