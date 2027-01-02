import { SOLDIERS } from "../content/army";
import { ENEMIES, type EnemyDef } from "../content/enemies";
import { DUEL } from "../content/generals";
import { LEGACY } from "../content/legacy";
import type { StopKind } from "../content/march";
import { PLOYS } from "../content/ploys";
import { DREAM } from "../content/rifts";
import { towardRing } from "./arena/arenaBot";
import type { EnemySwarm } from "./EnemySwarm";
import type { Gems } from "./Gems";
import { recipesInReach } from "./fusion";
import { Hazards, type Wave } from "./Hazards";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import { Ball } from "./omens/ball";
import { Bubbles } from "./omens/bubbles";
import { Lava } from "./omens/lava";
import { Mountain } from "./omens/mountain";
import { Statues } from "./omens/statues";
import { answerTo } from "./ploys/answer";
import type { Offer } from "./progression";
import { towardKeg } from "./heroes/kegBot";
import { Dream } from "./rift/worlds";
import { DrawnSword } from "./schools/DrawnSword";
import { drawWay } from "./schools/swordBot";
import type { Session } from "./Session";
import { deriveSeed, seededRng } from "../util/rng";

/**
 * A simple player: kites at the edge of the crowd, picks up gems and crystals, dodges telegraphed
 * strikes and closes in on bosses; picks cards like a sensible player. The balance sim plays whole
 * runs with it, and the browser's autoplay (`?bot=1`) and benchmark use it too.
 */
export class Bot {
  private wander: number;
  /** The run's time from which it enters 通天塔 and climbs until it falls (never, unless told to). */
  towerAt = Infinity;
  /** Whether it sees through 三十六計: every other one, always, or never. */
  wits: "half" | "all" | "none" = "half";
  /** 遠征: what it goes to wherever a road leads there, best first; otherwise any road is as good. */
  likes: readonly StopKind[] = [];

  constructor(private readonly seed: number) {
    this.wander = seed;
  }

  /** Fill `move` for a step of `dt` seconds (the sim's step is 1/30 s). */
  steer(session: Session, swarm: EnemySwarm, gems: Gems, move: MoveVector, dt = BOT_STEP): void {
    this.wander += 0.002 * (dt / BOT_STEP);
    if (session.elapsed >= this.towerAt) session.tower.ask();
    callGiant(session, swarm, session.hero);
    const { wits, seed } = this;
    const sees = wits === "all" || (wits === "half" && (seed + session.ploys.record.length) % 2 === 0);
    steer(session, swarm, gems, move, this.wander, sees);
  }

  /** Index of the card to take from the current offers. */
  pick(session: Session): number {
    if (session.draft === "tower") return session.elapsed >= this.towerAt ? 0 : 1;
    if (session.draft === "road" || session.draft === "rest") return this.way(session);
    if (session.draft === "chance") return this.fate(session);
    return pick(session.offers, session, this.seed);
  }

  /** What it does about whom it has met: now this, now that, but nothing that hurts while it is badly hurt. */
  private fate({ offers, hero, march }: Session): number {
    const all = offers.map((_, k) => k);
    const well = all.filter((k) => !hurts(offers[k]));
    const open = hero.hp < hero.maxHp * 0.45 && well.length > 0 ? well : all;
    const rng = seededRng(deriveSeed(this.seed, `fate ${march.path.length}`));
    return open[Math.floor(rng() * open.length)];
  }

  /** Which road it takes, and how it spends the night. */
  private way({ draft, offers, hero, march }: Session): number {
    // Badly hurt it sits down by the fire; otherwise the seeds try everything.
    if (draft === "rest" && hero.hp < hero.maxHp * 0.4) return 0;
    for (const kind of this.likes) {
      const k = offers.findIndex((o) => o.kind === "road" && o.stop.kind === kind);
      if (k >= 0) return k;
    }
    const rng = seededRng(deriveSeed(this.seed, `way ${march.path.length} ${draft}`));
    return Math.floor(rng() * offers.length);
  }
}

/** The bot calls the giant for a crowd of so many this near (m), for an elite or for a boss. */
const CALL_CROWD = 12;
const CALL_WITHIN = 8;

function callGiant({ colossus }: Session, swarm: EnemySwarm, hero: Hero): void {
  if (!colossus.ready) return;
  let near = 0;
  swarm.forEachAliveInRadius(hero.position.x, hero.position.z, CALL_WITHIN, (i) => {
    near += swarm.common(i) ? 1 : CALL_CROWD;
  });
  if (near >= CALL_CROWD) colossus.call();
}

/** The step the bot's wander was tuned at (the sim's step). */
export const BOT_STEP = 1 / 30;

/** The bot backs away from anything closer than this, so enemies queue at the whirl's edge. */
const FLEE_RADIUS = 1.8;
/** When nothing is close, the bot walks to gems up to this far away, like a player would. */
const GEM_SEEK = 10;
/** A telegraphed strike landing within this many seconds makes the bot get out of it. */
const DODGE_WITHIN = 2.5;

