import { NO_BOOSTS, type RunBoosts } from "../content/armory";
import type { HeroId } from "../content/heroes";
import type { ArenaCard, Gate } from "../game/arena/Arena";
import type { MoveVector } from "../game/Input";
import { PLAIN_RUN } from "../game/Session";
import { DT, makeRun, slay, STILL, type Run } from "./towerRun";

/** Runs for the tests of 鏡中擂台: a headless session in the ring, and the few steps every one of them needs. */

export interface RingRun extends Run {
  /** Everything that was offered so far, in order. */
  drafts: string[];
}

/** A run that has just set out for the ring. */
export function inRing(
  card: Partial<ArenaCard> = {},
  hero: HeroId = "commander",
  seed = 3,
  boosts: RunBoosts = NO_BOOSTS,
): RingRun {
  const run = makeRun("graveyard", false, seed);
  run.session.restart(boosts, hero, "graveyard", false, {
    ...PLAIN_RUN,
    arena: { vows: [], champion: null, ...card },
  });
  return { ...run, drafts: [] };
}

/** One step; the hero cannot be hurt for long, and takes the first card of whatever is offered. */
export function step(run: RingRun, move: MoveVector = STILL): void {
  const { session, hero, drafts } = run;
  while (session.state === "levelup") {
    drafts.push(session.draft!);
    session.choose(0);
  }
  hero.hp = hero.maxHp;
  session.update(DT, move);
}

export function wait(run: RingRun, seconds: number, move: MoveVector = STILL): void {
  for (let t = 0; t < seconds; t += DT) step(run, move);
}

/** On until the next opponents stand at their places; they do. */
export function toGates(run: RingRun): readonly Gate[] {
  const { arena } = run.session;
  for (let k = 0; k < 600; k++) {
    if (arena.phase === "gates") return arena.gates;
    step(run);
  }
  throw new Error("nobody came");
}

/** Walk up to one of them, and on until he fights. Returns who it was. */
export function enter(run: RingRun, which = 0): Gate {
  const gate = toGates(run)[which];
  const { arena } = run.session;
  const { position } = run.hero;
  position.x = position.z = 0;
  step(run);
  for (let k = 0; k < 200 && arena.phase === "gates"; k++) {
    [position.x, position.z] = [gate.plateX, gate.plateZ];
    step(run);
  }
  if (arena.phase !== "fight") throw new Error("he does not fight");
  return gate;
}

/** Whoever has to fall falls. */
export function win(run: RingRun): void {
  for (const uid of run.session.arena.bosses) slay(run, uid);
  step(run);
}

/** Up to the gates of round `n`, whatever it takes. */
export function toRound(run: RingRun, n: number): void {
  while (run.session.arena.round < n) {
    enter(run);
    win(run);
  }
  toGates(run);
}
