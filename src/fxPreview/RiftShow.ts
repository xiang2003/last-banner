import * as THREE from "three";
import { ENEMY_INDEX, type EnemyId } from "../content/enemies";
import { RIFT, RIFTS, type RiftId, type Shot } from "../content/rifts";
import type { Cues } from "../game/cues";
import type { UnitSource } from "../assets/unitLoader";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Hazards } from "../game/Hazards";
import type { Hero } from "../game/Hero";
import type { MoveVector } from "../game/Input";
import type { Panorama, RiftContext, Spot, World } from "../game/rift/world";
import { createWorld } from "../game/rift/worlds";
import { EnemyModels } from "../render/EnemyModels";
import { HazardView } from "../render/HazardView";
import { RiftView } from "../render/RiftView";
import { createGround } from "../world/Ground";
import type { FoeLook } from "./FoeShow";

/** One of the worlds behind 異界裂縫 on a gallery's battlefield, over and over; the hero plays it by itself. */
export class RiftShow {
  readonly group = new THREE.Group();
  private readonly hazards = new Hazards();
  private readonly hazardView = new HazardView(this.hazards);
  private readonly models = new EnemyModels();
  private readonly view: RiftView;
  /** The world's own floor, over the one all the page's battlefields share (its light they do share). */
  private readonly ground: ReturnType<typeof createGround>;
  private readonly c: RiftContext;
  /** What the view asks of a rift. */
  private readonly sight: { phase: "inside"; inside: true; id: RiftId; x: 0; z: 0; waits: 0; world: World };

  constructor(
    private readonly id: RiftId,
    /** The dreamer, for his dream. */
    dreamer: { id: EnemyId; look: FoeLook } | null,
    parts: { hero: Hero; swarm: EnemySwarm; cues: Cues },
    /** What the hero looks like. */
    source: UnitSource,
  ) {
    const { swarm, hero, cues } = parts;
    this.hazards.cues = cues;
    this.c = {
      ...parts,
      hazards: this.hazards,
      rng: Math.random,
      dt: 0,
      now: 0,
      t: 0,
      hx: 0,
      hz: 0,
      crowd: [ENEMY_INDEX.skeleton],
      master: dreamer ? ENEMY_INDEX[dreamer.id] : ENEMY_INDEX.skeleton,
      score: () => undefined,
      wake: () => (this.c.t = RIFT.seconds),
    };
    hero.immortal = true;
    if (dreamer && !dreamer.look.vat) this.models.add(dreamer.id, dreamer.look.source);
    this.sight = { phase: "inside", inside: true, id, x: 0, z: 0, waits: 0, world: createWorld(id) };
    this.view = new RiftView(this.sight, swarm, hero);
    this.view.wear(source);
    this.ground = createGround(RIFTS[id].look);
    this.ground.object.position.y = 0.004;
    this.ground.object.visible = !RIFTS[id].shot;
    this.group.add(this.ground.object, this.hazardView.group, this.models.group, this.view.group);
    this.begin();
  }

  private begin(): void {
    const { c, sight } = this;
    const { swarm, hero } = c;
    swarm.clear();
    this.hazards.clear();
    c.t = 0;
    c.hx = hero.position.x;
    c.hz = hero.position.z;
    const world = (sight.world = createWorld(this.id));
    swarm.heading = world.heading && ((i, way) => world.heading!(i, way));
    world.start(c);
  }

  /** How wide the hero is in there (m). */
  get body(): number {
    return this.sight.world.body ?? RIFT.body;
  }

  /** How it is looked at, if not as a battlefield is. */
  get shot(): Shot | null {
    return RIFTS[this.id].shot ?? null;
  }

  /** Where the picture's middle rests, if it does not go along with the hero. */
  get eye(): Spot | undefined {
    return this.sight.world.eye;
  }

  /** Whether it is to show more than usual. */
  get panorama(): Panorama | null {
    return this.sight.world.panorama ?? null;
  }

  /** The camera is at `x` now. */
  stage(x: number): void {
    this.view.stage(x);
  }

  /** To where a player would run, or on as before. */
  steer(move: MoveVector): MoveVector {
    const { c, sight } = this;
    const spot = sight.world.lure(c);
    if (!spot) return move;
    const dx = spot.x - c.hx;
    const dz = spot.z - c.hz;
    const d = Math.hypot(dx, dz);
    // (Where it wants to be it stands.)
    move.x = d > 0.1 ? dx / d : 0;
    move.z = d > 0.1 ? dz / d : 0;
    return move;
  }

  /** Before the enemies move. */
  update(dt: number, now: number): void {
    const { c, hazards, sight } = this;
    const { hero, swarm } = c;
    if (c.t >= RIFT.seconds) this.begin();
    this.ground.follow(hero.position.x, hero.position.z);
    c.dt = dt;
    c.now = now;
    c.t += dt;
    c.hx = hero.position.x;
    c.hz = hero.position.z;
    sight.world.update(c);
    hazards.update(dt, now, hero, undefined, true);
    this.models.update(swarm, dt, now);
    this.hazardView.update(now);
    this.view.update(now);
  }
}