// Candidate escape points: 16 directions at a few distances, nearest first.
const ESCAPE_WAYS = 16;
const ESCAPES: [number, number][] = [];
for (const r of [1.5, 3, 5, 7.5]) {
  for (let k = 0; k < ESCAPE_WAYS; k++) {
    const a = (k / ESCAPE_WAYS) * Math.PI * 2;
    ESCAPES.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
}

/** It looks for the gap of a ring this long before it comes (s). */
const WAVE_AHEAD = 0.6;

/** Will the ring `w` run over (x, z) any moment now? */
function comes(w: Wave, x: number, z: number): boolean {
  const dx = x - w.x;
  const dz = z - w.z;
  const d = Math.hypot(dx, dz);
  if (d <= w.front || d >= w.radius || d - w.front > w.speed * WAVE_AHEAD) return false;
  return Math.acos(Math.max(-1, Math.min(1, (dx * w.dirX + dz * w.dirZ) / d))) > w.half - 0.08;
}

function inDanger(hazards: Hazards, x: number, z: number, now: number): boolean {
  if (hazards.bounds?.danger?.(x, z)) return true;
  if (hazards.waves.some((w) => comes(w, x, z))) return true;
  for (const h of hazards.list) {
    // Strikes about to land, aim lines (an arrow or a charge is coming down them), burning ground
    // and poison (slowing fog is only walked through).
    const soon =
      h.role === "strike"
        ? // A boss's ultimate is named on screen: a player moves at once, not in its last seconds.
          h.ultimate || h.at - now <= DODGE_WITHIN
        : h.role === "warning"
          ? h.shape === "line"
          : h.burn > 0 || h.poison > 0;
    if (soon && Hazards.contains(h, x, z, 0.6)) return true;
  }
  return hazards.pools?.contains(x, z, 0.4) ?? false;
}

/** 岩漿地板: firm ground comes before any goal. */
const FIRM = 100;

/**
 * If a strike is about to land on the hero (or it stands in fire), the nearest safe spot to run to:
 * of those equally near the one most on the way to `goal` (a direction), if the hero has one.
 */
function escape(
  hazards: Hazards,
  hero: Hero,
  now: number,
  goal: readonly [number, number] | null,
  /** 岩漿地板: is there ground? */
  firm?: (x: number, z: number) => boolean,
): readonly [number, number] | null {
  const hx = hero.position.x;
  const hz = hero.position.z;
  if (!inDanger(hazards, hx, hz, now)) return null;
  for (let ring = 0; ring < ESCAPES.length; ring += ESCAPE_WAYS) {
    let best: readonly [number, number] | null = null;
    let gain = -Infinity;
    for (let k = ring; k < ring + ESCAPE_WAYS; k++) {
      const [ox, oz] = ESCAPES[k];
      let along = goal ? ox * goal[0] + oz * goal[1] : 0;
      if (firm?.(hx + ox, hz + oz)) along += FIRM;
      if (along <= gain || inDanger(hazards, hx + ox, hz + oz, now)) continue;
      best = ESCAPES[k];
      gain = along;
    }
    if (best) return best;
  }
  return ultimateShelter(hazards, hx, hz);
}

/**
 * A boss's ultimate covers more ground than any nearby escape point: run for the nearest of its
 * safe circles, as a player reads the screen. (Only ultimates, so earlier strikes play as before.)
 */
function ultimateShelter(hazards: Hazards, hx: number, hz: number): [number, number] | null {
  let best: [number, number] | null = null;
  let bestD = Infinity;
  for (const h of hazards.list) {
    if (!h.ultimate || h.role !== "strike") continue;
    for (let k = 0; k < h.safe.length; k += 2) {
      const d = Math.hypot(h.safe[k] - hx, h.safe[k + 1] - hz);
      if (d < bestD) {
        bestD = d;
        best = [h.safe[k] - hx, h.safe[k + 1] - hz];
      }
    }
  }
  return best;
}

/** The courses `makeFor` weighs up, and how many enemies near a step it takes to outweigh its gain. */
const COURSES = Array.from({ length: 16 }, (_, k): [number, number] => {
  const a = (k / 16) * Math.PI * 2;
  return [Math.cos(a), Math.sin(a)];
});
const COURSE_STEP = 2.2;
const COURSE_LOOK = 4;
const COURSE_DANGER = 0.2;

/** The direction of the nearest relic (the arrow at the screen's edge shows it however far it is). */
function towardRelic(session: Session): [number, number] | null {
  const { x: hx, z: hz } = session.hero.position;
  const relics = session.relics;
  let way: [number, number] | null = null;
  let nearest = Infinity;
  for (let k = 0; k < relics.count; k++) {
    const d = Math.hypot(relics.x(k) - hx, relics.z(k) - hz);
    if (d >= nearest) continue;
    nearest = d;
    way = [(relics.x(k) - hx) / (d || 1), (relics.z(k) - hz) / (d || 1)];
  }
  return way;
}

/**
 * A chest is fetched from this far off (m), as an arrow at the screen's edge shows it; with a boss up only
 * one close by. Below this HP share the bot looks after itself first.
 */
const CHEST_SEEK = 25;
const CHEST_SEEK_DUEL = 6;
const CHEST_HP = 0.4;

/** The direction of the nearest chest worth the way, or of a barrel of 酒宴's (which heals whoever is hurt). */
function towardChest({ chests, hero, school }: Session, duel: boolean): [number, number] | null {
  let way: [number, number] | null = null;
  let nearest = duel ? CHEST_SEEK_DUEL : CHEST_SEEK;
  const look = (x: number, z: number) => {
    const [dx, dz] = [x - hero.position.x, z - hero.position.z];
    const d = Math.hypot(dx, dz);
    if (d >= nearest) return;
    nearest = d;
    way = [dx / (d || 1), dz / (d || 1)];
  };
  if (hero.hp >= hero.maxHp * CHEST_HP) for (let k = 0; k < chests.count; k++) look(chests.x(k), chests.z(k));
  const errand = school?.errand;
  if (errand) look(errand.x, errand.z);
  return way;
}

/** The bot goes to raise the fallen banner above this HP share, and once at it stays above the other. */
const LEGACY_HP = 0.6;
const LEGACY_HP_AT_IT = 0.35;
/** This near the banner it walks as in any fight (the shades are round it); farther off it runs round crowds. */
const LEGACY_NEAR = 5;

/** The bot settles its account with 宿敵 from this level on, and above this HP share. */
const RIVAL_LEVEL = 14;
const RIVAL_HP = 0.75;

/** Which way 宿敵 waits, for a bot that feels up to him. */
function towardRival({ vendetta, hero, xp }: Session): [number, number] | null {
  if (!vendetta.pointed || xp.level < RIVAL_LEVEL || hero.hp < hero.maxHp * RIVAL_HP) return null;
  const dx = vendetta.x - hero.position.x;
  const dz = vendetta.z - hero.position.z;
  const d = Math.hypot(dx, dz) || 1;
  return [dx / d, dz / d];
}

/** The way to the fallen banner still to be raised (m), once the player knows of it and is well enough. */
function towardLegacy({ legacy, hero }: Session): [number, number] | null {
  if (!legacy.known || legacy.raised) return null;
  if (hero.hp < hero.maxHp * (legacy.progress > 0 ? LEGACY_HP_AT_IT : LEGACY_HP)) return null;
  return [legacy.x - hero.position.x, legacy.z - hero.position.z];
}

/** To a powder keg the bot runs round a crowd, and straight at it from this near (m). */
const KEG_NEAR = 2;
const KEG_WILL = 2.5;

/** The bot walks to a kneeling giant if it can be there in time, and straight up to it from this near (m). */
const MOUNT_NEAR = 3.5;
const MOUNT_HP = 0.25;
/** It lets a crowd turn it aside less than on other ways. */
const MOUNT_WILL = 4;
/** And hardly at all on the way to a rift: whatever chases it stays behind there. */
const RIFT_WILL = 14;
/** As near as it goes to a general on his knee (m). */
const BESIDE = 1;

/** The direction of the giant on its knees, if it still waits long enough. */
function towardMount({ mounts, hero }: Session): [number, number] | null {
  const beast = mounts.kneeling;
  if (!beast || hero.hp < hero.maxHp * MOUNT_HP) return null;
  const dx = beast.x - hero.position.x;
  const dz = beast.z - hero.position.z;
  const d = Math.hypot(dx, dz) || 1;
  return d < beast.left * hero.speed * 0.7 ? [dx / d, dz / d] : null;
}

/** Through a rift the bot goes whenever it is in time: nobody dies in there. */
function towardRift({ rift, hero, time }: Session): [number, number] | null {
  if (rift.phase !== "open") return null;
  const dx = rift.x - hero.position.x;
  const dz = rift.z - hero.position.z;
  const d = Math.hypot(dx, dz) || 1;
  return d < (rift.closesAt - time) * hero.speed * 0.8 ? [dx / d, dz / d] : null;
}

/** 英雄外傳: how wide a berth it gives them on its way (m), and how much that weighs against where it is going. */
const BERTH = 2.6;
const WARY = 0.55;
/** So near a place it is there (m). */
const ARRIVED = 0.35;

/** 英雄外傳: to wherever the story wants one, out of the way of what falls there, and round whoever is near. */
function follow(session: Session, swarm: EnemySwarm, move: MoveVector): void {
  const { tale, hero, hazards, time } = session;
  const { x, z } = hero.position;
  const spot = tale.lure();
  const d = spot ? Math.hypot(spot.x - x, spot.z - z) : 0;
  const way: [number, number] = spot && d > ARRIVED ? [(spot.x - x) / d, (spot.z - z) / d] : [0, 0];
  const out = tale.tame ? null : escape(hazards, hero, time, way);
  let [ax, az] = out ?? way;
  if (!out)
    swarm.forEachAliveInRadius(x, z, BERTH, (i) => {
      const off = Math.hypot(x - swarm.x[i], z - swarm.z[i]) || 1;
      ax += (((x - swarm.x[i]) / off) * WARY * (BERTH - off)) / BERTH;
      az += (((z - swarm.z[i]) / off) * WARY * (BERTH - off)) / BERTH;
    });
  const long = Math.hypot(ax, az);
  move.x = long > 0.15 ? ax / Math.max(1, long) : 0;
  move.z = long > 0.15 ? az / Math.max(1, long) : 0;
}

/** 夜襲營地: so near to where it is needed it fights as anywhere (m); below this HP share it goes to the fire. */
const AT_POST = 3.2;
const TO_FIRE = 0.3;

/** 夜襲營地: the way to where the hero is needed most, or to the fire if badly hurt (null: it is there). */
function towardAlarm({ raid, hero }: Session): [number, number] | null {
  if (raid.phase !== "night") return null;
  const { x, z } = hero.position;
  const spot = hero.hp < hero.maxHp * TO_FIRE ? raid.fire : raid.lure();
  const d = Math.hypot(spot.x - x, spot.z - z);
  return d > AT_POST ? [(spot.x - x) / d, (spot.z - z) / d] : null;
}

/** 異界裂縫: in the other world it runs for whatever counts there, and out of the sleeper's way (m). */
const HIS_WAY = 4.5;
function explore(session: Session, swarm: EnemySwarm, gems: Gems, move: MoveVector): void {
  const { rift, hero } = session;
  const spot = rift.lure();
  if (!spot) {
    runDown(session, swarm, gems, move);
    return;
  }
  const { x, z } = hero.position;
  const d = Math.hypot(spot.x - x, spot.z - z) || 1;
  move.x = (spot.x - x) / d;
  move.z = (spot.z - z) / d;
  const { world } = rift;
  if (!(world instanceof Dream)) return;
  const shun = (fromX: number, fromZ: number, reach: number) => {
    const off = Math.hypot(x - fromX, z - fromZ) || 1e-3;
    const fear = 2.2 * Math.max(0, 1 - off / reach);
    // Round him rather than straight back.
    const side = Math.sign((x - fromX) * move.z - (z - fromZ) * move.x) || 1;
    move.x += (fear * (x - fromX - 0.6 * side * (z - fromZ))) / off;
    move.z += (fear * (z - fromZ + 0.6 * side * (x - fromX))) / off;
  };
  const i = swarm.indexOf(world.uid);
  if (i >= 0) shun(swarm.x[i], swarm.z[i], HIS_WAY);
  if (world.landing) shun(world.landing.x, world.landing.z, DREAM.wide + 1.5);
  const length = Math.hypot(move.x, move.z) || 1;
  move.x /= length;
  move.z /= length;
}

/** On a mount: how far ahead and how wide the bot looks for a crowd to run down (m). */
const RUN_LOOK = 14;
const RUN_WIDTH = 1.9;
const RUN_BIG = 6;

/** Ride down the course with most enemies on it, keeping on as before a little; gems lie on the way. */
function runDown({ hero }: Session, swarm: EnemySwarm, gems: Gems, move: MoveVector): void {
  const { x: hx, z: hz } = hero.position;
  const before = Math.hypot(move.x, move.z) || 1;
  const bx = move.x / before;
  const bz = move.z / before;
  let best = -Infinity;
  for (const [cx, cz] of COURSES) {
    let gain = 1.5 * (cx * bx + cz * bz);
    const along = (x: number, z: number, worth: number) => {
      const dx = x - hx;
      const dz = z - hz;
      const ahead = dx * cx + dz * cz;
      if (ahead > 0 && ahead < RUN_LOOK && Math.abs(dx * cz - dz * cx) < RUN_WIDTH)
        gain += worth * (1 - ahead / RUN_LOOK);
    };
    for (let i = 0; i < swarm.count; i++)
      if (swarm.isAlive(i)) along(swarm.x[i], swarm.z[i], swarm.common(i) ? 1 : RUN_BIG);
    for (let g = 0; g < gems.count; g++) along(gems.x[g], gems.z[g], 0.3);
    if (gain > best) {
      best = gain;
      move.x = cx;
      move.z = cz;
    }
  }
}

/**
 * Make for `way`: of sixteen courses the one that gains most ground for the fewest enemies met, as
 * a player runs round a crowd and not through it. Keeping on as before counts a little, or it would
 * dither at a crowd's corner.
 */
function makeFor(
  [ox, oz]: [number, number],
  hero: Hero,
  swarm: EnemySwarm,
  move: MoveVector,
  will = 1,
): void {
  const { x: hx, z: hz } = hero.position;
  const before = Math.hypot(move.x, move.z) || 1;
  const bx = move.x / before;
  const bz = move.z / before;
  let best = -Infinity;
  for (const [cx, cz] of COURSES) {
    const px = hx + cx * COURSE_STEP;
    const pz = hz + cz * COURSE_STEP;
    let danger = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const dx = swarm.x[i] - px;
      const dz = swarm.z[i] - pz;
      const d2 = dx * dx + dz * dz;
      if (d2 < COURSE_LOOK * COURSE_LOOK) danger += 1 / (d2 + 0.5);
    }
    const score = will * (cx * ox + cz * oz) + 0.3 * (cx * bx + cz * bz) - COURSE_DANGER * danger;
    if (score > best) {
      best = score;
      move.x = cx;
      move.z = cz;
    }
  }
}

