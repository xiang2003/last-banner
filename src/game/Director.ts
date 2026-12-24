import { BALANCE, enemyHpAt, spawnRateAt } from "../content/balance";
import { ENDLESS, NO_CURSES, type CurseEffects, type EndlessPlan } from "../content/endless";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { MOUNT } from "../content/mounts";
import { STAGES, type Stage, type StageEvent, type Wave } from "../content/stages";
import { defaultRng, type Rng } from "../util/rng";

/** Where the director's decisions go (the session places and tracks the enemies). */
export interface DirectorSink {
  spawn(enemy: EnemyId, hp: number): void;
  /** A scheduled arrival; `hp` is per enemy. */
  event(ev: StageEvent, hp: number): void;
}

interface WavePick {
  from: number;
  rateMul: number;
  ids: EnemyId[];
  /** Running total of weights, for one random pick. */
  cumulative: number[];
}

/**
 * Decides when and which enemies appear, following the stage's timeline. The spawn rate grows with
 * time survived; fractional spawns carry over between frames so the rate is exact at any frame
 * rate. Every enemy's HP is the HP curve at that moment times the stage's and its type's multipliers.
 */
export class Director {
  private carry = 0;
  private nextEvent = 0;
  private waves: WavePick[] = [];
  /** Endless mode: the rotating waves, and the next elite and boss arrivals. */
  private endless: EndlessPlan | null = null;
  private loop: WavePick[] = [];
  private nextElite = 0;
  private eliteTurn = 0;
  private nextBoss = 0;
  private bossTurn = 0;
  /** How many have come before their time (see `rush` below), and stay away in return. */
  private early = 0;
  /** Endless mode's corruption: the curses taken so far, together. */
  curse: Readonly<CurseEffects> = NO_CURSES;

  constructor(
    private stage: Stage = STAGES.graveyard,
    private readonly rng: Rng = defaultRng,
  ) {
    this.reset(stage);
  }

  /**
   * Advance by `dt` at `elapsed` seconds into the run: fire due events, then spawn regular
   * enemies, never letting the living population exceed the cap. With `rush` over 1 the crowd comes
   * that many times as fast; later ones make up for it (see MOUNT.rush). Under 1 there are just fewer.
   */
  update(dt: number, elapsed: number, alive: number, sink: DirectorSink, rush = 1): void {
    const events = this.stage.events;
    while (this.nextEvent < events.length && events[this.nextEvent].at <= elapsed) {
      const ev = events[this.nextEvent++];
      sink.event(ev, this.hpFor(ev.enemy, ev.at));
    }
    if (this.endless) this.endlessEvents(elapsed, sink);

    const wave = this.waveAt(elapsed);
    const due = spawnRateAt(elapsed) * wave.rateMul * this.curse.rateMul * dt;
    const kept = rush > 1 ? 0 : Math.min(this.early, due * MOUNT.rush.after);
    this.early += due * Math.max(0, rush - 1) - kept;
    this.carry += due * rush - kept;
    const base = enemyHpAt(elapsed) * this.stage.hpMul * this.curse.hpMul;
    let room = BALANCE.spawn.maxAlive - alive;
    while (this.carry >= 1 && room > 0) {
      const id = this.pick(wave);
      sink.spawn(id, base * ENEMIES[id].hpMul);
      this.carry -= 1;
      room--;
    }
    // At the cap, do not bank spawns for a burst later.
    if (room <= 0) this.carry = Math.min(this.carry, 1);
  }

  /**
   * Start over from the first second, on `stage` (by default the same one); with an `endless` plan
   * the timeline goes on past the final boss.
   */
  reset(stage: Stage = this.stage, endless: EndlessPlan | null = null): void {
    this.stage = stage;
    this.waves = stage.waves.map(pickFor);
    this.endless = endless;
    this.loop = endless ? endless.waves.map(pickFor) : [];
    this.carry = 0;
    this.nextEvent = 0;
    this.nextElite = ENDLESS.eliteFrom;
    this.eliteTurn = 0;
    this.nextBoss = ENDLESS.bossFrom;
    this.bossTurn = 0;
    this.early = 0;
    this.curse = NO_CURSES;
  }

  /** Seconds into the run of the next rotating boss (endless mode only). */
  get nextBossAt(): number {
    return this.nextBoss;
  }

  /** Endless mode: an elite group every minute and a boss (later two) every five. */
  private endlessEvents(elapsed: number, sink: DirectorSink): void {
    const plan = this.endless!;
    while (plan.elites.length > 0 && elapsed >= this.nextElite) {
      const at = this.nextElite;
      const enemy = plan.elites[this.eliteTurn++ % plan.elites.length];
      const count = (1 + Math.floor((at - ENDLESS.eliteFrom) / ENDLESS.eliteGrowEvery)) * this.curse.eliteMul;
      const name = ENEMIES[enemy].name;
      sink.event(
        { at, enemy, count, announce: count > 1 ? `${name} ×${count}！` : `${name}出現！` },
        this.hpFor(enemy, at),
      );
      this.nextElite += ENDLESS.eliteEvery;
    }
    while (plan.bosses.length > 0 && elapsed >= this.nextBoss) {
      const at = this.nextBoss;
      const pair = at >= ENDLESS.pairFrom ? 2 : 1;
      const names: string[] = [];
      const picks: EnemyId[] = [];
      for (let k = 0; k < pair; k++) {
        const enemy = plan.bosses[this.bossTurn++ % plan.bosses.length];
        picks.push(enemy);
        names.push(ENEMIES[enemy].name);
      }
      const announce = pair > 1 ? `${names.join("與")}聯手來襲！` : `${names[0]}再臨！`;
      picks.forEach((enemy, k) =>
        sink.event({ at, enemy, count: 1, announce: k === 0 ? announce : "" }, this.hpFor(enemy, at)),
      );
      this.nextBoss += this.curse.bossEvery;
    }
  }

  private hpFor(enemy: EnemyId, at: number): number {
    return enemyHpAt(at) * this.stage.hpMul * this.curse.hpMul * ENEMIES[enemy].hpMul;
  }

  /** The toughest kind of the crowd that comes at `elapsed`. */
  toughest(elapsed: number): EnemyId {
    return this.waveAt(elapsed).ids.reduce((a, b) => (ENEMIES[b].hpMul > ENEMIES[a].hpMul ? b : a));
  }

  private waveAt(elapsed: number): WavePick {
    if (this.loop.length > 0 && elapsed >= ENDLESS.crowdFrom) {
      const turn = Math.floor((elapsed - ENDLESS.crowdFrom) / ENDLESS.waveEvery);
      return this.loop[turn % this.loop.length];
    }
    let w = this.waves[0];
    for (const wave of this.waves) if (wave.from <= elapsed) w = wave;
    return w;
  }

  private pick(wave: WavePick): EnemyId {
    const total = wave.cumulative[wave.cumulative.length - 1];
    const roll = this.rng() * total;
    for (let k = 0; k < wave.ids.length; k++) if (roll < wave.cumulative[k]) return wave.ids[k];
    return wave.ids[wave.ids.length - 1];
  }
}

function pickFor(w: Wave): WavePick {
  const ids = Object.keys(w.weights) as EnemyId[];
  let sum = 0;
  const cumulative = ids.map((id) => (sum += w.weights[id] ?? 0));
  return { from: w.from, rateMul: w.rateMul, ids, cumulative };
}
