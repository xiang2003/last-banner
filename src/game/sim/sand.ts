import type { HeroId } from "../../content/heroes";
import { tableBoosts } from "../../content/sand";
import { STAGE_IDS, type StageId } from "../../content/stages";
import { makeArmy, makeGameSwarm, makeGems, makeHero } from "../../test-support/fixtures";
import { deriveSeed, seededRng, shuffled } from "../../util/rng";
import { SandBot, type SandKind } from "../sand/sandBot";
import type { SandRecord } from "../sand/SandTable";
import { PLAIN_RUN, Session } from "../Session";
import { trackDamage } from "./run";

/** One formation as it was fought. */
export interface WaveResult {
  wave: number;
  seconds: number;
  /** Of the hero's life: all together, and to bodies, blows and fire. */
  lost: number;
  taken: { contact: number; hazard: number; burn: number };
  /** Of ours: how many stood there, and how many fell. */
  stood: number;
  fell: number;
  /** The tent's level, and the gold that was left. */
  level: number;
  gold: number;
  won: boolean;
}

export interface SandResult extends SandRecord {
  won: boolean;
  waves: WaveResult[];
  /** The share of all damage that the hero's own weapons dealt. */
  own: number;
}

const DT = 1 / 30;

/** 沙盤推演, played by a bot: all ten formations, or as far as it gets. */
export function playSand(
  hero: HeroId,
  grade: number,
  seed: number,
  kind: SandKind,
  lands?: StageId[],
): SandResult {
  const { swarm, time } = makeGameSwarm(seededRng(seed));
  const body = makeHero();
  const army = makeArmy(seed);
  const session = new Session({
    hero: body,
    army,
    swarm,
    gems: makeGems(10),
    time,
    rng: seededRng(seed + 100),
  });
  const [a, b, c] = lands ?? shuffled(STAGE_IDS, seededRng(deriveSeed(seed, "lands")));
  session.restart(tableBoosts(STAGE_IDS), hero, a, false, {
    ...PLAIN_RUN,
    sand: { grade, lands: [a, b, c] },
    seed: seed * 7919 + grade,
  });
  const { sand } = session;
  const taken = trackDamage(session);
  let before = { ...taken };
  const bot = new SandBot(seededRng(seed * 31 + grade), kind);
  const waves: WaveResult[] = [];
  let life = 0;
  while (session.state === "playing" || session.state === "levelup") {
    if (session.state === "levelup") {
      if (sand.phase === "plan") {
        const past = waves.at(-1);
        if (past && !past.won && past.wave < sand.wave) past.won = true;
      }
      bot.play(session);
      if (session.state !== "levelup") {
        life = body.hp;
        before = { ...taken };
        waves.push({
          wave: sand.wave,
          seconds: 0,
          lost: 0,
          taken: { contact: 0, hazard: 0, burn: 0 },
          stood: army.living,
          fell: 0,
          level: sand.board.level,
          gold: sand.board.gold,
          won: false,
        });
      }
      continue;
    }
    session.update(DT, { x: 0, z: 0 });
    if (sand.phase !== "fight") continue;
    const now = waves.at(-1)!;
    now.seconds += DT;
    now.fell = now.stood - army.living;
    for (const k of ["contact", "hazard", "burn"] as const)
      now.taken[k] = (taken[k] - before[k]) / body.maxHp;
    now.lost = Math.max(now.lost, (life - body.hp) / body.maxHp);
  }
  const won = session.state === "won";
  if (won) waves.at(-1)!.won = true;
  const own = session.meter.list("weapon").reduce((sum, r) => sum + r.damage, 0);
  return { ...session.report().sand!, won, waves, own: own / Math.max(1, session.meter.total) };
}