function steer(
  session: Session,
  swarm: EnemySwarm,
  gems: Gems,
  move: MoveVector,
  wander: number,
  /** Whether it has seen through what the strategist plays. */
  sees: boolean,
): void {
  const hero = session.hero;
  // In the saddle the blows are the giant's to take.
  if (session.mounts.riding) {
    runDown(session, swarm, gems, move);
    return;
  }
  if (session.rift.inside) {
    explore(session, swarm, gems, move);
    return;
  }
  if (session.tale.on) {
    follow(session, swarm, move);
    return;
  }
  // 叫陣: whatever lies outside the ring has to wait.
  const { rages } = session.challenge;
  const relic = rages ? null : towardRelic(session);
  const beast = towardMount(session);
  const gap = towardRift(session);
  if (session.omens.rule instanceof Statues && plays(session, swarm, move)) return;
  const { rule } = session.omens;
  const firm = rule instanceof Lava ? (x: number, z: number) => rule.stands(x, z) : undefined;
  const scheme = sees ? answer(session, swarm) : null;
  const out = escape(session.hazards, hero, session.time, scheme?.way ?? gap ?? relic ?? beast, firm);
  if (out) {
    const d = Math.hypot(out[0], out[1]) || 1;
    move.x = out[0] / d;
    move.z = out[1] / d;
    return;
  }
  if (!(session.omens.rule instanceof Statues) && plays(session, swarm, move)) return;
  if (scheme) {
    if (scheme.off < THERE) move.x = move.z = 0;
    else if (scheme.off < MOUNT_NEAR) [move.x, move.z] = scheme.way;
    else makeFor(scheme.way, hero, swarm, move, PLOY_WILL);
    return;
  }
  // 鏡中擂台: up to whoever it will fight next, or to what has been thrown in.
  const ring = towardRing(session, swarm);
  if (ring) {
    const d = Math.hypot(ring[0], ring[1]);
    if (d < THERE) move.x = move.z = 0;
    else makeFor([ring[0] / d, ring[1] / d], hero, swarm, move);
    return;
  }
  if (gathers(session, swarm)) {
    move.x = move.z = 0;
    return;
  }
  if (spar(session, swarm, move)) return;
  if (gap) {
    const { x, z } = session.rift;
    const near = Math.hypot(x - hero.position.x, z - hero.position.z) < MOUNT_NEAR;
    if (near) [move.x, move.z] = gap;
    else makeFor(gap, hero, swarm, move, RIFT_WILL);
    return;
  }
  if (relic) {
    makeFor(relic, hero, swarm, move);
    return;
  }
  if (beast) {
    const { x, z } = session.mounts.kneeling!;
    const near = Math.hypot(x - hero.position.x, z - hero.position.z) < MOUNT_NEAR;
    if (near) [move.x, move.z] = beast;
    else makeFor(beast, hero, swarm, move, MOUNT_WILL);
    return;
  }
  const { offer } = session.generals;
  if (offer) {
    // 降將: stand by him until he has given his word.
    const dx = offer.x - hero.position.x;
    const dz = offer.z - hero.position.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d < offer.left * hero.speed * 0.7 && hero.hp >= hero.maxHp * MOUNT_HP) {
      if (d < MOUNT_NEAR) [move.x, move.z] = d < BESIDE ? [0, 0] : [dx / d, dz / d];
      else makeFor([dx / d, dz / d], hero, swarm, move, MOUNT_WILL);
      return;
    }
  }
  const alarm = towardAlarm(session);
  if (alarm) {
    makeFor(alarm, hero, swarm, move, 2);
    return;
  }
  const duel = duelTarget(swarm, hero) >= 0;
  const chest = rages ? null : towardChest(session, duel);
  if (chest) {
    makeFor(chest, hero, swarm, move);
    return;
  }
  // The banner of the army that fell here: a boss comes first.
  const legacy = duel || rages ? null : towardLegacy(session);
  const legacyFar = legacy ? Math.hypot(legacy[0], legacy[1]) : 0;
  if (legacy && legacyFar > LEGACY_NEAR) {
    makeFor([legacy[0] / legacyFar, legacy[1] / legacyFar], hero, swarm, move);
    return;
  }
  const grudge = duel || rages ? null : towardRival(session);
  if (grudge) {
    makeFor(grudge, hero, swarm, move);
    return;
  }
  // 居合: turned to where most stand in a row, it lets go.
  const cut = session.school instanceof DrawnSword ? drawWay(session.school, swarm, hero.position) : null;
  if (cut) {
    [move.x, move.z] = cut;
    return;
  }
  // 連環引信: straight through it at the last, or it rolls off to the side.
  const keg = towardKeg(session, swarm);
  if (keg) {
    if (keg.off < KEG_NEAR) [move.x, move.z] = keg.way;
    else makeFor(keg.way, hero, swarm, move, KEG_WILL);
    return;
  }
  let fx = 0;
  let fz = 0;
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    const dx = hero.position.x - swarm.x[i];
    const dz = hero.position.z - swarm.z[i];
    const d2 = dx * dx + dz * dz;
    const flee = FLEE_RADIUS + swarm.kinds[swarm.kind[i]].radius;
    if (d2 < flee * flee) {
      fx += dx / (d2 + 0.1);
      fz += dz / (d2 + 0.1);
    }
  }
  // Pulled toward the richest nearby gems (closer counts more), pushed away from enemies that
  // are about to touch; with neither, wander in a slow circle.
  let gx = 0;
  let gz = 0;
  for (let g = 0; g < gems.count; g++) {
    const ox = gems.x[g] - hero.position.x;
    const oz = gems.z[g] - hero.position.z;
    const d2 = ox * ox + oz * oz;
    if (d2 > GEM_SEEK * GEM_SEEK) continue;
    const w = 1 / (d2 + 1);
    gx += ox * w;
    gz += oz * w;
  }
  // Soul crystals matter more than any gem: head for them.
  for (let k = 0; k < session.crystals.count; k++) {
    const p = session.crystals.positionOf(k);
    const ox = p.x - hero.position.x;
    const oz = p.z - hero.position.z;
    const d = Math.hypot(ox, oz);
    // One at the hero's very feet lies in no direction.
    if (d > 0 && d < GEM_SEEK) {
      gx += (ox / d) * 3;
      gz += (oz / d) * 3;
    }
  }
  // A boss on the field: close in on it (or, while it is warded, on its nearest elite guard).
  const target = duelTarget(swarm, hero);
  if (target >= 0) {
    const ox = swarm.x[target] - hero.position.x;
    const oz = swarm.z[target] - hero.position.z;
    const d = Math.hypot(ox, oz);
    if (d > 2.5) {
      gx = ox / d;
      gz = oz / d;
    }
  }
  // A red war banner close by is worth taking: walk to it and stand there, while healthy enough. With
  // a boss up only one right beside the fight, for the shelter it gives.
  const reach = target >= 0 ? BANNER_SEEK_DUEL : BANNER_SEEK;
  const banner =
    hero.hp > hero.maxHp * BANNER_HP
      ? session.banners.nearestRed(hero.position.x, hero.position.z, reach)
      : null;
  let roam = 0.3;
  if (banner) {
    gx = banner.x - hero.position.x;
    gz = banner.z - hero.position.z;
    if (Math.hypot(gx, gz) < session.banners.def!.captureRadius * 0.6) {
      gx = 0;
      gz = 0;
      roam = 0.1;
    }
  }
  // 千年古森: with nothing better to do it walks once round a great old tree close by, as a player would.
  const round = target < 0 && !banner && !legacy ? aroundTree(session) : null;
  if (round) {
    [gx, gz] = round;
    roam = 0.1;
  }
  if (legacy) {
    const there = legacyFar < LEGACY.radius * 0.6;
    [gx, gz] = there ? [0, 0] : legacy;
    if (there) roam = 0.1;
  }
  // 霜嶺雪原: a blizzard drives it to the next brazier, unless a boss holds it where it is.
  const fire = target < 0 ? toFire(session) : null;
  if (fire) {
    [gx, gz] = fire;
    roam = 0.1;
  }
  const pull = Math.hypot(gx, gz);
  const push = Math.hypot(fx, fz);
  let mx = Math.cos(wander) * roam;
  let mz = Math.sin(wander) * roam;
  if (pull > 0) {
    mx += gx / pull;
    mz += gz / pull;
  }
  if (push > 0) {
    const k = Math.min(3, push * 3);
    mx += (fx / push) * k;
    mz += (fz / push) * k;
  }
  const len = Math.hypot(mx, mz) || 1;
  move.x = mx / len;
  move.z = mz / len;
}

