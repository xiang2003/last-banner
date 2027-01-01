import type { HeroId } from "../content/heroes";
import { TALE, taleBoosts, TALES } from "../content/tales";
import { PLAIN_RUN } from "../game/Session";
import type { Spot } from "../game/tale/story";
import { makeRun, wait } from "./towerRun";

/** Runs for the tests of 英雄外傳: the story of `id` from its first word on. */
export function inTale(id: HeroId, seed = 3) {
  const run = makeRun(TALES[id].land, false, seed);
  run.session.restart(taleBoosts(id), id, TALES[id].land, false, { ...PLAIN_RUN, tale: true, seed });
  return { ...run, tale: run.session.tale };
}
export type TaleRun = ReturnType<typeof inTale>;

/** Its words have been read, and its clock has just begun. */
export function opened(id: HeroId, seed = 3): TaleRun {
  const run = inTale(id, seed);
  wait(run, TALE.overture + 0.05);
  return run;
}

/** The rules of the story that is told. */
export function storyOf<T>(run: TaleRun, rules: new () => T): T {
  const { story } = run.tale;
  if (!(story instanceof rules)) throw new Error("Another story is told");
  return story;
}

/** The hero stands at (x, z) from now on. */
export const stand = (run: TaleRun, { x, z }: Readonly<Spot>): unknown => run.hero.position.set(x, 0, z);

/** `seconds` in which the hero does not leave (x, z), whoever shoves. */
export function stay(run: TaleRun, at: Readonly<Spot>, seconds: number): void {
  for (let t = 0; t < seconds; t += 0.1) {
    stand(run, at);
    wait(run, 0.1);
  }
  stand(run, at);
}
