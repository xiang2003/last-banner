import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { ENEMY_INDEX, type EnemyId } from "../content/enemies";
import { PLOYS, type BagId, type PloyId } from "../content/ploys";
import { DEFAULT_STAGE, STAGES } from "../content/stages";
import { Chests } from "../game/Chests";
import type { MoveVector } from "../game/Input";
import type { OmenHost } from "../game/omens/Omen";
import { answerTo } from "../game/ploys/answer";
import { castOf } from "../game/ploys/Ploy";
import { Ploys } from "../game/ploys/Ploys";
import { EnemyModels } from "../render/EnemyModels";
import { HazardView } from "../render/HazardView";
import { PloyView } from "../render/PloyView";
import type { FoeLook } from "./FoeShow";
import { hostOn, type FieldParts } from "./host";

const STAGE = STAGES[DEFAULT_STAGE];
/** Who plays the parts here. */
export const PLOY_CAST: readonly EnemyId[] = [...new Set(Object.values(castOf(STAGE)))];

/** Seconds between two stratagems, how long the hero takes to see the tell, and how near he goes (m). */
const QUIET = 1.4;
const THINKS = 1.6;
const THERE = 0.2;
/** 錦囊: one opens this often (s); 借屍還魂 needs the soldiers to fall so long before. */
const EVERY = 5;
const LIE = 1.4;

/**
 * A stratagem on a gallery's battlefield, again and again, and the hero sees through it every time; or one of
 * the bags he gets for that.
 */
export class PloyShow {
  readonly group = new THREE.Group();
  readonly ploys: Ploys;
  private readonly host: OmenHost;
  private readonly hazardView: HazardView;
  private readonly models = new EnemyModels();
  private readonly chests = new Chests();
  private readonly view: PloyView;
  private quiet = QUIET;

  constructor(
    private readonly shown: { ploy?: PloyId; bag?: BagId },
    parts: FieldParts,
    foes: ReadonlyMap<EnemyId, FoeLook>,
    /** Who sits over the open gate. */
    lutist: UnitSource | undefined,
  ) {
    const host = (this.host = hostOn(parts));
    const { chests } = this;
    chests.cues = parts.cues;
    this.ploys = new Ploys({
      ...host,
      busy: () => false,
      free: () => true,
      chest: (x, z) => void chests.drop(x, z),
    });
    // He plays when he is told to.
    this.ploys.ids = [];
    this.ploys.reset(Math.floor(Math.random() * 1e9), STAGE, false, false);
    for (const [id, { source }] of foes) if (PLOY_CAST.includes(id)) this.models.add(id, source);
    this.hazardView = new HazardView(host.hazards);
    this.view = new PloyView(this.ploys, parts.swarm);
    if (lutist) this.view.wear(lutist);
    this.group.add(this.hazardView.group, this.models.group, chests.group, this.view.group);
    parts.hero.immortal = true;
  }

  /** Is there anything of it to be seen? */
  get begun(): boolean {
    return this.shown.ploy ? this.ploys.phase === "playing" : this.ploys.bags.opened !== null;
  }

  /** What becomes of the hero's `move`: he goes where the tell sends him. */
  steer(move: MoveVector): MoveVector {
    const { ploys, host, shown } = this;
    if (!shown.ploy) return move;
    move.x = move.z = 0;
    if (ploys.phase !== "playing" || PLOYS[shown.ploy].seconds - ploys.left < THINKS) return move;
    const { x, z } = host.hero.position;
    const to = answerTo(ploys.rule, host.swarm, x, z);
    const off = to ? Math.hypot(to.x - x, to.z - z) : 0;
    if (to && off > THERE) [move.x, move.z] = [(to.x - x) / off, (to.z - z) / off];
    return move;
  }

  /** Before the enemies move. */
  update(dt: number, now: number, baseHp: number): void {
    const { ploys, shown, host, chests } = this;
    const { hero, army, effects, hazards, swarm } = host;
    if (ploys.phase === "idle") this.quiet += dt;
    if (shown.bag === "rise" && this.quiet > EVERY - LIE)
      for (const s of army.list) if (!s.fallen) army.hurt(s, 1e9, now);
    if (this.quiet >= (shown.ploy ? QUIET : EVERY)) {
      this.quiet = 0;
      hero.hp = hero.maxHp;
      if (shown.ploy) this.begin(shown.ploy);
      else if (shown.bag) ploys.open(shown.bag);
    }
    ploys.update(dt, now, 0, baseHp);
    const { x, z } = hero.position;
    hazards.update(dt, now, hero, army, true, effects);
    chests.update(now, x, z);
    this.hazardView.update(now);
    this.models.update(swarm, dt, now, ploys.acts);
    this.view.update(now, x, z);
  }

  /** Whoever is left of the last one goes his way, and the bag it won stays shut. */
  private begin(id: PloyId): void {
    const { ploys, host, chests } = this;
    const { swarm } = host;
    for (let i = 0; i < swarm.count; i++)
      if (swarm.kind[i] !== ENEMY_INDEX.skeleton && swarm.isAlive(i)) swarm.dismiss(i);
    chests.clear();
    ploys.bags.carried.length = 0;
    ploys.summon(id);
  }
}
