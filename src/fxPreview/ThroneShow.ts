import * as THREE from "three";
import { BALANCE } from "../content/balance";
import { ENEMY_IDS, type EnemyId } from "../content/enemies";
import { withCalled } from "../content/stageEnemies";
import type { StageId } from "../content/stages";
import { CARDS, HOSTS, THRONE, type CardId, type EdictId, type RoleId } from "../content/throne";
import { Chests } from "../game/Chests";
import type { Cues } from "../game/cues";
import { createBossBrain, type BossBrain } from "../game/enemies/bosses";
import { EnemyAI } from "../game/enemies/EnemyAI";
import type { EnemySwarm } from "../game/EnemySwarm";
import { Gems } from "../game/Gems";
import { Hazards } from "../game/Hazards";
import type { Hero } from "../game/Hero";
import type { MoveVector } from "../game/Input";
import { Aim } from "../game/throne/Aim";
import { Throne } from "../game/throne/Throne";
import type { Effects } from "../render/Effects";
import { EnemyModels } from "../render/EnemyModels";
import { HazardView } from "../render/HazardView";
import { ThroneView } from "../render/ThroneView";
import { seededRng } from "../util/rng";
import type { FoeLook } from "./FoeShow";

/** 換你當魔王: what is played on a card of the gallery, over and over. */
export interface ThronePlay {
  land: StageId;
  /** A card of the hand, or the master in person. */
  card: CardId | "master";
  /** 魔令 that holds here. */
  edict?: EdictId;
  /** Seconds from one time to the next. */
  lasts?: number;
}

/** Whoever comes onto the field by it. */
export function throneCast({ land, card }: ThronePlay): EnemyId[] {
  const { roles, master } = HOSTS[land];
  if (card === "master") return withCalled([master]);
  if (card === "mimic") return [roles.mob];
  return CARDS[card].band ? withCalled([roles[card as RoleId]]) : [];
}

const LASTS = 8;
/** A card is held out over the field for so long (s) before it is let go of. */
const HOLDS = 0.9;
/** Its place is so far from the hero (m), now on this side of him, now on the other. */
const OFF = 4.4;
/** So long after that he goes there, where there is something to go for (s). */
const GOES = 0.5;
/** The cage has closed by then. */
const LEAVES = 1.7;
const THERE = 0.2;

/**
 * One card of 換你當魔王 on a gallery's battlefield, again and again, by the mode's own rules and looks: it is
 * held out, let go of, and does what it does. The hero stands in for the prey; he does not fall.
 */
export class ThroneShow {
  readonly group = new THREE.Group();
  readonly throne: Throne;
  private readonly aim: Aim;
  private readonly hazards = new Hazards();
  private readonly hazardView = new HazardView(this.hazards);
  private readonly chests = new Chests();
  private readonly models = new EnemyModels();
  private readonly ai: EnemyAI;
  private readonly view: ThroneView;
  /** Those with a head of their own, by `uid`. */
  private readonly brains = new Map<number, BossBrain>();
  private readonly rng = seededRng(1);
  /** Seconds since this time began, and the side its place is on. */
  private clock = 0;
  private side = 1;
  private played = false;

  constructor(
    private readonly shown: ThronePlay,
    private readonly parts: {
      hero: Hero;
      swarm: EnemySwarm;
      effects: Effects;
      cues: Cues;
      time: { readonly value: number };
    },
    foes: ReadonlyMap<EnemyId, FoeLook>,
  ) {
    const { hero, swarm, effects, cues, time } = parts;
    const { hazards, chests, group } = this;
    hazards.cues = chests.cues = cues;
    const { magnetSpeed, collectRadius } = BALANCE.xp;
    this.ai = new EnemyAI(swarm, hazards, effects);
    this.throne = new Throne({
      hero,
      swarm,
      hazards,
      chests,
      time,
      cues,
      // (There is nothing here to be learnt from.)
      gems: new Gems({ capacity: 1, magnetSpeed, collectRadius }),
      enter: (id, i) => this.enter(id, i),
      draft: () => undefined,
      scheme: () => undefined,
      scheming: () => false,
      announce: () => undefined,
    });
    this.aim = new Aim(this.throne);
    this.view = new ThroneView(this.throne, hero, swarm);
    this.view.aim = this.aim;
    for (const id of throneCast(shown)) {
      const look = foes.get(id);
      if (look && !look.vat) this.models.add(id, look.source);
    }
    group.add(this.hazardView.group, this.models.group, chests.group, this.view.group);
    hero.immortal = true;
    this.throne.reset(1, { grade: 0 }, shown.land, "commander");
    this.throne.begin();
    if (shown.edict) this.throne.decree(shown.edict);
    this.view.begin();
    this.again();
  }

