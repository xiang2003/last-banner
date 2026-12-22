import type { FxModule } from "pixelfx";
import * as levelUp from "pixelfx/fx/ui/level-up";
import * as damageNumber from "pixelfx/fx/ui/damage-number";
import * as manaBurst from "pixelfx/fx/arcane/mana-burst";
import * as bigExplosion from "pixelfx/fx/explosions/big-explosion";
import * as fireRing from "pixelfx/fx/fire/fire-ring";
import * as heal from "pixelfx/fx/holy/heal";
import * as smite from "pixelfx/fx/holy/smite";
import * as critHit from "pixelfx/fx/impacts/crit-hit";
import * as heavyLanding from "pixelfx/fx/impacts/heavy-landing";
import * as hitSpark from "pixelfx/fx/impacts/hit-spark";
import * as shieldBlock from "pixelfx/fx/impacts/shield-block";
import * as rootSnare from "pixelfx/fx/nature/root-snare";
import * as chestOpen from "pixelfx/fx/pickups/chest-open";
import * as collectBurst from "pixelfx/fx/pickups/collect-burst";
import * as darkExplosion from "pixelfx/fx/shadow/dark-explosion";
import * as graspingHands from "pixelfx/fx/shadow/grasping-hands";
import * as poof from "pixelfx/fx/spawn/poof";
import * as smallExplosion from "pixelfx/fx/explosions/small-explosion";
import * as sunburst from "pixelfx/fx/holy/sunburst";
import * as rage from "pixelfx/fx/status/rage";
import * as blizzardVortex from "pixelfx/fx/ice/blizzard-vortex";
import * as dirtExplosion from "pixelfx/fx/explosions/dirt-explosion";
import * as fireworkBurst from "pixelfx/fx/explosions/firework-burst";
import * as haste from "pixelfx/fx/status/haste";
import * as resurrection from "pixelfx/fx/holy/resurrection";
import * as implosion from "pixelfx/fx/explosions/implosion";
import * as comboCounter from "pixelfx/fx/ui/combo-counter";
import * as divineShield from "pixelfx/fx/holy/divine-shield";
import * as forceField from "pixelfx/fx/scifi/force-field";
import * as uppercut from "pixelfx/fx/melee/uppercut";
import * as healAoe from "pixelfx/fx/holy/heal-aoe";
import * as critNumber from "pixelfx/fx/ui/crit-number";

/**
 * The pixelfx effects the game uses: drawn from the side, on top of everything, so they are kept for
 * rare moments, star flares, words and numbers; what a skill does on the field is drawn there
 * (spectacles.ts, decision 69). `scripts/sync-pixelfx.mjs` reads the import list above to know which
 * effect files to copy into third_party/pixelfx, so an effect is added by importing it here.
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
  critHit: { mod: critHit, cost: 0.13, cap: 6 },
  poof: { mod: poof, cost: 0.09, cap: 6 },
  collectBurst: { mod: collectBurst, cost: 0.05, cap: 4 },
  bigExplosion: { mod: bigExplosion, cost: 1.5, cap: 1 },
  darkExplosion: { mod: darkExplosion, cost: 1.2, cap: 2 },
  manaBurst: { mod: manaBurst, cost: 0.33, cap: 3 },
  smite: { mod: smite, cost: 0.25, cap: 4 },
  heal: { mod: heal, cost: 0.14, cap: 3 },
  levelUp: { mod: levelUp, cost: 0.25, cap: 1 },
  chestOpen: { mod: chestOpen, cost: 0.37, cap: 2 },
  damageNumber: { mod: damageNumber, cost: 0.06, cap: 6 },
  // Soldiers' skills and the stages' moments.
  heavyLanding: { mod: heavyLanding, cost: 0.33, cap: 2 },
  graspingHands: { mod: graspingHands, cost: 0.44, cap: 1 },
  fireRing: { mod: fireRing, cost: 0.51, cap: 2 },
  rootSnare: { mod: rootSnare, cost: 0.33, cap: 2 },
  shieldBlock: { mod: shieldBlock, cost: 0.23, cap: 2 },
  // Evolved forms and the passives' awakenings (decisions 55 and 58). Long ones are cut short by
  // their response's `life` and costs averaged over that; heavy ones are capped at one.
  smallExplosion: { mod: smallExplosion, cost: 0.85, cap: 1 },
  sunburst: { mod: sunburst, cost: 0.37, cap: 1 },
  rage: { mod: rage, cost: 0.1, cap: 1 },
  blizzardVortex: { mod: blizzardVortex, cost: 1.1, cap: 2 },
  dirtExplosion: { mod: dirtExplosion, cost: 1.6, cap: 1 },
  fireworkBurst: { mod: fireworkBurst, cost: 0.7, cap: 1 },
  haste: { mod: haste, cost: 0.2, cap: 1 },
  resurrection: { mod: resurrection, cost: 0.85, cap: 1 },
  implosion: { mod: implosion, cost: 0.65, cap: 1 },
  comboCounter: { mod: comboCounter, cost: 0.55, cap: 1 },
  divineShield: { mod: divineShield, cost: 0.55, cap: 1 },
  forceField: { mod: forceField, cost: 0.75, cap: 2 },
  uppercut: { mod: uppercut, cost: 0.15, cap: 3 },
  healAoe: { mod: healAoe, cost: 0.45, cap: 2 },
  critNumber: { mod: critNumber, cost: 0.65, cap: 2 },
} as const satisfies Record<string, FxEntry>;

export type FxId = keyof typeof FX_LIBRARY;

/**
 * An actor with nothing to draw. pixelfx plays its status effects (heal, level-up, rage…) on a body,
 * and puts its gallery's stand-in character there when it is given none: a stranger appeared in the
 * middle of every heal. The game's own units already stand there, so every effect gets this instead:
 * the stand-in's size and place, which effects lay themselves out by, without a single pixel.
 */
export const NO_FIGURE = {
  mask: { w: 24, h: 38, data: new Uint8Array(24 * 38) },
  pixels: new Uint32Array(24 * 38),
  x: -12,
  y: -38,
  w: 24,
  h: 38,
  k: 2,
  head: [0, -38],
  chest: [0, -26],
  eyes: [],
};
