import { BALANCE, enemyHpAt, spawnRateAt } from "../content/balance";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { STAGES, type Stage, type StageEvent } from "../content/stages";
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

  constructor(
    private stage: Stage = STAGES.graveyard,
    private readonly rng: Rng = defaultRng,
  ) {
    this.reset(stage);
  }

  /**
   * Advance by `dt` at `elapsed` seconds into the run: fire due events, then spawn regular
   * enemies, never letting the living population exceed the cap.
   */
  update(dt: number, elapsed: number, alive: number, sink: DirectorSink): void {
    const events = this.stage.events;
    while (this.nextEvent < events.length && events[this.nextEvent].at <= elapsed) {
      const ev = events[this.nextEvent++];
      sink.event(ev, enemyHpAt(ev.at) * this.stage.hpMul * ENEMIES[ev.enemy].hpMul);
    }

    const wave = this.waveAt(elapsed);
    this.carry += spawnRateAt(elapsed) * wave.rateMul * dt;
    const base = enemyHpAt(elapsed) * this.stage.hpMul;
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

  /** Start over from the first second, on `stage` (by default the same one). */
  reset(stage: Stage = this.stage): void {
    this.stage = stage;
    this.waves = stage.waves.map((w) => {
      const ids = Object.keys(w.weights) as EnemyId[];
      let sum = 0;
      const cumulative = ids.map((id) => (sum += w.weights[id] ?? 0));
      return { from: w.from, rateMul: w.rateMul, ids, cumulative };
    });
    this.carry = 0;
    this.nextEvent = 0;
  }

  private waveAt(elapsed: number): WavePick {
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