/** A great old tree this near (m) is worth waking while the bot has more than this share of its HP. */
const TREE_SEEK = 8;
const TREE_HP = 0.6;
/** It walks this far (m) from the trunk's middle, and looks so far ahead round it (radians). */
const TREE_ROUND = 2.8;
const TREE_AHEAD = 0.8;

/** The way to and round the nearest great old tree that sleeps, or null. */
function aroundTree({ hero, eldertrees }: Session): [number, number] | null {
  if (!eldertrees.def || hero.hp < hero.maxHp * TREE_HP) return null;
  const { x, z } = hero.position;
  const tree = eldertrees.nearestAsleep(x, z, TREE_SEEK);
  if (!tree) return null;
  // On in the direction it has begun: turning back empties the ring.
  const at = Math.atan2(z - tree.z, x - tree.x) + (tree.turn < 0 ? -TREE_AHEAD : TREE_AHEAD);
  return [tree.x + Math.cos(at) * TREE_ROUND - x, tree.z + Math.sin(at) * TREE_ROUND - z];
}

/** 霜嶺雪原: a brazier this near (m) is worth running to in a blizzard, if it burns for so long yet (s). */
const FIRE_SEEK = 26;
const FIRE_LASTS = 3;
/** The bot lights one from this near (m), and then keeps within this share of its warm circle. */
const FIRE_STAND = 1.5;
const FIRE_KEEP = 0.6;

