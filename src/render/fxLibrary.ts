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
import * as meteorFall from "pixelfx/fx/fire/meteor";
import * as starFall from "pixelfx/fx/arcane/star-fall";
import * as fireTornado from "pixelfx/fx/fire/fire-tornado";
import * as flamethrower from "pixelfx/fx/fire/flamethrower";
import * as lightningStrike from "pixelfx/fx/lightning/lightning-strike";
import * as ballLightning from "pixelfx/fx/lightning/ball-lightning";
import * as empBlast from "pixelfx/fx/scifi/emp-blast";
import * as iceShatter from "pixelfx/fx/ice/ice-shatter";
import * as blizzardVortex from "pixelfx/fx/ice/blizzard-vortex";
import * as parry from "pixelfx/fx/impacts/parry";
import * as arcaneBeam from "pixelfx/fx/arcane/arcane-beam";
import * as holyPillar from "pixelfx/fx/holy/holy-pillar";
import * as runeCircle from "pixelfx/fx/arcane/rune-circle";
import * as hammerSmash from "pixelfx/fx/melee/hammer-smash";
import * as scytheReap from "pixelfx/fx/melee/scythe-reap";
import * as quake from "pixelfx/fx/nature/quake";
import * as thunderclap from "pixelfx/fx/lightning/thunderclap";
import * as dirtExplosion from "pixelfx/fx/explosions/dirt-explosion";
import * as fireworkBurst from "pixelfx/fx/explosions/firework-burst";
import * as spearSweep from "pixelfx/fx/melee/spear-sweep";
import * as haste from "pixelfx/fx/status/haste";
import * as resurrection from "pixelfx/fx/holy/resurrection";
import * as implosion from "pixelfx/fx/explosions/implosion";
import * as comboCounter from "pixelfx/fx/ui/combo-counter";
import * as divineShield from "pixelfx/fx/holy/divine-shield";
import * as forceField from "pixelfx/fx/scifi/force-field";
import * as uppercut from "pixelfx/fx/melee/uppercut";
import * as healAoe from "pixelfx/fx/holy/heal-aoe";
import * as lifeSteal from "pixelfx/fx/shadow/life-steal";
import * as critNumber from "pixelfx/fx/ui/crit-number";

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
  // The second batch (decision 58): the rest of the evolved forms and the passives' awakenings.
  // Costs measured as above over each response's life (after its start); heavy ones capped at one.
  meteorFall: { mod: meteorFall, cost: 1.6, cap: 1 },
  starFall: { mod: starFall, cost: 0.5, cap: 2 },
  fireTornado: { mod: fireTornado, cost: 1.2, cap: 1 },
  flamethrower: { mod: flamethrower, cost: 1.2, cap: 1 },
  lightningStrike: { mod: lightningStrike, cost: 1.3, cap: 1 },
  ballLightning: { mod: ballLightning, cost: 0.2, cap: 3 },
  empBlast: { mod: empBlast, cost: 0.8, cap: 2 },
  iceShatter: { mod: iceShatter, cost: 1.3, cap: 2 },
  blizzardVortex: { mod: blizzardVortex, cost: 1.1, cap: 2 },
  parry: { mod: parry, cost: 0.08, cap: 4 },
  arcaneBeam: { mod: arcaneBeam, cost: 1.1, cap: 1 },
  holyPillar: { mod: holyPillar, cost: 1.2, cap: 2 },
  runeCircle: { mod: runeCircle, cost: 1, cap: 1 },
  hammerSmash: { mod: hammerSmash, cost: 0.6, cap: 1 },
  scytheReap: { mod: scytheReap, cost: 0.9, cap: 2 },
  quake: { mod: quake, cost: 1, cap: 3 },
  thunderclap: { mod: thunderclap, cost: 0.6, cap: 1 },
  dirtExplosion: { mod: dirtExplosion, cost: 1.6, cap: 1 },
  fireworkBurst: { mod: fireworkBurst, cost: 0.7, cap: 1 },
  spearSweep: { mod: spearSweep, cost: 0.45, cap: 4 },
  haste: { mod: haste, cost: 0.2, cap: 1 },
  resurrection: { mod: resurrection, cost: 0.85, cap: 1 },
  implosion: { mod: implosion, cost: 0.65, cap: 1 },
  comboCounter: { mod: comboCounter, cost: 0.55, cap: 1 },
  divineShield: { mod: divineShield, cost: 0.55, cap: 1 },
  forceField: { mod: forceField, cost: 0.75, cap: 2 },
  uppercut: { mod: uppercut, cost: 0.15, cap: 3 },
  healAoe: { mod: healAoe, cost: 0.45, cap: 2 },
  lifeSteal: { mod: lifeSteal, cost: 0.08, cap: 1 },
  critNumber: { mod: critNumber, cost: 0.65, cap: 2 },
} as const satisfies Record<string, FxEntry>;

export type FxId = keyof typeof FX_LIBRARY;
