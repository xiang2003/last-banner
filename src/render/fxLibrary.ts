import type { FxModule } from "pixelfx";
import * as levelUp from "pixelfx/fx/ui/level-up";
import * as damageNumber from "pixelfx/fx/ui/damage-number";
import * as manaBurst from "pixelfx/fx/arcane/mana-burst";
import * as bigExplosion from "pixelfx/fx/explosions/big-explosion";
import * as plasmaExplosion from "pixelfx/fx/explosions/plasma-explosion";
import * as fireRing from "pixelfx/fx/fire/fire-ring";
import * as heal from "pixelfx/fx/holy/heal";
import * as smite from "pixelfx/fx/holy/smite";
import * as frostNova from "pixelfx/fx/ice/frost-nova";
import * as snowflakeBurst from "pixelfx/fx/ice/snowflake-burst";
import * as bluntHit from "pixelfx/fx/impacts/blunt-hit";
import * as bulletImpact from "pixelfx/fx/impacts/bullet-impact";
import * as critHit from "pixelfx/fx/impacts/crit-hit";
import * as groundSlam from "pixelfx/fx/impacts/ground-slam";
import * as heavyLanding from "pixelfx/fx/impacts/heavy-landing";
import * as hitSpark from "pixelfx/fx/impacts/hit-spark";
import * as shieldBlock from "pixelfx/fx/impacts/shield-block";
import * as zapHit from "pixelfx/fx/lightning/zap-hit";
import * as spinSlash from "pixelfx/fx/melee/spin-slash";
import * as swordSlash from "pixelfx/fx/melee/sword-slash";
import * as rootSnare from "pixelfx/fx/nature/root-snare";
import * as chestOpen from "pixelfx/fx/pickups/chest-open";
import * as collectBurst from "pixelfx/fx/pickups/collect-burst";
import * as darkExplosion from "pixelfx/fx/shadow/dark-explosion";
import * as graspingHands from "pixelfx/fx/shadow/grasping-hands";
import * as poof from "pixelfx/fx/spawn/poof";
import * as thrust from "pixelfx/fx/melee/thrust";
import * as heavyCleave from "pixelfx/fx/melee/heavy-cleave";
import * as doubleSlash from "pixelfx/fx/melee/double-slash";
import * as smallExplosion from "pixelfx/fx/explosions/small-explosion";
import * as sunburst from "pixelfx/fx/holy/sunburst";
import * as sporeBurst from "pixelfx/fx/nature/spore-burst";
import * as acidSplash from "pixelfx/fx/nature/acid-splash";
import * as toxicPuddle from "pixelfx/fx/nature/toxic-puddle";
import * as flamePillar from "pixelfx/fx/fire/flame-pillar";
import * as rage from "pixelfx/fx/status/rage";

/**
 * The pixelfx effects the game uses. `scripts/sync-pixelfx.mjs` reads the import list above to
 * know which effect files to copy into third_party/pixelfx, so an effect is added by importing it
 * here.
 *
 * `cost` is the effect's average draw time in milliseconds (measured in Node, one at a time); the
 * layer keeps the sum of live costs under a budget. `cap` is how many may play at once.
 */
export interface FxEntry {
  readonly mod: FxModule;
  readonly cost: number;
  readonly cap: number;
}

export const FX_LIBRARY = {
  hitSpark: { mod: hitSpark, cost: 0.03, cap: 10 },
  bluntHit: { mod: bluntHit, cost: 0.18, cap: 4 },
  critHit: { mod: critHit, cost: 0.13, cap: 6 },
  groundSlam: { mod: groundSlam, cost: 0.7, cap: 2 },
  zapHit: { mod: zapHit, cost: 0.12, cap: 6 },
  poof: { mod: poof, cost: 0.09, cap: 6 },
  collectBurst: { mod: collectBurst, cost: 0.05, cap: 4 },
  bigExplosion: { mod: bigExplosion, cost: 1.5, cap: 1 },
  darkExplosion: { mod: darkExplosion, cost: 1.2, cap: 2 },
  manaBurst: { mod: manaBurst, cost: 0.33, cap: 3 },
  smite: { mod: smite, cost: 0.25, cap: 4 },
  heal: { mod: heal, cost: 0.14, cap: 3 },
  frostNova: { mod: frostNova, cost: 0.32, cap: 1 },
  snowflakeBurst: { mod: snowflakeBurst, cost: 0.12, cap: 4 },
  // Two: the whirl and an evolved axe or blade storm may spin at once.
  spinSlash: { mod: spinSlash, cost: 0.39, cap: 2 },
  levelUp: { mod: levelUp, cost: 0.25, cap: 1 },
  chestOpen: { mod: chestOpen, cost: 0.37, cap: 2 },
  damageNumber: { mod: damageNumber, cost: 0.06, cap: 6 },
  // Soldiers' skills.
  swordSlash: { mod: swordSlash, cost: 0.22, cap: 3 },
  bulletImpact: { mod: bulletImpact, cost: 0.02, cap: 8 },
  plasmaExplosion: { mod: plasmaExplosion, cost: 0.48, cap: 2 },
  heavyLanding: { mod: heavyLanding, cost: 0.33, cap: 2 },
  graspingHands: { mod: graspingHands, cost: 0.44, cap: 1 },
  fireRing: { mod: fireRing, cost: 0.51, cap: 2 },
  rootSnare: { mod: rootSnare, cost: 0.33, cap: 2 },
  shieldBlock: { mod: shieldBlock, cost: 0.23, cap: 2 },
  // Evolved forms' own looks (decision 55). Long ones are cut short by their response's `life`,
  // and costs averaged over that.
  thrust: { mod: thrust, cost: 0.05, cap: 4 },
  heavyCleave: { mod: heavyCleave, cost: 0.35, cap: 2 },
  doubleSlash: { mod: doubleSlash, cost: 0.75, cap: 2 },
  smallExplosion: { mod: smallExplosion, cost: 0.85, cap: 1 },
  sunburst: { mod: sunburst, cost: 0.37, cap: 1 },
  sporeBurst: { mod: sporeBurst, cost: 0.4, cap: 2 },
  acidSplash: { mod: acidSplash, cost: 0.13, cap: 3 },
  toxicPuddle: { mod: toxicPuddle, cost: 0.2, cap: 2 },
  flamePillar: { mod: flamePillar, cost: 0.9, cap: 1 },
  rage: { mod: rage, cost: 0.1, cap: 1 },
} as const satisfies Record<string, FxEntry>;

export type FxId = keyof typeof FX_LIBRARY;
