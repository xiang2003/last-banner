import type { SoldierId } from "../../content/army";
import { ENEMIES, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../../content/enemies";
import type { HeroId } from "../../content/heroes";
import { medalsFor, TALE, TALES, type TaleDef } from "../../content/tales";
import { defaultRng, seededRng, type Rng } from "../../util/rng";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { EnemySwarm, Heading } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";
import { createStory } from "./stories";
import type { Spot, Story, TaleContext } from "./story";

/** none: no such run; told: it goes on; over: it is decided, and the last picture stands; done: back to the camp. */
export type TalePhase = "none" | "told" | "over" | "done";

/** What became of it. */
export interface TaleRecord {
  id: HeroId;
  won: boolean;
  medals: number;
  /** What was counted in the end. */
  score: number;
}

export interface TaleHost {
  swarm: EnemySwarm;
  hazards: Hazards;
  hero: Hero;
  army: Army;
  cues?: Cues;
  time: { readonly value: number };
  /** One of `id` has been put on the field as enemy `i`. */
  enter(id: EnemyId, i: number): void;
  enlist(id: SoldierId, x: number, z: number): void;
  announce(text: string): void;
}

/** How hard a blow of the story throws whoever it reaches back (m/s). */
const PUSH = 7;
/** A great one has so much of the life it has on a battlefield: here nobody has grown to be its match. */
const GREAT = 0.45;

/**
 * 英雄外傳: a run that is one hero's own short story, with rules of its own (./stories) in place of the
 * battlefield's. There is nothing to choose and nothing to pick up; one has what the hero had that day.
 * Simulation only; render/TaleView draws it.
 */
export class Tale {
  phase: TalePhase = "none";
  id: HeroId = "commander";
  story: Story | null = null;
  clock = 0;
  won = false;
  private endedAt = 0;
  private shown = 0;
  private rng: Rng = defaultRng;
  private readonly c: TaleContext;
  private readonly heading = (i: number, way: Heading) => this.story?.heading?.(i, way);

  constructor(private readonly host: TaleHost) {
    const { swarm, hazards, hero, army, cues } = host;
    this.c = {
      swarm,
      hazards,
      hero,
      army,
      cues,
      rng: () => this.rng(),
      cast: [],
      dt: 0,
      now: 0,
      t: 0,
      u: 0,
      hx: 0,
      hz: 0,
      hp: 1,
      send: (id, x, z) => this.send(id, x, z),
      blast: (x, z, reach, lives) => this.blast(x, z, reach, lives),
      enlist: (id, x, z) => host.enlist(id, x, z),
      say: (text) => host.announce(text),
      end: (won) => this.end(won),
    };
  }

  get on(): boolean {
    return this.phase !== "none";
  }

  get def(): TaleDef {
    return TALES[this.id];
  }

  /** The hero's own weapon rests in it. */
  get unarmed(): boolean {
    return this.on && this.def.armed === 0;
  }

  /** They do nothing of their own accord, and nobody is hurt by merely being touched. */
  get tame(): boolean {
    return this.on && (this.phase !== "told" || (this.story?.tame ?? false));
  }

  /** There is an army to be led in it. */
  get led(): boolean {
    return this.def.troops.length > 0;
  }

  /** How much of the hero's pace is left. */
  get pace(): number {
    return (this.on && this.story?.pace) || 1;
  }

  /** Where the picture's middle rests (null: it goes along with the hero). */
  get sight(): Spot | null {
    return (this.on && this.story?.eye) || null;
  }

  /** How much of its time is over (0–1). */
  get u(): number {
    return Math.min(1, Math.max(0, this.clock - TALE.overture) / this.def.seconds);
  }

  /** Seconds left. */
  get left(): number {
    return Math.max(0, this.def.seconds + TALE.overture - this.clock);
  }

  /** The life of a common enemy by now. */
  get commonHp(): number {
    const [first, times] = this.def.life;
    return first * (1 + (times - 1) * this.u);
  }

  get score(): number {
    return this.story?.score ?? 0;
  }

  /** The medals there are for it so far; where less is better, those that can still be had. */
  get medals(): number {
    const { fewer } = this.def;
    return this.story?.medals ?? medalsFor(this.id, fewer ? Math.max(1, this.score) : this.score);
  }

  /** A new run: `id`'s story, or none. */
  reset(seed: number, id: HeroId | null): void {
    if (this.on) this.host.swarm.heading = undefined;
    this.phase = id ? "told" : "none";
    this.story = null;
    this.clock = this.endedAt = this.shown = 0;
    this.won = false;
    if (!id) return;
    this.id = id;
    this.rng = seededRng(seed);
  }

  /** Everything is in its place, and the hero as well. */
  begin(): void {
    const { c, host } = this;
    Object.assign(c, {
      cast: this.def.cast,
      hp: this.commonHp,
      now: host.time.value,
      t: -TALE.overture,
      u: 0,
    });
    c.hx = c.hz = 0;
    this.story = createStory(this.id);
    this.story.start(c);
    const { x, z } = host.hero.position;
    host.cues?.emit("taleBegin", x, z);
  }

  /** In place of the director: a step, before the enemies move. */
  update(dt: number, now: number): void {
    const { c, story, host } = this;
    if (!story) return;
    this.clock += dt;
    if (this.phase === "over") {
      if (this.clock - this.endedAt >= TALE.epilogue) this.phase = "done";
      return;
    }
    host.swarm.heading = story.heading && this.heading;
    c.dt = dt;
    c.now = now;
    c.t = this.clock - TALE.overture;
    c.u = this.u;
    c.hp = this.commonHp;
    c.hx = host.hero.position.x;
    c.hz = host.hero.position.z;
    if (this.def.armed > 0 || !story.tame) host.hero.heal(host.hero.maxHp * TALE.mends * dt);
    story.step(c);
    if (this.medals > this.shown && !this.def.fewer) host.cues?.emit("taleMedal", c.hx, c.hz, 0, this.medals);
    this.shown = Math.max(this.shown, this.medals);
    if (this.left > 0 || this.phase !== "told") return;
    if (story.late) story.late(c);
    else this.end(this.medals > 0);
  }

  /** After everybody has moved. */
  confine(): void {
    if (this.on) this.story?.confine?.(this.c);
  }

  /** Somebody has fallen at (x, z). */
  fell(x: number, z: number, kind: number): void {
    if (this.phase === "told") this.story?.fell?.(x, z, kind);
  }

  /** Where a player would go now. */
  lure(): Spot | null {
    return this.story?.lure(this.c) ?? null;
  }

  private send(id: EnemyId, x: number, z: number): number {
    const { swarm, hero } = this.host;
    const def: EnemyDef = ENEMIES[id];
    const hp = this.c.hp * def.hpMul * (def.elite ? GREAT : 1);
    const i = swarm.spawnAt(x, z, hp, ENEMY_INDEX[id], hero.position.x, hero.position.z);
    if (i >= 0 && this.story?.haste) swarm.hasten(i, this.story.haste);
    if (i >= 0) this.host.enter(id, i);
    return i;
  }

  private blast(x: number, z: number, reach: number, lives: number): void {
    const { swarm } = this.host;
    swarm.forEachAliveInRadius(x, z, reach, (i) => {
      swarm.shove(i, x, z, PUSH);
      swarm.damage(i, lives * this.c.hp, x, z);
    });
  }

  private end(won: boolean): void {
    if (this.phase !== "told") return;
    const { host, c } = this;
    this.phase = "over";
    this.endedAt = this.clock;
    this.won = won && this.medals > 0;
    host.swarm.heading = undefined;
    host.hazards.clear();
    // Nothing that happens now matters any more.
    host.swarm.crumble(true);
    host.cues?.emit(this.won ? "taleWon" : "taleLost", c.hx, c.hz, 0, this.won ? this.medals : 0);
  }

  record(): TaleRecord | undefined {
    if (!this.on) return undefined;
    return { id: this.id, won: this.won, medals: this.won ? this.medals : 0, score: this.score };
  }
}