/** The way to the fire a blizzard drives one to ([0, 0]: it is reached), or null. */
export function toFire({ hero, frost }: Session): [number, number] | null {
  const { def, blizzard, fires } = frost;
  if (!def || blizzard.phase === "calm" || frost.ember) return null;
  const { x, z } = hero.position;
  const fire = fires.haven(x, z, FIRE_SEEK, FIRE_LASTS);
  if (!fire) return null;
  const near = fire.burns ? def.fires.warm * FIRE_KEEP : FIRE_STAND;
  return Math.hypot(fire.x - x, fire.z - z) < near ? [0, 0] : [fire.x - x, fire.z - z];
}

/** 叫陣: the bot keeps so far from his edge and from the ring's (m); with less than this share of its HP it leaves. */
const SPAR = 2.2;
const RING_EDGE = 1.2;
const RING_HP = 0.2;

/** Fight in the ring as a player does: round him at arm's length, never against the crowd. False: no duel is on. */
function spar({ challenge, hero }: Session, swarm: EnemySwarm, move: MoveVector): boolean {
  const foe = challenge.rages ? duelTarget(swarm, hero) : -1;
  if (foe < 0) return false;
  const { x: hx, z: hz } = hero.position;
  if (hero.hp < hero.maxHp * RING_HP) {
    const d = Math.hypot(hx - challenge.x, hz - challenge.z) || 1;
    move.x = (hx - challenge.x) / d;
    move.z = (hz - challenge.z) / d;
    return true;
  }
  const before = Math.hypot(move.x, move.z) || 1;
  const bx = move.x / before;
  const bz = move.z / before;
  const keep = SPAR + swarm.kinds[swarm.kind[foe]].radius;
  let best = -Infinity;
  for (const [cx, cz] of COURSES) {
    const px = hx + cx * COURSE_STEP;
    const pz = hz + cz * COURSE_STEP;
    const near = Math.max(0, keep - Math.hypot(px - swarm.x[foe], pz - swarm.z[foe]));
    const over = Math.max(0, Math.hypot(px - challenge.x, pz - challenge.z) - DUEL.radius + RING_EDGE);
    const far = Math.max(0, Math.hypot(px - swarm.x[foe], pz - swarm.z[foe]) - keep - 1);
    const score = 0.35 * (cx * bx + cz * bz) - 3 * near - 3 * over - 0.3 * far;
    if (score > best) {
      best = score;
      move.x = cx;
      move.z = cz;
    }
  }
  return true;
}

