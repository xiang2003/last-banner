import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { BALANCE } from "../content/balance";
import { ENEMY_INDEX } from "../content/enemies";
import type { OmenId } from "../content/omens";
import { Gems } from "../game/Gems";
import { Hazards } from "../game/Hazards";
import type { MoveVector } from "../game/Input";
import type { OmenHost } from "../game/omens/Omen";
import { Lava } from "../game/omens/lava";
import { Omens } from "../game/omens/Omens";
import { Statues } from "../game/omens/statues";
import { HazardView } from "../render/HazardView";
import { OmenView } from "../render/OmenView";

/** Seconds of quiet between two of the same omen. */
const QUIET = 1.5;
/** 不動如山: the hero stands, then takes a few steps, over and over (seconds). */
const STAND = 2.8;
const STEPS = 0.6;

/** An omen on a gallery's battlefield, again and again: its rules, what they need of a run, its looks. */
export class OmenShow {
  readonly group = new THREE.Group();
  readonly omens: Omens;
  private readonly hazards = new Hazards();
  private readonly hazardView = new HazardView(this.hazards);
  private readonly gems = new Gems({
    capacity: 200,
    magnetSpeed: BALANCE.xp.magnetSpeed,
    collectRadius: BALANCE.xp.collectRadius,
  });
  private readonly view: OmenView;
  private quiet = QUIET;

  constructor(
    private readonly id: OmenId,
    private readonly parts: Omit<OmenHost, "hazards" | "gems" | "stillWeapons" | "arms" | "send">,
    /** The hero's model: whose reflection and echo there are. */
    source: UnitSource,
    capacity: number,
  ) {
    const { hazards, gems } = this;
    const { swarm } = parts;
    this.omens = new Omens({
      ...parts,
      hazards,
      gems,
      stillWeapons: () => undefined,
      // One of each kind of attack.
      arms: () => ["fireball", "axe", "lance", "whirl", "frost", "holy", "gale", "quake"],
      send: (kind, x, z, hp) => swarm.uid[swarm.spawnAt(x, z, hp, ENEMY_INDEX[kind])] ?? -1,
    });
    // The page's battlefields share their light: here the film over the ground has to do.
    const world = {
      sky: new THREE.Color(),
      ambient: new THREE.HemisphereLight(),
      sun: new THREE.DirectionalLight(),
    };
    const own = { sky: 0, ambient: [0, 0], sun: 0 } as const;
    this.view = new OmenView(this.omens, parts.swarm, world, () => own, capacity);
    this.view.wear(source);
    this.group.add(this.hazardView.group, gems.mesh, this.view.group);
    parts.hero.immortal = true;
  }

  /** What becomes of the hero's `move`. */
  steer(move: MoveVector, dt: number, now: number): MoveVector {
    const { rule } = this.omens;
    if (this.id === "mountain" && now % (STAND + STEPS) < STAND) move.x = move.z = 0;
    if (rule instanceof Statues && rule.looks) move.x = move.z = 0;
    // From island to island.
    const { x, z } = this.parts.hero.position;
    if (rule instanceof Lava && !rule.refuge(x, z, move)) move.x = move.z = 0;
    return this.omens.steer(move, dt, false);
  }

  /** Before the enemies move. */
  update(dt: number, now: number, baseHp: number): void {
    const { omens, parts, hazards, gems } = this;
    if (omens.phase === "idle" && (this.quiet += dt) >= QUIET) {
      this.quiet = 0;
      omens.summon(this.id);
    }
    omens.update(dt, now, 0, baseHp);
    const { x, z } = parts.hero.position;
    hazards.update(dt, now, parts.hero, parts.army, true, parts.effects);
    gems.update(dt, now, x, z, BALANCE.hero.pickupRadius);
    this.hazardView.update(now);
    this.view.update(dt, now, x, z);
  }
}
