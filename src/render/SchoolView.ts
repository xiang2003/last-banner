import * as THREE from "three";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { SchoolRule } from "../game/schools";
import { BonePlates } from "../game/schools/BonePlates";
import { DrawnSword } from "../game/schools/DrawnSword";
import { Feast } from "../game/schools/Feast";
import { Flags } from "../game/schools/Flags";
import { Mines } from "../game/schools/Mines";
import { Petals } from "../game/schools/Petals";
import { Requiem } from "../game/schools/Requiem";
import { Sanctuary } from "../game/schools/Sanctuary";
import { Stakes } from "../game/schools/Stakes";
import { CardsScene } from "./schools/cards";
import { FeastScene } from "./schools/feast";
import { FlagsScene } from "./schools/flags";
import { GroundsScene, NotchesScene } from "./schools/grounds";
import { MinesScene } from "./schools/mines";
import { PetalsScene } from "./schools/petals";
import { PlatesScene } from "./schools/plates";
import type { SchoolScene, Spot } from "./schools/scene";
import { SleepScene } from "./schools/sleep";

/**
 * 流派 on the field: whatever of the school's rule lies, flies or circles there. Each has a scene of its own
 * (./schools), built when a run with that school begins; 親衛 has none, for they are soldiers.
 */
export class SchoolView {
  readonly group = new THREE.Group();
  private rule: SchoolRule | null = null;
  private scene: SchoolScene | null = null;

  constructor(
    private readonly run: { readonly school: SchoolRule | null },
    private readonly swarm: EnemySwarm,
    /** The banner of whoever fights here, or null. */
    private readonly sewn: () => string | null = () => null,
  ) {
    this.group.visible = false;
  }

  update(now: number, hero: Spot, hidden: boolean): void {
    const { school } = this.run;
    if (school !== this.rule) this.show(school);
    this.group.visible = this.scene !== null && !hidden;
    if (this.group.visible) this.scene!.update(now, hero);
  }

  private show(rule: SchoolRule | null): void {
    this.scene?.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      (o.geometry as THREE.BufferGeometry).dispose();
      (o.material as THREE.Material).dispose();
    });
    this.group.clear();
    this.rule = rule;
    this.scene = this.sceneOf(rule);
    if (this.scene) this.group.add(this.scene.group);
  }

  private sceneOf(rule: SchoolRule | null): SchoolScene | null {
    if (rule instanceof Sanctuary) return new GroundsScene(rule);
    if (rule instanceof DrawnSword) return new NotchesScene(rule);
    if (rule instanceof Petals) return new PetalsScene(rule);
    if (rule instanceof Mines) return new MinesScene(rule);
    if (rule instanceof Feast) return new FeastScene(rule);
    if (rule instanceof Flags) return new FlagsScene(rule, this.sewn);
    if (rule instanceof BonePlates) return new PlatesScene(rule);
    if (rule instanceof Stakes) return new CardsScene(rule);
    if (rule instanceof Requiem) return new SleepScene(this.swarm);
    return null;
  }
}
