import type { FormId } from "../../../content/evolutions";
import type { Weapon } from "../Weapon";
import { ArcaneBeam, Singularity, SplittingMissiles } from "./arcane";
import { AxeStorm, GreatAxe, TwinAxes } from "./axe";
import { BallLightning, Overload, Thunderstorm } from "./chain";
import { ClusterBomb, Flamethrower, Meteor } from "./fireball";
import { Blizzard, Permafrost, Shatter } from "./frost";
import { DryBrush, InkDragon, InkLake } from "./brush";
import { ColossalDie, Jackpot, LoadedDice } from "./dice";
import { Longevity, SilverTree, Starfield } from "./fireworks";
import { Afterimage, FrenzyEdge, VacuumBlade } from "./gale";
import { HolyCross, JudgmentHammer, Sanctuary } from "./holy";
import { CrossLances, DragonLance, LanceFlurry } from "./lance";
import { Corrosion, Miasma, Plague } from "./poison";
import { Avalanche, Fissure, ThunderGod } from "./quake";
import { HolyRing, ShieldBurst, SpikedShield } from "./shield";
import { Firestorm, MeteorStep, Scorched } from "./trail";
import { BladeStorm, BloodWhirl, RendingWave } from "./whirl";

/** Create the behaviour of an evolved form. Its weapon id is implied by the form. */
export function createEvolved(form: FormId): Weapon {
  switch (form) {
    case "jackpot":
      return new Jackpot();
    case "loaded":
      return new LoadedDice();
    case "colossal":
      return new ColossalDie();
    case "bladeStorm":
      return new BladeStorm();
    case "rendingWave":
      return new RendingWave();
    case "bloodWhirl":
      return new BloodWhirl();
    case "meteor":
      return new Meteor();
    case "clusterBomb":
      return new ClusterBomb();
    case "flamethrower":
      return new Flamethrower();
    case "thunderstorm":
      return new Thunderstorm();
    case "ballLightning":
      return new BallLightning();
    case "overload":
      return new Overload();
    case "permafrost":
      return new Permafrost();
    case "shatter":
      return new Shatter();
    case "blizzard":
      return new Blizzard();
    case "splitting":
      return new SplittingMissiles();
    case "beam":
      return new ArcaneBeam();
    case "singularity":
      return new Singularity();
    case "holyCross":
      return new HolyCross();
    case "sanctuary":
      return new Sanctuary();
    case "hammer":
      return new JudgmentHammer();
    case "dryBrush":
      return new DryBrush();
    case "inkLake":
      return new InkLake();
    case "inkDragon":
      return new InkDragon();
    case "starfield":
      return new Starfield();
    case "silverTree":
      return new SilverTree();
    case "longevity":
      return new Longevity();
    case "afterimage":
      return new Afterimage();
    case "vacuumBlade":
      return new VacuumBlade();
    case "frenzyEdge":
      return new FrenzyEdge();
    case "fissure":
      return new Fissure();
    case "thunderGod":
      return new ThunderGod();
    case "avalanche":
      return new Avalanche();
    case "plague":
      return new Plague();
    case "corrosion":
      return new Corrosion();
    case "miasma":
      return new Miasma();
    case "firestorm":
      return new Firestorm();
    case "scorched":
      return new Scorched();
    case "meteorStep":
      return new MeteorStep();
    case "twinAxes":
      return new TwinAxes();
    case "greatAxe":
      return new GreatAxe();
    case "axeStorm":
      return new AxeStorm();
    case "holyRing":
      return new HolyRing();
    case "spikedShield":
      return new SpikedShield();
    case "shieldBurst":
      return new ShieldBurst();
    case "dragonLance":
      return new DragonLance();
    case "lanceFlurry":
      return new LanceFlurry();
    case "crossLances":
      return new CrossLances();
  }
}
