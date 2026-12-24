import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { BALANCE } from "../content/balance";
import type { OmenId } from "../content/omens";
import type { MoveVector } from "../game/Input";
import type { OmenHost } from "../game/omens/Omen";
import { Lava } from "../game/omens/lava";
import { Omens } from "../game/omens/Omens";
import { Statues } from "../game/omens/statues";
import { HazardView } from "../render/HazardView";
import { OmenView } from "../render/OmenView";
import { hostOn, type FieldParts } from "./host";

/** Seconds of quiet between two of the same omen. */
const QUIET = 1.5;
/** 不動如山: the hero stands, then takes a few steps, over and over (seconds). */
const STAND = 2.8;
const STEPS = 0.6;

/** An omen on a gallery's battlefield, again and again: its rules, what they need of a run, its looks. */
export class OmenShow {
  readonly group = new THREE.Group();
  readonly omens: Omens;
  private readonly host: OmenHost;
  private readonly hazardView: HazardView;
  private readonly view: OmenView;
  private quiet = QUIET;

  constructor(
    private readonly id: OmenId,
    parts: FieldParts,
    /** The hero's model: whose reflection and echo there are. */
    source: UnitSource,
    capacity: number,
  ) {
    this.host = hostOn(parts);
    this.omens = new Omens(this.host);
    this.hazardView = new HazardView(this.host.hazards);
    // The page's battlefields share their light: here the film over the ground has to do.
    const world = {
      sky: new THREE.Color(),
      ambient: new THREE.HemisphereLight(),
      sun: new THREE.DirectionalLight(),
    };
    const own = { sky: 0, ambient: [0, 0], sun: 0 } as const;
    this.view = new OmenView(this.omens, parts.swarm, world, () => own, capacity);
    this.view.wear(source);
    this.group.add(this.hazardView.group, this.host.gems.mesh, this.view.group);
    parts.hero.immortal = true;
  }

  /** What becomes of the hero's `move`. */
  steer(move: MoveVector, dt: number, now: number): MoveVector {
    const { rule } = this.omens;
    if (this.id === "mountain" && now % (STAND + STEPS) < STAND) move.x = move.z = 0;
    if (rule instanceof Statues && rule.looks) move.x = move.z = 0;
    // From island to island.
    const { x, z } = this.host.hero.position;
    if (rule instanceof Lava && !rule.refuge(x, z, move)) move.x = move.z = 0;
    return this.omens.steer(move, dt, false);
  }

  /** Before the enemies move. */
  update(dt: number, now: number, baseHp: number): void {
    const { omens } = this;
    const { hero, army, effects, hazards, gems } = this.host;
    if (omens.phase === "idle" && (this.quiet += dt) >= QUIET) {
      this.quiet = 0;
      omens.summon(this.id);
    }
    omens.update(dt, now, 0, baseHp);
    const { x, z } = hero.position;
    hazards.update(dt, now, hero, army, true, effects);
    gems.update(dt, now, x, z, BALANCE.hero.pickupRadius);
    this.hazardView.update(now);
    this.view.update(dt, now, x, z);
  }
}
