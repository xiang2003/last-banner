import type { FormId } from "../../../content/evolutions";
import type { Weapon } from "../Weapon";
import { ArcaneBeam, Singularity, SplittingMissiles } from "./arcane";
import { BallLightning, Overload, Thunderstorm } from "./chain";
import { ClusterBomb, Flamethrower, Meteor } from "./fireball";
import { Blizzard, Permafrost, Shatter } from "./frost";
import { HolyCross, JudgmentHammer, Sanctuary } from "./holy";
import { BladeStorm, BloodWhirl, RendingWave } from "./whirl";

/** Create the behaviour of an evolved form. Its weapon id is implied by the form. */
export function createEvolved(form: FormId): Weapon {
  switch (form) {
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
  }
}
