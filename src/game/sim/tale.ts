import type { HeroId } from "../../content/heroes";
import { taleBoosts, TALES } from "../../content/tales";
import { makeRun } from "../../test-support/towerRun";
import { Bot } from "../Bot";
import { PLAIN_RUN } from "../Session";
import type { TaleRecord } from "../tale/Tale";

export interface TaleResult extends TaleRecord {
  seconds: number;
  /** What the hero had left (0–1), and the kills. */
  life: number;
  kills: number;
  /** The most enemies at once. */
  crowd: number;
}

const DT = 1 / 60;

/** 英雄外傳, played by the bot: `id`'s story to its end. */
export function playTale(id: HeroId, seed: number, watch?: (t: number) => void): TaleResult {
  const { session, hero, swarm, gems } = makeRun(TALES[id].land, false, seed);
  session.restart(taleBoosts(id), id, TALES[id].land, false, { ...PLAIN_RUN, tale: true, seed: seed * 7919 });
  const bot = new Bot(seed);
  const move = { x: 0, z: 0 };
  let crowd = 0;
  let steps = 0;
  const most = (TALES[id].seconds + 12) / DT;
  while (session.state === "playing" && steps++ < most) {
    bot.steer(session, swarm, gems, move, DT);
    session.update(DT, move);
    crowd = Math.max(crowd, swarm.alive);
    watch?.(steps * DT);
  }
  const { tale } = session.report();
  return { ...tale!, seconds: steps * DT, life: hero.hp / hero.maxHp, kills: session.kills, crowd };
}
