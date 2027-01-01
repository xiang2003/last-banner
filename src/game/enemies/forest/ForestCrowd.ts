import type { EnemyId } from "../../../content/enemies";
import type { EnemySwarm } from "../../EnemySwarm";
import type { Hazards } from "../../Hazards";
import { firstStep, Ways, type Way } from "../ways";
import { antlerArcher, drawing } from "./antlerArcher";
import { elderTreant } from "./elderTreant";
import { forester } from "./forester";
import { leafSeer, tend } from "./leafSeer";
import { gather, muster, stagRider } from "./stagRider";
import type { ForestStep } from "./step";
import { Thorns } from "./Thorns";
import { treeling, treelingFell, treelingRises, treelingSeen } from "./treeling";

/** Who of the forest moves in a way of its own. */
const WAYS: Partial<Record<EnemyId, Way<ForestStep>>> = {
  forester: { step: forester },
  treeling: { step: treeling, seen: treelingSeen, fell: treelingFell, rises: treelingRises },
  antlerArcher: { step: antlerArcher, busy: drawing },
  leafSeer: { step: leafSeer },
  stagRider: { step: stagRider, comes: gather },
  elderTreant: { step: elderTreant, also: true },
};

/** 千年古森's crowd. */
export class ForestCrowd extends Ways<ForestStep> {
  constructor(swarm: EnemySwarm, hazards: Hazards) {
    super(
      {
        ...firstStep(swarm, hazards),
        thorns: new Thorns(swarm, hazards),
        grown: 0,
        bonds: [],
        herds: [],
        shaken: [],
      },
      WAYS,
    );
  }

  override forget(): void {
    super.forget();
    const { bonds, herds, shaken, thorns } = this.c;
    bonds.length = herds.length = shaken.length = 0;
    thorns.forget();
  }

  override prepare(dt: number, now: number, baseHp: number): void {
    const { c } = this;
    c.grown = 0;
    super.prepare(dt, now, baseHp);
    tend(c);
    muster(c);
    c.thorns.update(now);
  }
}
