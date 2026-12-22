import { SOLDIERS } from "../content/army";
import { ENEMIES, type EnemyDef } from "../content/enemies";
import type { EnemySwarm } from "./EnemySwarm";
import type { Gems } from "./Gems";
import { Hazards } from "./Hazards";
import type { Hero } from "./Hero";
import type { MoveVector } from "./Input";
import type { Offer } from "./progression";
import type { Session } from "./Session";

/**
 * A simple player: kites at the edge of the crowd, picks up gems and crystals, dodges telegraphed
 * strikes and closes in on bosses; picks cards like a sensible player. The balance sim plays whole
 * runs with it, and the browser's autoplay (`?bot=1`) and benchmark use it too.
 */
export class Bot {
  private wander: number;

  constructor(private readonly seed: number) {
    this.wander = seed;
  }

  /** Fill `move` for a step of `dt` seconds (the sim's step is 1/30 s). */
  steer(session: Session, swarm: EnemySwarm, gems: Gems, move: MoveVector, dt = BOT_STEP): void {
    this.wander += 0.002 * (dt / BOT_STEP);
    steer(session, swarm, gems, move, this.wander);
  }

  /** Index of the card to take from the current offers. */
  pick(session: Session): number {
    return pick(session.offers, session, this.seed);
  }
}

/** The step the bot's wander was tuned at (the sim's step). */
export const BOT_STEP = 1 / 30;

/** The bot backs away from anything closer than this, so enemies queue at the whirl's edge. */
const FLEE_RADIUS = 1.8;
/** When nothing is close, the bot walks to gems up to this far away, like a player would. */
const GEM_SEEK = 10;
/** An arrow at the screen's edge points at a relic, so the bot sees one from much further off. */
const RELIC_SEEK = 40;
/** A telegraphed strike landing within this many seconds makes the bot get out of it. */
const DODGE_WITHIN = 2.5;

// Candidate escape points: 16 directions at a few distances, nearest first.
const ESCAPES: [number, number][] = [];
for (const r of [1.5, 3, 5, 7.5]) {
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ESCAPES.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
}

function inDanger(hazards: Hazards, x: number, z: number, now: number): boolean {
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

/** If a strike is about to land on the hero (or it stands in fire), the nearest safe spot to run to. */
function escape(hazards: Hazards, hero: Hero, now: number): [number, number] | null {
  const hx = hero.position.x;
  const hz = hero.position.z;
  if (!inDanger(hazards, hx, hz, now)) return null;
  for (const [ox, oz] of ESCAPES) if (!inDanger(hazards, hx + ox, hz + oz, now)) return [ox, oz];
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

function steer(session: Session, swarm: EnemySwarm, gems: Gems, move: MoveVector, wander: number): void {
  const hero = session.hero;
  const out = escape(session.hazards, hero, session.time);
  if (out) {
    const d = Math.hypot(out[0], out[1]);
    move.x = out[0] / d;
    move.z = out[1] / d;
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
  // Soul crystals matter more than any gem, and a relic is worth crossing the field for.
  const headFor = (x: number, z: number, within: number) => {
    const ox = x - hero.position.x;
    const oz = z - hero.position.z;
    const d = Math.hypot(ox, oz);
    if (d === 0 || d >= within) return;
    gx += (ox / d) * 3;
    gz += (oz / d) * 3;
  };
  for (let k = 0; k < session.crystals.count; k++) {
    const p = session.crystals.positionOf(k);
    headFor(p.x, p.z, GEM_SEEK);
  }
  for (let k = 0; k < session.relics.count; k++)
    headFor(session.relics.x(k), session.relics.z(k), RELIC_SEEK);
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

/** The bot goes for a red war banner this near (nearer with a boss up), above this HP share. */
const BANNER_SEEK = 14;
const BANNER_SEEK_DUEL = 4;
const BANNER_HP = 0.5;

const DEFENSIVE = new Set(["vigor", "armor", "regen"]);

/**
 * Card choice of a sensible player: a merge first (a promotion's first card has the highest star); then the recruit that builds on the synergies it
 * already has (what the recruit cards' synergy badges point to); then levelling a weapon it has; a
 * new weapon while it has fewer than four; defence when hurt; then any weapon, any passive.
 */
function pick(offers: Offer[], session: Session, seed: number): number {
  // Evolutions: each seed favours one form slot, so a run of seeds tries all three of every weapon.
  if (offers[0]?.kind === "evolve") return (seed + offers.length) % offers.length;
  const find = (test: (o: Offer) => boolean) => offers.findIndex(test);
  const hurt = session.hero.hp < session.hero.maxHp * 0.6;
  const owned = session.loadout.weapons;
  const order = [
    find((o) => o.kind === "recruit" && o.star > 1),
    bestRecruit(offers, session),
    hurt ? find((o) => o.kind === "passive" && DEFENSIVE.has(o.id)) : -1,
    find((o) => o.kind === "weapon" && owned.has(o.id)),
    owned.size < 4 ? find((o) => o.kind === "weapon") : -1,
    find((o) => o.kind === "passive" && DEFENSIVE.has(o.id)),
    find((o) => o.kind === "weapon"),
    find((o) => o.kind === "passive"),
  ];
  return Math.max(0, order.find((i) => i >= 0) ?? 0);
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
    } else if (!kind.raisable) {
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