  /** Is there anything of it to be seen? */
  get begun(): boolean {
    return this.played;
  }

  /** The hero's weapons are dumb. */
  get sealed(): boolean {
    return this.throne.sealed;
  }

  /** What becomes of the hero's `move`: into the trap he goes, and out of the cage where the gap is. */
  steer(move: MoveVector): MoveVector {
    const { shown, clock, aim, parts } = this;
    const { art } = HOSTS[shown.land];
    const caged = shown.card === "art" && art === "thorns";
    if (shown.card !== "snare" && shown.card !== "mimic" && !caged) return move;
    move.x = move.z = 0;
    if (clock < HOLDS + (caged ? LEAVES : GOES)) return move;
    const { x, z } = parts.hero.position;
    const d = Math.hypot(aim.x - x, aim.z - z);
    if (d > THERE) [move.x, move.z] = [(aim.x - x) / d, (aim.z - z) / d];
    return move;
  }

  /** Enemy `i` has died at (x, z). */
  fell(i: number, x: number, z: number): void {
    this.throne.fell(i, x, z);
  }

  /** Before the enemies move. */
  update(dt: number, now: number): void {
    const { shown, parts, throne, aim, hazards } = this;
    const { hero, swarm, effects } = parts;
    this.clock += dt;
    if (this.clock >= (shown.lasts ?? LASTS)) this.again();
    const { x, z } = hero.position;
    if (aim.held !== null) {
      // (He may be running: the place goes along until it is let go of.)
      aim.point(x + this.side * OFF, z - 0.6);
      if (this.clock >= HOLDS) this.play();
    }
    throne.update(dt, now);
    this.ai.update(dt, now, x, z, throne.commonHp);
    this.lead(dt, now);
    hazards.update(dt, now, hero, undefined, true, effects);
    this.chests.update(now, x, z);
    this.hazardView.update(now);
    this.models.update(swarm, dt, now);
    this.view.update(dt, now);
  }

  private play(): void {
    const { x, z } = this.aim;
    this.played = this.aim.play() || this.played;
    // (Letting go forgets the place; the hero still has to find it.)
    this.aim.x = x;
    this.aim.z = z;
  }

  /** Once more from the beginning: the field is swept, and the card is in the hand and held out. */
  private again(): void {
    const { shown, parts, throne, aim } = this;
    const { hero, swarm } = parts;
    this.clock = 0;
    this.side = -this.side;
    hero.hp = hero.maxHp;
    if (throneCast(shown).length > 0) for (let i = 0; i < swarm.count; i++) swarm.dismiss(i);
    this.brains.clear();
    this.hazards.clear();
    this.chests.clear();
    throne.baits.clear();
    throne.snares.length = throne.rising.length = 0;
    throne.master = null;
    throne.called = false;
    // The master may come, and the vessel is full.
    throne.watch = THRONE.master.from;
    throne.seconds = throne.watch * THRONE.watch + 1;
    throne.power = throne.vessel;
    if (shown.card !== "master") throne.hand.slots[0] = shown.card;
    aim.held = shown.card === "master" ? "master" : 0;
  }

  private enter(id: EnemyId, i: number): number {
    const { swarm, hero } = this.parts;
    if (i < 0) return -1;
    this.ai.arrived(i, hero.position.x, hero.position.z);
    const uid = swarm.uid[i];
    const brain = createBossBrain(id, uid);
    if (brain) this.brains.set(uid, brain);
    return uid;
  }

  /** Whoever has a head of his own does as it bids him; whom he calls comes by himself. */
  private lead(dt: number, now: number): void {
    const { hazards, rng, throne } = this;
    const { swarm, hero, effects } = this.parts;
    const { x: hx, z: hz } = hero.position;
    for (const [uid, brain] of this.brains) {
      const i = swarm.indexOf(uid);
      if (i < 0) this.brains.delete(uid);
      else brain.update({ swarm, hazards, effects, dt, now, hx, hz, baseHp: throne.commonHp, rng }, i);
    }
  }

  /** Who is on the field just now, for the tests. */
  get present(): EnemyId[] {
    const { swarm } = this.parts;
    return Array.from({ length: swarm.count }, (_, i) => i)
      .filter((i) => swarm.isAlive(i))
      .map((i) => ENEMY_IDS[swarm.kind[i]]);
  }
}
