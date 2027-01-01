import type { MomentId } from "../../content/chronicle";
import type { EnemySwarm } from "../EnemySwarm";
import type { MoveVector } from "../Input";
import type { Session } from "../Session";
import { stickCode, stickOf, TapeWriter, TICKS, type Beginning, type Mark, type Tape } from "./tape";

/** No step of the rules is longer (ticks): farther than that, things would pass through each other. */
const LONGEST = TICKS / 20;
/** So often it is written down how things stand (ticks). */
const CHECKS = TICKS * 10;
/** The world goes on for so long after the end (s): whoever fell has to lie, and the last blow to be seen. */
export const AFTERMATH = 3;

const figures = new Float64Array(9);
const words = new Uint32Array(figures.buffer);

/** How things stand, in one number: two runs that have the same are the same. */
export function pulse({ hero, kills, elapsed, xp, army }: Session, swarm: EnemySwarm): number {
  const { x, z } = hero.position;
  let marching = 0;
  for (const s of army.list) marching += s.position.x + s.position.z * 3;
  let about = 0;
  for (let i = 0; i < swarm.count; i++) about += swarm.x[i] + swarm.z[i] * 3;
  figures.set([x, z, hero.hp, kills, elapsed, xp.level, xp.xp, marching, about]);
  let hash = 0x811c9dc5;
  for (const word of words) hash = Math.imul(hash ^ word, 0x01000193) ^ (hash >>> 13);
  return hash >>> 0;
}

/**
 * Plays a run on its own clock and writes down what it was told: the steps and the stick, exactly as the rules
 * got them, every order in between, and what the rules asked of the world outside.
 */
export class Recorder {
  private tape = new TapeWriter();
  private start: Beginning | null = null;
  private writes = false;
  private marks: Mark[] = [];
  private answers: number[] = [];
  private said = true;
  /** Time that did not make a whole tick yet. */
  private rest = 0;
  private nextCheck = CHECKS;
  private endsAt = Infinity;
  private readonly stick: MoveVector = { x: 0, z: 0 };

  constructor(
    private readonly session: Session,
    private readonly swarm: EnemySwarm,
    private readonly time: { value: number },
  ) {}

  /** A run is on, and it is being written down. */
  get on(): boolean {
    return this.writes;
  }

  /** Begin with a new run of the session: `start` starts it. */
  begin(rules: string, start: () => void): void {
    const { session, time } = this;
    this.tape = new TapeWriter();
    this.marks = [];
    this.answers = [0];
    this.said = true;
    this.rest = 0;
    this.nextCheck = CHECKS;
    this.endsAt = Infinity;
    const clock = time.value;
    this.writes = true;
    session.orders.heard = (id, k, x, z) => this.tape.order(id, k, x, z);
    start();
    const { heroId: hero, stageId: stage, endless, mode, boosts, runSeed: seed, numbered: from } = session;
    const [banner, rival] = session.heirs;
    this.start = { rules, seed, clock, from, hero, stage, endless, mode, boosts, banner, rival };
  }

  /** No more of this one. */
  drop(): void {
    this.writes = false;
    this.session.orders.heard = null;
  }

  /** The world waits for a card to be taken. */
  private get waits(): boolean {
    return this.session.state === "levelup";
  }

  /** Let the run go on for `dt` seconds with the stick at `goes`. */
  drive(dt: number, goes: Readonly<MoveVector>): void {
    const { session } = this;
    if (this.waits) return;
    this.rest += dt * TICKS;
    const ticks = Math.round(this.rest);
    if (ticks <= 0) return;
    this.rest -= ticks;
    const code = stickCode(goes);
    const stick = stickOf(code, this.stick);
    const steps = Math.ceil(ticks / LONGEST);
    for (let k = 0, done = 0; k < steps; k++) {
      // (A card may have come up within the frame: the world waits.)
      if (this.waits) break;
      const part = Math.round(((k + 1) * ticks) / steps) - done;
      done += part;
      if (this.on) this.note(part, code);
      session.update(part / TICKS, stick);
    }
  }

  private note(ticks: number, code: number): void {
    const { tape, session } = this;
    if (tape.length >= this.endsAt) return;
    if (tape.length >= this.nextCheck) {
      this.nextCheck += CHECKS;
      tape.order("check", pulse(session, this.swarm));
    }
    tape.step(ticks, code);
  }

  /** The rules ask for something that no seed decides: whether somebody is loaded. */
  answer(yes: boolean): boolean {
    const { answers } = this;
    if (!this.writes) return yes;
    if (yes !== this.said) {
      answers.push(0);
      this.said = yes;
    }
    answers[answers.length - 1]++;
    return yes;
  }

  /** A moment worth going to is just now. */
  mark(id: MomentId, title: string): void {
    if (this.on) this.marks.push({ at: this.tape.length, id, title });
  }

  /** The run is over: only the aftermath is written down. */
  end(): void {
    this.endsAt = Math.min(this.endsAt, this.tape.length + AFTERMATH * TICKS);
  }

  /** All of it is written down, the aftermath too. */
  get done(): boolean {
    return this.tape.length >= this.endsAt;
  }

  /** What there is so far. */
  get film(): Tape | null {
    const { start, tape, marks, answers } = this;
    if (!start) return null;
    // (Nothing of it may change any more when the save does.)
    const begin = JSON.parse(JSON.stringify(start)) as Beginning;
    return { begin, length: tape.length, track: tape.track, answers: [...answers], marks: [...marks] };
  }
}
