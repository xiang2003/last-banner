import type { EnemySwarm } from "../EnemySwarm";
import type { MoveVector } from "../Input";
import { SAND_ACTS } from "../sand/SandTable";
import type { Session } from "../Session";
import type { OrderId } from "./orders";
import { pulse } from "./Recorder";
import { stickOf, TapeReader, TICKS, type Tape } from "./tape";

/** Plays a tape in a session: the same rules, told the same things, make the same run. */
export class Player {
  private reader: TapeReader;
  private answers: number[] = [];
  private says = true;
  private readonly stick: MoveVector = { x: 0, z: 0 };
  /** Ticks from the start. */
  at = 0;
  /** Ticks that were asked for and did not make a whole step yet. */
  private owed = 0;
  /** It is not the run any more that was written down (another browser counts differently, say). */
  astray = false;

  constructor(
    private readonly session: Session,
    private readonly swarm: EnemySwarm,
    private readonly time: { value: number },
    readonly tape: Tape,
  ) {
    this.reader = new TapeReader(tape.track);
  }

  /** From the start (again). */
  begin(): void {
    const { session, tape } = this;
    const { clock, hero, stage, endless, mode, seed, from, boosts, banner, rival } = tape.begin;
    this.reader = new TapeReader(tape.track);
    this.answers = [...tape.answers];
    this.says = true;
    this.at = this.owed = 0;
    this.astray = false;
    session.orders.heard = null;
    this.time.value = clock;
    session.restart(boosts, hero, stage, endless, { ...mode, seed, from }, banner, rival);
  }

  get over(): boolean {
    return this.reader.over;
  }

  /** Which card is taken now, or what else is done about the cards (null: none are shown). */
  get turn(): { id: OrderId; k: number } | null {
    const { reader } = this;
    if (this.session.state !== "levelup" || reader.over) return null;
    return reader.order ? { id: reader.order, k: reader.k } : { id: "choose", k: 0 };
  }

  /** Play `ticks` more, as far as they make whole steps, but not past a draft unless `hasty`. */
  play(ticks: number, hasty = false): void {
    const { session } = this;
    this.owed += ticks;
    while (!this.reader.over) {
      if (session.state === "levelup") {
        if (!hasty) {
          this.owed = 0;
          break;
        }
        this.obey();
        continue;
      }
      const { reader } = this;
      if (reader.order) {
        this.carry(reader.order, reader.k, reader.x, reader.z);
        reader.next();
        continue;
      }
      if (reader.ticks > this.owed) break;
      this.owed -= reader.ticks;
      this.at += reader.ticks;
      session.update(reader.ticks / TICKS, stickOf(reader.stick, this.stick));
      if (--reader.left <= 0) reader.next();
    }
  }

  /** Do with the cards what was done. */
  obey(): void {
    const { reader, session } = this;
    if (reader.order) {
      const { order, k, x, z } = reader;
      this.carry(order, k, x, z);
      reader.next();
      return;
    }
    // Nobody took a card here when it was played: this is another run by now, but it goes on.
    this.astray = true;
    if (session.draft === "plan") session.sand.act("begin");
    else session.choose(0);
  }

  /** What the rules were told when they asked. */
  answer(): boolean {
    const { answers } = this;
    while (answers.length > 0 && answers[0] <= 0) {
      answers.shift();
      this.says = !this.says;
    }
    if (answers.length === 0) return true;
    answers[0]--;
    return this.says;
  }

  private carry(id: OrderId, k: number, x: number, z: number): void {
    const { session } = this;
    if (id === "choose") session.choose(k);
    else if (id === "reroll") session.reroll();
    else if (id === "banish") session.banish(k);
    else if (id === "formation") session.toggleFormation();
    else if (id === "giant") session.colossus.call();
    else if (id === "stairs") session.tower.ask();
    else if (id === "press") session.rift.press();
    else if (id === "card") session.throne.play(k, x, z);
    else if (id === "master") session.throne.summon(x, z);
    else if (id === "retreat") session.retreat();
    else if (id === "here") session.challenge.heed(k === 1);
    else if (id === "sand") session.sand.act(SAND_ACTS[k], x, z);
    else if (pulse(session, this.swarm) !== k) this.astray = true;
  }
}