/** 木頭人: seconds the bot takes to stop, and when it dozes (one look in five). */
const HALT = 0.2;
const DOZE = 0.5;
/** 蹴鞠, 泡影: a ball (or a bubble) this near (m) and slower than this (m/s) is worth a kick. */
const BALL_NEAR = 5;
const BALL_SLOW = 6;

/** 眾神的遊戲: stand under the eye, hop from island to island, run into the ball and the bubbles. False: do as usual. */
function plays(session: Session, swarm: EnemySwarm, move: MoveVector): boolean {
  const { hero, omens } = session;
  const rule = omens.ruling ? omens.rule : null;
  const { x, z } = hero.position;
  if (rule instanceof Statues) {
    if (rule.seen < (Math.floor(session.elapsed / 4) % 5 === 0 ? DOZE : HALT)) return false;
    move.x = move.z = 0;
    return true;
  }
  if (rule instanceof Lava) {
    hop(rule, hero, swarm, move);
    return true;
  }
  if (rule instanceof Bubbles) {
    const b = rule.nearest(x, z, omens.ruled);
    if (b < 0) return false;
    const [bx, bz] = [rule.x[b] - x, rule.z[b] - z];
    const off = Math.hypot(bx, bz);
    if (off > BALL_NEAR || off < 1e-3) return false;
    makeFor([bx / off, bz / off], hero, swarm, move);
    return true;
  }
  if (!(rule instanceof Ball) || rule.theirs || rule.high > 0 || rule.speed > BALL_SLOW) return false;
  const dx = rule.x - x;
  const dz = rule.z - z;
  const d = Math.hypot(dx, dz);
  if (d > BALL_NEAR || d < 1e-3) return false;
  makeFor([dx / d, dz / d], hero, swarm, move);
  return true;
}

