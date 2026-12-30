import type { HeroId } from "../content/heroes";
import { STAGE_IDS, type StageId } from "../content/stages";
import { preyBoosts, type CardId } from "../content/throne";
import type { MoveVector } from "../game/Input";
import { PLAIN_RUN } from "../game/Session";
import type { Throne, ThroneCard } from "../game/throne/Throne";
import { DT, makeRun, STILL, type Run } from "./towerRun";

/** Runs for the tests of 換你當魔王: a night on one of the thrones, and the few steps every one of them needs. */

export interface NightRun extends Run {
  throne: Throne;
}

/** A night that has just begun. */
export function inNight(
  card: Partial<ThroneCard> = {},
  land: StageId = "graveyard",
  hero: HeroId = "commander",
  seed = 3,
): NightRun {
  const run = makeRun(land, false, seed);
  run.session.restart(preyBoosts(STAGE_IDS), hero, land, false, {
    ...PLAIN_RUN,
    throne: { grade: 0, ...card },
  });
  return { ...run, throne: run.session.throne };
}

/** One step; whatever a new watch offers is answered with the first of it. */
export function step(run: NightRun, move: MoveVector = STILL): void {
  if (run.session.state === "levelup") run.session.choose(0);
  run.session.update(DT, move);
}

/** Let `seconds` pass; `mend`: whatever the hero loses is given back before the next step. */
export function wait(run: NightRun, seconds: number, move: MoveVector = STILL, mend = false): void {
  for (let t = 0; t < seconds; t += DT) {
    if (mend) run.hero.hp = run.hero.maxHp;
    step(run, move);
  }
}

/** On to the beginning of watch `n` (0 = the first), the hero unhurt and the field as it may be. */
export function toWatch(run: NightRun, n: number): void {
  while (run.throne.watch < n) wait(run, 1, STILL, true);
}

/** `id` lies in the first place of the hand, and there is power for anything. */
export function deal(run: NightRun, id: CardId): number {
  run.throne.hand.slots[0] = id;
  run.throne.power = 99;
  return 0;
}

/** Play `id` so far from the hero (m). Whether it could be. */
export function play(run: NightRun, id: CardId, dx = 6, dz = 0): boolean {
  const { x, z } = run.hero.position;
  return run.throne.play(deal(run, id), x + dx, z + dz);
}
