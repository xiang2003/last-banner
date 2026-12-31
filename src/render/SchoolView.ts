import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { SchoolRule } from "../game/schools";
import { BloodFrenzy } from "../game/schools/BloodFrenzy";
import { BonePlates } from "../game/schools/BonePlates";
import { DraggedBomb } from "../game/schools/DraggedBomb";
import { DrawnSword } from "../game/schools/DrawnSword";
import { Feast } from "../game/schools/Feast";
import { Flags } from "../game/schools/Flags";
import { Forge } from "../game/schools/Forge";
import { Mines } from "../game/schools/Mines";
import { Penance } from "../game/schools/Penance";
import { Petals } from "../game/schools/Petals";
import { Requiem } from "../game/schools/Requiem";
import { Resolve } from "../game/schools/Resolve";
import { Sanctuary } from "../game/schools/Sanctuary";
import { Shade } from "../game/schools/Shade";
import { Stakes } from "../game/schools/Stakes";
import { SEWN, Stitched } from "../game/schools/Stitched";
import { Vanguard } from "../game/schools/Vanguard";
import { Wheel } from "../game/schools/Wheel";
import { GhostCrowd } from "./GhostCrowd";
import { HeroDouble } from "./HeroDouble";
import { BombScene } from "./schools/bomb";
import { CardsScene } from "./schools/cards";
import { FeastScene } from "./schools/feast";
import { FlagsScene } from "./schools/flags";
import { ForgeScene } from "./schools/forge";
import { GroundsScene, NotchesScene } from "./schools/grounds";
import { MinesScene } from "./schools/mines";
import { PetalsScene } from "./schools/petals";
import { PlatesScene } from "./schools/plates";
import { ResolveScene } from "./schools/resolve";
import { BloodScene, PenanceScene } from "./schools/round";
import type { SchoolScene, Spot } from "./schools/scene";
import { SHADOWY, ShadeScene } from "./schools/shade";
import { SleepScene } from "./schools/sleep";
import { PATCHED, StitchedScene } from "./schools/stitched";
import { WedgeScene } from "./schools/wedge";
import { WheelScene } from "./schools/wheel";

/**
 * 流派 on the field: whatever of the school's rule lies, flies or circles there. Each has a scene of its own
 * (./schools), built when a run with that school begins; 親衛 and 行軍曲 have none, for theirs are soldiers.
 */
export class SchoolView {
  readonly group = new THREE.Group();
  private rule: SchoolRule | null = null;
  private scene: SchoolScene | null = null;
  /** Something in it has not been drawn yet. */
  private fresh = false;
  // These two borrow their shapes, so they outlive the scenes they are in.
  private readonly double = new HeroDouble(SHADOWY);
  private readonly sewnOn: GhostCrowd;

  constructor(
    private readonly run: { readonly school: SchoolRule | null },
    private readonly swarm: EnemySwarm,
    /** The banner of whoever fights here, or null. */
    private readonly sewn: () => string | null = () => null,
  ) {
    this.group.visible = false;
    this.sewnOn = new GhostCrowd(swarm, 1 + SEWN, false, PATCHED);
  }

  /** The hero whose shadow it would be. */
  wear(source: UnitSource): void {
    this.double.wear(source);
  }

  /** Have whatever is about to be seen ready; true when something of it has not been drawn before. */
  prepare(): boolean {
    const { rule } = this;
    if (rule instanceof Stitched && rule.last >= 0 && !this.sewnOn.has(rule.last))
      this.fresh = this.sewnOn.prepare(rule.last) || this.fresh;
    const { fresh } = this;
    this.fresh = false;
    return fresh;
  }

  update(now: number, hero: Spot, hidden: boolean): void {
    const { school } = this.run;
    if (school !== this.rule) this.show(school);
    this.group.visible = this.scene !== null && !hidden;
    if (this.group.visible) this.scene!.update(now, hero);
  }

  private show(rule: SchoolRule | null): void {
    this.sewnOn.group.removeFromParent();
    this.double.object.removeFromParent();
    this.scene?.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      (o.geometry as THREE.BufferGeometry).dispose();
      (o.material as THREE.Material).dispose();
    });
    this.group.clear();
    this.rule = rule;
    this.scene = this.sceneOf(rule);
    this.fresh = this.scene !== null;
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
    if (rule instanceof Vanguard) return new WedgeScene(rule);
    if (rule instanceof Penance) return new PenanceScene(rule);
    if (rule instanceof BloodFrenzy) return new BloodScene(rule);
    if (rule instanceof Forge) return new ForgeScene(rule);
    if (rule instanceof Resolve) return new ResolveScene(rule);
    if (rule instanceof Stitched) return new StitchedScene(rule, this.sewnOn);
    if (rule instanceof Wheel) return new WheelScene(rule);
    if (rule instanceof Shade) return new ShadeScene(rule, this.double);
    if (rule instanceof DraggedBomb) return new BombScene(rule);
    return null;
  }
}