/** 岩漿地板: how far ahead (m) the bot looks for ground, and how near (m) an enemy is too near. */
const HOP_STEP = 0.7;
const HOP_ROOM = 2.4;

/** Dry ground first: on to the next island when this one goes, and on it wherever there is room. */
function hop(rule: Lava, { position: { x, z } }: Hero, swarm: EnemySwarm, move: MoveVector): void {
  const way = rule.refuge(x, z, move);
  const [wx, wz] = way ? [way.x, way.z] : [0, 0];
  let best = -Infinity;
  for (const [cx, cz] of [[0, 0], ...COURSES]) {
    const px = x + cx * HOP_STEP;
    const pz = z + cz * HOP_STEP;
    let crowd = 0;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const d2 = (swarm.x[i] - px) ** 2 + (swarm.z[i] - pz) ** 2;
      if (d2 < HOP_ROOM * HOP_ROOM) crowd += 0.5 / (d2 + 0.4);
    }
    // Better among enemies than in the lava.
    const score = 1.6 * (cx * wx + cz * wz) - (rule.stands(px, pz) ? 0 : 3) - 2 * (1 - Math.exp(-crowd));
    if (score <= best) continue;
    best = score;
    move.x = cx;
    move.z = cz;
  }
}

/** 三十六計: seconds it takes to think, as near as it goes to where it wants to be (m), and through whom. */
const THINKS = 1.5;
const THERE = 0.2;
const PLOY_WILL = 40;

/** Which way, and how far, a stratagem's tell sends one (null: nowhere in particular). */
function answer({ ploys, hero }: Session, swarm: EnemySwarm): { way: [number, number]; off: number } | null {
  if (ploys.phase !== "playing" || !ploys.id || PLOYS[ploys.id].seconds - ploys.left < THINKS) return null;
  const { x, z } = hero.position;
  const goal = answerTo(ploys.rule, swarm, x, z);
  if (!goal) return null;
  const [dx, dz] = [goal.x - x, goal.z - z];
  const off = Math.hypot(dx, dz);
  return { way: [dx / (off || 1), dz / (off || 1)], off };
}

/** 不動如山: with enemies this near (m), stand until the mountain's might is full; the next step frees it. */
const GATHER_NEAR = 6;

function gathers(session: Session, swarm: EnemySwarm): boolean {
  const { omens, hero } = session;
  if (omens.ruling !== "mountain" || !(omens.rule instanceof Mountain) || omens.rule.might >= 1) return false;
  return swarm.nearestAlive(hero.position.x, hero.position.z, 1, GATHER_NEAR, NEAREST) > 0;
}
const NEAREST = new Int32Array(1);

