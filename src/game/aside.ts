import type { Rng } from "../util/rng";
import type { Banners } from "./Banners";
import type { Chests } from "./Chests";
import type { BossBrain } from "./enemies/bosses";
import type { EnemySwarm } from "./EnemySwarm";
import type { Brambles } from "./forest/Brambles";
import type { Eldertrees } from "./forest/Eldertrees";
import type { Gems } from "./Gems";
import type { Relics } from "./Relics";
import type { SoulCrystals } from "./SoulCrystals";

/** Everything that lies or walks on the battlefield. */
export interface Field {
  swarm: EnemySwarm;
  gems: Gems;
  chests: Chests;
  crystals: SoulCrystals;
  relics: Relics;
  banners: Banners;
  eldertrees: Eldertrees;
  brambles: Brambles;
  /** The brains of the bosses on it. */
  readonly bosses: readonly BossBrain[];
}

/** A brain's own deadlines (its fields named …At, …Until, …By and …Lands) wait along with it. */
function delay(brain: BossBrain, seconds: number): void {
  const fields = brain as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields))
    if (typeof value === "number" && value > 0 && /(At|Until|By|Lands)$/.test(key))
      fields[key] = value + seconds;
}

/**
 * Clear the battlefield while the hero is elsewhere (通天塔, 異界裂縫); the crowd draws from `rng`
 * meanwhile. The function returned lays everything out again as it was, `seconds` later.
 */
export function putFieldAside(field: Field, rng: Rng): (seconds: number) => void {
  const { swarm, gems, chests, crystals, relics, banners, eldertrees, brambles } = field;
  const things = [gems, chests, crystals, relics, banners, eldertrees, brambles].map((t) => t.putAside());
  const crowd = swarm.putAside();
  const { summonCap } = swarm;
  const outside = swarm.useRng(rng);
  return (seconds) => {
    for (const back of things) back();
    crowd(seconds);
    swarm.summonCap = summonCap;
    swarm.useRng(outside);
    for (const brain of field.bosses) delay(brain, seconds);
  };
}
