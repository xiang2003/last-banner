import type * as THREE from "three";
import { FROST_FIELD } from "../content/lands/frost/terrain";
import type { Army } from "../game/army/Army";
import type { Cues } from "../game/cues";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Frost } from "../game/frost/Frost";
import type { Hero } from "../game/Hero";
import type { MoveVector } from "../game/Input";
import { FrostView } from "../render/frost/FrostView";
import { seededRng } from "../util/rng";

/** What a card of 霜嶺雪原 is about: a blizzard and the fire against it, the ice, or 不滅火種. */
export type FrostPlay = "storm" | "ice" | "ember";

/** Seconds from one round to the next (a day of its sky: SkyShow), and when the wind rises in it. */
const ROUND = 27;
const RISES = 1.5;
/** The hero stands this near to a brazier to light it, and this near once it burns (m). */
const LIGHTS = 1.4;
const KEEPS = 2.4;
/** 不滅火種 burns as strongly as so many minutes into a run. */
const MINUTES = 7;
const NOBODY: Pick<Army, "freeze"> = { freeze: () => undefined };
const STILL: MoveVector = { x: 0, z: 0 };

/** What the land needs of a gallery's battlefield. */
export interface FrostParts {
  hero: Hero;
  swarm: EnemySwarm;
  army?: Army;
  cues: Cues;
}

/** The land's own rules on a gallery's battlefield, over and over. */
export class FrostShow {
  readonly group: THREE.Group;
  readonly frost: Frost;
  private readonly view: FrostView;
  private readonly from: Readonly<{ x: number; z: number }>;
  private readonly way: MoveVector = { x: 0, z: 0 };
  private t = 0;

  constructor(
    private readonly play: FrostPlay,
    private readonly parts: FrostParts,
  ) {
    const { hero, swarm, army = NOBODY, cues } = parts;
    this.frost = new Frost({ hero, swarm, army, cues, quiet: () => play === "storm" });
    this.view = new FrostView(this.frost);
    this.group = this.view.group;
    this.from = { x: hero.position.x, z: hero.position.z };
    this.begin();
  }

  /** The hero is about to move; returns where to, if the land has a say in it. */
  steer(): MoveVector | undefined {
    const { frost, play, way } = this;
    const { position } = this.parts.hero;
    frost.hold(position);
    if (play !== "storm") return undefined;
    const fire = frost.blizzard.phase === "calm" ? null : frost.fires.haven(position.x, position.z, 40, 1);
    const to = fire ?? this.from;
    const dx = to.x - position.x;
    const dz = to.z - position.z;
    const d = Math.hypot(dx, dz);
    if (d < (fire && !fire.burns ? LIGHTS : KEEPS)) return STILL;
    way.x = dx / d;
    way.z = dz / d;
    return way;
  }

  /** The hero has moved: the ice has its say. */
  slide(dt: number): void {
    this.frost.slide(dt, this.parts.hero.position, false);
  }

  /** `dt` seconds later, at the `hour` its sky says. */
  update(dt: number, now: number, hour: number): void {
    const { frost, play } = this;
    const { x, z } = this.parts.hero.position;
    const before = this.t;
    this.t += dt;
    if (this.t >= ROUND) this.begin();
    else if (play === "storm" && before < RISES && this.t >= RISES) frost.blizzard.call();
    frost.update(dt, now, false);
    if (play === "ember") frost.scorch(now, MINUTES, x, z);
    this.view.update(x, z, now, 1, hour);
  }

  /** From the beginning: every brazier is cold again, and the hero as well as ever. */
  private begin(): void {
    const { frost, play } = this;
    this.t = 0;
    frost.use(FROST_FIELD, seededRng(11));
    frost.ember = play === "ember";
    this.parts.hero.hp = this.parts.hero.maxHp;
  }
}