/** The bot goes for a red war banner this near (nearer with a boss up), above this HP share. */
const BANNER_SEEK = 14;
const BANNER_SEEK_DUEL = 4;
const BANNER_HP = 0.5;

const DEFENSIVE = new Set(["vigor", "armor", "regen"]);

/**
 * Card choice of a sensible player: a merge first; then the recruit that builds on the synergies it
 * already has (what the recruit cards' synergy badges point to); then levelling a weapon it has; a
 * new weapon while it has fewer than four; defence when hurt; then any weapon, any passive. (Of 將星's
 * cards the first: the highest star.)
 */
/** With fewer weapons than this the bot arms itself before it thinks of a recipe's passive. */
const ARMED = 2;

/**
 * The card that brings the furthest recipe the bot has the weapon for closer, or -1: its weapon at any
 * time, its passive once the bot is armed. Only the two furthest recipes count, as a player would not
 * chase every one at once.
 */
function towardFusion(offers: Offer[], session: Session): number {
  const { loadout } = session;
  const begun = recipesInReach(loadout).filter((r) => r.parts[0].level > 0);
  for (const { parts } of begun.slice(0, 2)) {
    for (const part of parts) {
      if (part.kind === "passive" && loadout.weapons.size < ARMED) continue;
      const k = offers.findIndex((o) => o.kind === part.kind && o.id === part.id);
      if (k >= 0) return k;
    }
  }
  return -1;
}

function pick(offers: Offer[], session: Session, seed: number): number {
  // Evolutions: each seed favours one form slot, so a run of seeds tries all three of every weapon.
  if (offers[0]?.kind === "evolve") return (seed + offers.length) % offers.length;
  // Fusions: the most demanding recipe comes first.
  if (offers[0]?.kind === "fuse") return 0;
  if (offers[0]?.kind === "inherit") return pickHeirloom(offers, session);
  // 加注: one more card while two or three lie open (each seed has a nerve of its own).
  const stake = offers.findIndex((o) => o.kind === "stake");
  if (stake > 0 && stake < 2 + (seed % 2)) return stake;
  const find = (test: (o: Offer) => boolean) => offers.findIndex(test);
  const hurt = session.hero.hp < session.hero.maxHp * 0.6;
  const owned = session.loadout.weapons;
  // 詞墜: what its equipment makes more of.
  const { favoured } = session.loadout;
  const order = [
    find((o) => o.kind === "recruit" && o.star > 1),
    bestRecruit(offers, session),
    hurt ? find((o) => o.kind === "passive" && DEFENSIVE.has(o.id)) : -1,
    towardFusion(offers, session),
    find((o) => o.kind === "weapon" && favoured.has(o.id) && (owned.has(o.id) || owned.size < 4)),
    find((o) => o.kind === "weapon" && owned.has(o.id)),
    owned.size < 4 ? find((o) => o.kind === "weapon") : -1,
    find((o) => o.kind === "gamble"),
    find((o) => o.kind === "passive" && DEFENSIVE.has(o.id)),
    find((o) => o.kind === "weapon"),
    find((o) => o.kind === "passive"),
  ];
  return Math.max(0, order.find((i) => i >= 0) ?? 0);
}

/** Of a fallen army's cards: the soldier (stars count most), then the weapon unless it has plenty. */
function pickHeirloom(offers: Offer[], session: Session): number {
  const first = session.loadout.weapons.size < 4 ? ["weapon", "soldier"] : ["soldier", "weapon"];
  for (const what of first) {
    const k = offers.findIndex((o) => o.kind === "inherit" && o.what === what);
    if (k >= 0) return k;
  }
  return 0;
}

/** The recruit offer whose faction and class the army has the most of already, or -1. */
function bestRecruit(offers: Offer[], session: Session): number {
  let best = -1;
  let bestScore = -1;
  offers.forEach((o, i) => {
    if (o.kind !== "recruit") return;
    const def = SOLDIERS[o.id];
    const score = session.army.synergyCount(def.faction) + session.army.synergyCount(def.class);
    if (score > bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

const BOSS_NAMES = new Set(
  Object.values(ENEMIES as Record<string, EnemyDef>)
    .filter((def) => def.boss)
    .map((def) => def.name),
);

/** The boss to fight, or its nearest elite guard while it cannot be hurt; -1 when no boss is up. */
function duelTarget(swarm: EnemySwarm, hero: Hero): number {
  let boss = -1;
  let guard = -1;
  let guardD = Infinity;
  for (let i = 0; i < swarm.count; i++) {
    if (!swarm.isAlive(i)) continue;
    const kind = swarm.kinds[swarm.kind[i]];
    if (BOSS_NAMES.has(kind.name)) {
      if (!swarm.invulnerable[i]) boss = i;
    } else if (!swarm.common(i)) {
      const d = Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
      if (d < guardD) {
        guardD = d;
        guard = i;
      }
    }
  }
  if (boss >= 0) return boss;
  return swarm.count > 0 && hasWardedBoss(swarm) ? guard : -1;
}

function hasWardedBoss(swarm: EnemySwarm): boolean {
  for (let i = 0; i < swarm.count; i++) if (swarm.isAlive(i) && swarm.invulnerable[i]) return true;
  return false;
}

/** Whether it can cost some of one's life. */
function hurts(o: Offer): boolean {
  return o.kind === "fate" && o.choice.ends.some((end) => end.boons.some((b) => b.kind === "hurt"));
}
