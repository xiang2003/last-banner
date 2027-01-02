import { ARMORY, ARMORY_IDS, boostsFor, UNLOCK_IDS } from "../../content/armory";
import { HERO_IDS, type HeroId } from "../../content/heroes";
import { POST_IDS, RAID, type PostId, type RaidCard } from "../../content/raid";
import { STAGE_IDS, type StageId } from "../../content/stages";
import { makeArmy, makeGameSwarm, makeGems, makeHero } from "../../test-support/fixtures";
import { deriveSeed, seededRng, shuffled } from "../../util/rng";
import { Bot } from "../Bot";
import type { RaidRecord } from "../raid/Raid";
import { PLAIN_RUN, Session } from "../Session";
import { trackDamage } from "./run";

/** How far a camp has come: what its armory gives, who sits round its fire, and how far its places are. */
export const CAMPS = {
  young: { armory: 0.4, lands: 2, guards: 3, level: 1 },
  grown: { armory: 0.8, lands: 5, guards: 6, level: 2 },
  full: { armory: 1, lands: STAGE_IDS.length, guards: HERO_IDS.length - 1, level: 3 },
} as const;
export type CampKind = keyof typeof CAMPS;

export interface RaidResult extends RaidRecord {
  hero: HeroId;
  level: number;
  kills: number;
  /** The most enemies at once. */
  crowd: number;
  /** After each watch: what stood, how much of the fire burned, and the hero's level. */
  watches: { stood: number; fire: number; level: number; alive: number; downs: number }[];
  /** The share of all damage dealt by the hero's weapons, by the army, by the places, and by the others. */
  shares: { own: number; army: number; posts: number; guards: number };
  /** …and by each place and each of the others. */
  by: Record<string, number>;
  /** What the hero lost of their life all in all, to bodies, blows and fire. */
  taken: { contact: number; hazard: number; burn: number };
}

const DT = 1 / 60;

export function raidCard(
  hero: HeroId,
  grade: number,
  seed: number,
  camp: CampKind,
  lands?: StageId[],
): RaidCard {
  const { lands: won, guards, level } = CAMPS[camp];
  const rng = seededRng(deriveSeed(seed, "card"));
  const [a, b, c] = lands ?? shuffled(STAGE_IDS.slice(0, won), rng);
  return {
    grade,
    lands: [a, b, c ?? a],
    guards: shuffled(
      HERO_IDS.filter((id) => id !== hero),
      rng,
    ).slice(0, guards),
    posts: Object.fromEntries(POST_IDS.map((id) => [id, level])) as Record<PostId, number>,
  };
}

const isPost = (id: string): boolean => (POST_IDS as readonly string[]).includes(id);

/** 夜襲營地, played by the bot (still: a hero who only stands by the fire). */
export function playRaid(
  hero: HeroId,
  grade: number,
  seed: number,
  camp: CampKind,
  { lands, still = false }: { lands?: StageId[]; still?: boolean } = {},
): RaidResult {
  const { swarm, time } = makeGameSwarm(seededRng(seed));
  const body = makeHero();
  const gems = makeGems();
  const session = new Session({
    hero: body,
    army: makeArmy(seed),
    swarm,
    gems,
    time,
    rng: seededRng(seed + 100),
  });
  const card = raidCard(hero, grade, seed, camp, lands);
  const { armory, lands: won } = CAMPS[camp];
  const boosts = boostsFor(
    Object.fromEntries(ARMORY_IDS.map((id) => [id, Math.round(ARMORY[id].costs.length * armory)])),
    new Set(UNLOCK_IDS),
    STAGE_IDS.slice(0, won),
  );
  session.restart(boosts, hero, card.lands[0], false, {
    ...PLAIN_RUN,
    raid: card,
    seed: seed * 7919 + grade,
  });
  const { raid } = session;
  const taken = trackDamage(session);
  const bot = new Bot(seed);
  const move = { x: 0, z: 0 };
  const watches: RaidResult["watches"] = [];
  let crowd = 0;
  let downs = 0;
  let down = new Set<string>();
  while (session.state === "playing" || session.state === "levelup") {
    if (session.state === "levelup") {
      session.choose(bot.pick(session));
      continue;
    }
    const { watch } = raid;
    if (!still) bot.steer(session, swarm, gems, move, DT);
    session.update(DT, move);
    crowd = Math.max(crowd, swarm.alive);
    const lie = new Set(raid.guards.list.filter((g) => !g.up).map((g) => g.id));
    for (const id of lie) if (!down.has(id)) downs++;
    down = lie;
    if (raid.watch !== watch || (raid.phase !== "night" && watches.length <= watch))
      watches.push({
        stood: raid.posts.filter((p) => p.stands).length,
        fire: raid.fire.hp,
        level: session.xp.level,
        alive: swarm.alive,
        downs,
      });
  }
  const sum = (kind: Parameters<typeof session.meter.list>[0], of?: (id: string) => boolean) =>
    session.meter.list(kind).reduce((n, r) => n + (!of || of(r.id) ? r.damage : 0), 0) /
    Math.max(1, session.meter.total);
  return {
    ...session.report().raid!,
    hero,
    level: session.xp.level,
    kills: session.kills,
    crowd,
    watches: watches.slice(0, RAID.watches),
    shares: {
      own: sum("weapon") + sum("trait") + sum("awaken"),
      army: sum("soldier") + sum("risen") + sum("colossus"),
      posts: sum("raid", isPost),
      guards: sum("raid", (id) => !isPost(id)),
    },
    by: Object.fromEntries(
      session.meter.list("raid").map((r) => [r.id, r.damage / Math.max(1, session.meter.total)]),
    ),
    taken: {
      contact: taken.contact / body.maxHp,
      hazard: taken.hazard / body.maxHp,
      burn: taken.burn / body.maxHp,
    },
  };
}
