import type { WeaponId } from "../../content/upgrades";
import { ArcaneMissiles } from "./ArcaneMissiles";
import { InkBrush } from "./Brush";
import { ChainLightning } from "./ChainLightning";
import { Fireball } from "./Fireball";
import { FrostNova } from "./FrostNova";
import { GuardShield } from "./GuardShield";
import { FateDice } from "./FateDice";
import { Fireworks } from "./Fireworks";
import { GaleSlash } from "./GaleSlash";
import { HammerQuake } from "./HammerQuake";
import { FlameTrail } from "./FlameTrail";
import { HolyJudgment } from "./HolyJudgment";
import { BreakerLance } from "./Lance";
import { PoisonFlask } from "./PoisonFlask";
import { ReturningAxe } from "./ReturningAxe";
import type { Weapon } from "./Weapon";
import { WhirlSlash } from "./WhirlSlash";

export type { Cadence, CombatContext, Weapon } from "./Weapon";

/** Create the behaviour for a weapon id. Adding a weapon = data in content/upgrades.ts + a case here. */
export function createWeapon(id: WeaponId): Weapon {
  switch (id) {
    case "whirl":
      return new WhirlSlash();
    case "fireball":
      return new Fireball();
    case "chain":
      return new ChainLightning();
    case "frost":
      return new FrostNova();
    case "arcane":
      return new ArcaneMissiles();
    case "holy":
      return new HolyJudgment();
    case "poison":
      return new PoisonFlask();
    case "trail":
      return new FlameTrail();
    case "axe":
      return new ReturningAxe();
    case "shield":
      return new GuardShield();
    case "lance":
      return new BreakerLance();
    case "dice":
      return new FateDice();
    case "brush":
      return new InkBrush();
    case "fireworks":
      return new Fireworks();
    case "gale":
      return new GaleSlash();
    case "quake":
      return new HammerQuake();
  }
}
