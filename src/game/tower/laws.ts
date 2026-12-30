import { ENEMIES, ENEMY_IDS } from "../../content/enemies";
import { TOWER, TOWER_BOSSES, type LawId, type TowerBossId } from "../../content/tower";
import type { WeaponId } from "../../content/upgrades";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { BossContext } from "../enemies/bosses";
import { MODE, type EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";

/** What a law may read and act on each step (the floor's bosses' brains get the same). */
export interface LawContext extends BossContext {
  hero: Hero;
  army: Army;
  cues?: Cues;
  /** The middle of the arena. */
  x: number;
  z: number;
  /** 1–3: how many laws rule floors this high (each law has more teeth higher up). */
  tier: number;
  /** Uids of the bosses that have to fall. */
  readonly bosses: readonly number[];
  /** Bring another boss that has to fall as well. */
  addBoss(enemy: TowerBossId, x: number, z: number, hp: number): void;
  /** Give boss `uid` the attacks of `enemy` (null: none for now). */
  rebrain(uid: number, enemy: TowerBossId | null): void;
  /** How far from the middle one can stand now. */
  setRadius(radius: number): void;
  /** Take a weapon out of the hero's hands until the floor is over. */
  steal(weapon: WeaponId): void;
  /** The hero's weapons, the one that has dealt the most damage first. */
  weapons(): WeaponId[];
  /** What the player knows a weapon as: a fused skill has a name of its own. */
  title(id: WeaponId): string;
  say(text: string): void;
}

/** One law at work on one floor. */
export interface Law {
  readonly id: LawId;
  /** What the HUD shows beside its name ("" when there is nothing to say). */
  readonly status: string;
  update(c: LawContext): void;
  /** Would someone standing at (dx, dz) from the middle be hurt by it soon? (The bot asks.) */
  danger?(dx: number, dz: number, radius: number): boolean;
  /** How much of a blow on boss `i` gets through. */
  guard?(c: LawContext, i: number, amount: number): number;
  /** The world's pace for the next `dt` seconds of the hero's own time. */
  pace?(dt: number, moving: boolean): number;
}

/** One number for each tier. */
type Tiers = readonly [number, number, number];

const HERO_RADIUS = 0.4;

/** Where boss `uid` is in the swarm, or -1 once it has fallen. */
function standing(c: LawContext, uid: number): number {
  const i = c.swarm.indexOf(uid);
  return i >= 0 && c.swarm.isAlive(i) ? i : -1;
}

/** The meter's name for what falling stars do. */
export const STAR_SOURCE = "star";

/** A star bursts at (x, z): everyone within `radius` loses `share` of its max HP. */
export function starStrike(
  swarm: EnemySwarm,
  x: number,
  z: number,
  radius: number,
  share: number,
  cues?: Cues,
): void {
  const { source, sourceKind } = swarm;
  swarm.source = STAR_SOURCE;
  swarm.sourceKind = "secret";
  swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.damage(i, swarm.maxHp[i] * share, x, z));
  swarm.source = source;
  swarm.sourceKind = sourceKind;
  cues?.emit("starFall", x, z, radius);
}

const MIRROR = {
  /** It splits at this share of its HP; each half keeps this much of what is left. */
  at: 0.5,
  keep: 0.7,
  aside: 3,
  window: 8,
};

/** 鏡影: at half its HP the boss splits in two, and they have to fall within a few seconds. */
class Mirror implements Law {
  readonly id = "mirror";
  status = "";
  /** The HP each half began with (0: it has not split yet). */
  private half = 0;
  /** By when the second has to fall (0: both stand). */
  private fallBy = 0;
  private healed = false;

  update(c: LawContext): void {
    const { swarm, now } = c;
    const i = standing(c, c.bosses[0]);
    if (this.half === 0) {
      if (i < 0 || swarm.invulnerable[i] || swarm.hp[i] > swarm.maxHp[i] * MIRROR.at) return;
      this.half = swarm.hp[i] = swarm.maxHp[i] = Math.max(1, swarm.hp[i] * MIRROR.keep);
      // The image steps out to the side, as the hero sees it.
      const dx = swarm.x[i] - c.hx;
      const dz = swarm.z[i] - c.hz;
      const k = MIRROR.aside / (Math.hypot(dx, dz) || 1);
      const enemy = ENEMY_IDS[swarm.kind[i]] as TowerBossId;
      c.addBoss(enemy, swarm.x[i] - dz * k, swarm.z[i] + dx * k, this.half);
      c.cues?.emit("lawSplit", swarm.x[i], swarm.z[i], MIRROR.aside);
      c.say(`鏡影！兩個要在 ${MIRROR.window} 秒內先後倒下`);
      return;
    }
    this.status = "";
    const twin = standing(c, c.bosses[1] ?? -1);
    const left = i >= 0 ? i : twin;
    if (left < 0 || (i >= 0 && twin >= 0) || this.healed) return;
    if (this.fallBy === 0) this.fallBy = now + MIRROR.window;
    if (now < this.fallBy) {
      this.status = `剩 ${Math.ceil(this.fallBy - now)} 秒`;
      return;
    }
    this.healed = true;
    swarm.hp[left] = swarm.maxHp[left];
    c.cues?.emit("lawRise", swarm.x[left], swarm.z[left]);
    c.say("鏡影復原，剩下的那個補滿了生命");
  }
}

const SHRINK = {
  least: 7,
  speed: [0.22, 0.26, 0.3] as Tiers,
  spring: 16,
  /** Every one of so many parts of its HP lost sends the edge back. */
  parts: 4,
};

/** 縮界: the edge of the arena creeps in, and springs back when the boss has lost another quarter. */
class Shrink implements Law {
  readonly id = "shrink";
  private radius: number = TOWER.radius;
  private whole = 0;
  private part = SHRINK.parts;
  private springing = false;

  get status(): string {
    return `半徑 ${Math.round(this.radius)} 公尺`;
  }

  update(c: LawContext): void {
    let left = 0;
    for (const uid of c.bosses) {
      const i = standing(c, uid);
      if (i >= 0) left += c.swarm.hp[i];
    }
    this.whole = Math.max(this.whole, left);
    const part = Math.ceil((left / this.whole) * SHRINK.parts);
    if (part < this.part) {
      this.springing = true;
      c.cues?.emit("arenaSpring", c.x, c.z, TOWER.radius);
    }
    this.part = part;
    this.radius = this.springing
      ? Math.min(TOWER.radius, this.radius + SHRINK.spring * c.dt)
      : Math.max(SHRINK.least, this.radius - SHRINK.speed[c.tier - 1] * c.dt);
    if (this.radius >= TOWER.radius) this.springing = false;
    c.setRadius(this.radius);
  }
}

export const STAR_RING = {
  /** Radians per second. */
  turn: [0.26, 0.3, 0.34] as Tiers,
  /** Half the width of an arm, and of its gap (m). */
  width: 0.45,
  gap: 1.6,
  nearest: 4.5,
  farthest: 10,
  warn: 2,
  damage: 13,
};

/** 星環: arms of light turn round the middle like the hands of a clock, each with a gap in it. */
export class StarRing implements Law {
  readonly id = "starRing";
  readonly status = "";
  /** Where the first arm points (radians); the others are spread evenly. */
  angle = 0;
  /** Where each arm has its gap (m from the middle): as many as there are arms. */
  readonly gaps: number[] = [];
  /** They stand still, faintly, until then. */
  liveAt = 0;
  private turn = 0;

  update(c: LawContext): void {
    const { now, rng } = c;
    if (this.liveAt === 0) {
      this.liveAt = now + STAR_RING.warn;
      this.turn = STAR_RING.turn[c.tier - 1] * (rng() < 0.5 ? 1 : -1);
      for (let k = 0; k < c.tier; k++)
        this.gaps.push(STAR_RING.nearest + rng() * (STAR_RING.farthest - STAR_RING.nearest));
      // The first ones come up as far from the hero as they can.
      this.angle = Math.atan2(c.hz - c.z, c.hx - c.x) + Math.PI / c.tier;
    }
    if (now < this.liveAt) return;
    this.angle += this.turn * c.dt;
    const { x, z } = c.hero.position;
    if (this.touches(x - c.x, z - c.z)) c.hero.takeDamage(STAR_RING.damage, now);
  }

  private touches(dx: number, dz: number): boolean {
    const r = Math.hypot(dx, dz);
    for (let k = 0; k < this.gaps.length; k++) {
      if (Math.abs(r - this.gaps[k]) < STAR_RING.gap - HERO_RADIUS) continue;
      const a = this.angle + (k / this.gaps.length) * Math.PI * 2;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      if (dx * ux + dz * uz > 0 && Math.abs(dx * uz - dz * ux) < STAR_RING.width + HERO_RADIUS) return true;
    }
    return false;
  }

  danger(dx: number, dz: number): boolean {
    const r = Math.hypot(dx, dz);
    const theta = Math.atan2(dz, dx);
    const full = Math.PI * 2;
    for (let k = 0; k < this.gaps.length; k++) {
      if (Math.abs(r - this.gaps[k]) < STAR_RING.gap - HERO_RADIUS - 0.2) continue;
      // How far the arm still has to turn until it points here.
      const off = (theta - this.angle - (k / this.gaps.length) * full) * Math.sign(this.turn);
      const ahead = ((off % full) + full) % full;
      const near = (STAR_RING.width + HERO_RADIUS + 0.3) / Math.max(r, 0.8);
      if (ahead < Math.abs(this.turn) * 1.2 + near || ahead > full - near) return true;
    }
    return false;
  }
}

export const TIDE = {
  /** Seconds it pulls or pushes, and of calm before each. */
  flow: 4,
  calm: 1.2,
  speed: [1.9, 2.2, 2.5] as Tiers,
  /** Enemies are this much heavier. */
  enemies: 0.4,
  /** The whirl in the middle hurts while it pulls, the rim while it pushes (m). */
  eye: 2,
  rim: 1.3,
  damage: 10,
};

/** 潮汐: the floor pulls everyone to the middle, then pushes them to the rim. */
export class Tide implements Law {
  readonly id = "tide";
  /** -1: it pulls, 1: it pushes, 0: calm. */
  flow = 0;
  /** What it does next, or is doing: the whirl (-1) or the rim (1) is about to hurt. */
  coming = -1;
  private since = -1;

  get status(): string {
    return this.flow < 0 ? "吸入中" : this.flow > 0 ? "推出中" : this.coming < 0 ? "即將吸入" : "即將推出";
  }

  update(c: LawContext): void {
    if (this.since < 0) this.since = c.now;
    const half = TIDE.calm + TIDE.flow;
    const t = (c.now - this.since) % (half * 2);
    this.coming = t < half ? -1 : 1;
    this.flow = t % half < TIDE.calm ? 0 : this.coming;
    if (this.flow === 0) return;
    const { swarm, hero } = c;
    const step = this.flow * TIDE.speed[c.tier - 1] * c.dt;
    this.carry(c, hero.position, step);
    for (const s of c.army.list) this.carry(c, s.position, step);
    for (let i = 0; i < swarm.count; i++) {
      const dx = swarm.x[i] - c.x || 0.01;
      const dz = swarm.z[i] - c.z;
      const k = 1 + Math.max(-1, (step * TIDE.enemies) / (Math.hypot(dx, dz) || 1));
      swarm.x[i] = c.x + dx * k;
      swarm.z[i] = c.z + dz * k;
    }
    const r = Math.hypot(hero.position.x - c.x, hero.position.z - c.z);
    if (this.flow < 0 ? r < TIDE.eye : r > TOWER.radius - TIDE.rim) hero.takeDamage(TIDE.damage, c.now);
  }

  private carry(c: LawContext, p: { x: number; z: number }, step: number): void {
    // Who stands on the very middle is pushed out all the same.
    const dx = p.x - c.x || 0.01;
    const dz = p.z - c.z;
    const k = 1 + Math.max(-1, step / (Math.hypot(dx, dz) || 1));
    p.x = c.x + dx * k;
    p.z = c.z + dz * k;
  }

  danger(dx: number, dz: number, radius: number): boolean {
    const r = Math.hypot(dx, dz);
    return this.coming < 0 ? r < TIDE.eye + 0.8 : r > radius - TIDE.rim - 0.8;
  }
}

type Trick = "ring" | "fan" | "line" | "rain";

const THEFT = {
  every: [3.6, 3.2, 2.8] as Tiers,
  ring: { radius: 3.6, warn: 1, damage: 17 },
  fan: { shots: 5, spread: 0.24, speed: 7, damage: 10, range: 16 },
  line: { length: 15, width: 1.7, warn: 1, damage: 18 },
  rain: { drops: 3, radius: 1.6, apart: 3, warn: 1.1, damage: 15 },
};

/** How a boss uses each weapon against the hero, and the colour it is drawn in. */
const TRICKS: Readonly<Record<WeaponId, readonly [Trick, number]>> = {
  whirl: ["ring", 0xd8e6ff],
  fireball: ["fan", 0xff7a3a],
  chain: ["rain", 0xffe066],
  frost: ["ring", 0x8fe0ff],
  arcane: ["fan", 0xc58bff],
  holy: ["rain", 0xfff0b0],
  poison: ["rain", 0x9be35a],
  trail: ["line", 0xff9a4a],
  axe: ["fan", 0xd8c8a0],
  shield: ["fan", 0xf0d070],
  lance: ["line", 0xcfe0ff],
  gale: ["line", 0xa8f0d8],
  dice: ["rain", 0x7af0c0],
  fireworks: ["rain", 0xffcf5a],
  brush: ["line", 0x8fa4ff],
  quake: ["ring", 0xe8b060],
};

/** 竊技: the boss takes one of the hero's weapons (never the best one) and uses it. */
class Theft implements Law {
  readonly id = "theft";
  status = "";
  private weapon: WeaponId | null = null;
  private next = 0;

  update(c: LawContext): void {
    const { now, rng } = c;
    if (this.weapon === null) {
      const owned = c.weapons();
      if (owned.length > 1) {
        this.weapon = owned[1 + Math.floor(rng() * (owned.length - 1))];
        c.steal(this.weapon);
        c.say(`竊技！「${c.title(this.weapon)}」被奪走，擊倒首領就會歸還`);
        this.status = `${c.title(this.weapon)}被奪走`;
      } else {
        // A hero with a single weapon keeps it, and meets it in the boss's hands as well.
        this.weapon = owned[0] ?? "fireball";
        this.status = `模仿${c.title(this.weapon)}`;
      }
      this.next = now + THEFT.every[c.tier - 1];
    }
    if (now < this.next) return;
    this.next = now + THEFT.every[c.tier - 1];
    for (const uid of c.bosses) {
      const i = standing(c, uid);
      if (i < 0) continue;
      this.use(c, c.swarm.x[i], c.swarm.z[i], this.weapon);
      return;
    }
  }

  private use(c: LawContext, x: number, z: number, weapon: WeaponId): void {
    const { hazards, now, hx, hz, rng } = c;
    const [trick, color] = TRICKS[weapon];
    if (trick === "ring") {
      const { radius, warn, damage } = THEFT.ring;
      hazards.strike(now, warn, damage, { shape: "circle", x, z, radius, color });
    } else if (trick === "fan") {
      const { shots, spread, speed, damage, range } = THEFT.fan;
      const aim = Math.atan2(hz - z, hx - x);
      for (let k = 0; k < shots; k++) {
        const a = aim + (k - (shots - 1) / 2) * spread;
        hazards.shoot(x, z, Math.cos(a), Math.sin(a), speed, damage, range, color);
      }
    } else if (trick === "line") {
      const { length, width, warn, damage } = THEFT.line;
      const d = Math.hypot(hx - x, hz - z) || 1;
      hazards.strike(now, warn, damage, {
        shape: "line",
        x,
        z,
        dirX: (hx - x) / d,
        dirZ: (hz - z) / d,
        length,
        width,
        color,
      });
    } else {
      const { drops, radius, apart, warn, damage } = THEFT.rain;
      for (let k = 0; k < drops; k++) {
        // The first where the hero stands, the others beside it.
        const a = rng() * Math.PI * 2;
        const off = k === 0 ? 0 : apart;
        const spot = { x: hx + Math.cos(a) * off, z: hz + Math.sin(a) * off };
        hazards.strike(now, warn + k * 0.25, damage, { shape: "circle", ...spot, radius, color });
      }
    }
  }
}

const LEGION = {
  /** The shield's strength as a share of the boss's HP. */
  share: [0.06, 0.075, 0.09] as Tiers,
  /** What the hero's own blows do to it while soldiers stand. */
  hero: 0.3,
  exposed: 6,
  /** Seconds after breaking until it is back. */
  back: 14,
};

interface Shield {
  uid: number;
  hp: number;
  max: number;
  backAt: number;
}

/** 軍魂: a shield that soldiers break; behind it the boss is wide open for a while. */
export class Legion implements Law {
  readonly id = "legion";
  readonly shields: Shield[] = [];

  get status(): string {
    let up = 0;
    let most = 0;
    for (const s of this.shields) {
      up += Math.max(0, s.hp);
      most += s.max;
    }
    return up > 0 ? `護盾 ${Math.ceil((up / most) * 100)}%` : "破綻！";
  }

  update(c: LawContext): void {
    for (const uid of c.bosses) {
      const i = standing(c, uid);
      let s = this.shields.find((o) => o.uid === uid);
      if (!s) {
        const max = i < 0 ? 0 : c.swarm.maxHp[i] * LEGION.share[c.tier - 1];
        this.shields.push((s = { uid, hp: max, max, backAt: 0 }));
      }
      if (i < 0) s.hp = 0;
      else if (s.hp <= 0 && c.now >= s.backAt) s.hp = s.max;
    }
  }

  guard(c: LawContext, i: number, amount: number): number {
    const { swarm } = c;
    const s = this.shields.find((o) => o.uid === swarm.uid[i]);
    if (!s || s.hp <= 0) return amount;
    const own = swarm.sourceKind === "weapon" || swarm.sourceKind === "awaken";
    s.hp -= own && c.army.living > 0 ? amount * LEGION.hero : amount;
    if (s.hp <= 0) {
      s.backAt = c.now + LEGION.back;
      swarm.expose(i, c.now + LEGION.exposed);
      c.cues?.emit("shieldBreak", swarm.x[i], swarm.z[i], swarm.kinds[swarm.kind[i]].radius);
      c.say("護盾破了，趁現在！");
    }
    return 0;
  }
}

const REBIRTH = { hp: 0.45, down: 2 };
/** Whose attacks it may come back with: not of those who fall and rise, or turn untouchable, by themselves. */
const SECOND_LIVES = TOWER_BOSSES.filter((id) => id !== "archangel" && id !== "lichKing");

/** 輪迴: the boss gets up once more, and fights like another. */
class Rebirth implements Law {
  readonly id = "rebirth";
  status = "";
  private lives: "first" | "down" | "second" = "first";
  private upAt = 0;

  update(c: LawContext): void {
    const { swarm, now } = c;
    const [uid] = c.bosses;
    const i = standing(c, uid);
    if (i < 0) return;
    if (this.lives === "first") {
      swarm.undying[i] = 1;
      if (swarm.hp[i] > 1) return;
      this.lives = "down";
      this.upAt = now + REBIRTH.down;
      swarm.invulnerable[i] = 1;
      swarm.mode[i] = MODE.hold;
      c.rebrain(uid, null);
      c.hazards.clear();
      this.status = "正在站起";
      c.say("它倒下了……不，它又站起來了！");
    } else if (this.lives === "down" && now >= this.upAt) {
      this.lives = "second";
      swarm.undying[i] = swarm.invulnerable[i] = 0;
      swarm.hp[i] = swarm.maxHp[i] * REBIRTH.hp;
      swarm.mode[i] = MODE.chase;
      const others = SECOND_LIVES.filter((id) => id !== ENEMY_IDS[swarm.kind[i]]);
      const next = others[Math.floor(c.rng() * others.length)];
      c.rebrain(uid, next);
      this.status = `${ENEMIES[next].name}的招式`;
      c.cues?.emit("lawRise", swarm.x[i], swarm.z[i]);
      c.say(`輪迴！它改用${ENEMIES[next].name}的招式`);
    }
  }
}

const METEOR = {
  every: [3.8, 3.5, 3.2] as Tiers,
  warn: 1.3,
  radius: 2.2,
  /** The second and third star fall about this far from the hero. */
  apart: 4.5,
  damage: 24,
  /** What it takes from an enemy it hits, as a share of its max HP. */
  share: 0.04,
  burns: 5,
  color: 0xffc66a,
};

/** 墜星: stars fall where the hero stands, and hurt a boss lured under them the most. */
class Meteor implements Law {
  readonly id = "meteor";
  readonly status = "";
  private next = 0;
  private readonly falling: { x: number; z: number; at: number }[] = [];

  update(c: LawContext): void {
    const { hazards, now, rng } = c;
    const { warn, radius, apart, damage, color } = METEOR;
    if (now >= this.next) {
      this.next = now + METEOR.every[c.tier - 1];
      for (let k = 0; k < c.tier; k++) {
        const a = rng() * Math.PI * 2;
        const off = k === 0 ? 0 : apart;
        const x = c.hx + Math.cos(a) * off;
        const z = c.hz + Math.sin(a) * off;
        const { at } = hazards.strike(now, warn + k * 0.3, damage, { shape: "circle", x, z, radius, color });
        this.falling.push({ x, z, at });
      }
    }
    for (let k = this.falling.length - 1; k >= 0; k--) {
      const star = this.falling[k];
      if (now < star.at) continue;
      this.falling.splice(k, 1);
      starStrike(c.swarm, star.x, star.z, radius, METEOR.share, c.cues);
      hazards.fire(now, METEOR.burns, { shape: "circle", x: star.x, z: star.z, radius: radius * 0.8 });
    }
  }
}

const MIST = {
  clear: [6.5, 6, 5.5] as Tiers,
  /** What gets through to a boss out in the mist. */
  dull: 0.4,
  step: 0.8,
};

/** 迷霧: only what is near the hero is clear; a boss out in it is hard to see and to hurt. */
class Mist implements Law {
  readonly id = "mist";
  readonly status = "";
  private stepAt = 0;

  update(c: LawContext): void {
    const { swarm, now } = c;
    swarm.veil = MIST.clear[c.tier - 1];
    if (now < this.stepAt) return;
    this.stepAt = now + MIST.step;
    for (const uid of c.bosses) {
      const i = standing(c, uid);
      if (i >= 0 && swarm.hidden(i)) c.cues?.emit("mistStep", swarm.x[i], swarm.z[i], 1.4);
    }
  }

  guard(c: LawContext, i: number, amount: number): number {
    return c.swarm.hidden(i) ? amount * MIST.dull : amount;
  }
}

const SANDS = {
  slow: 0.4,
  fast: 1.6,
  /** Seconds that can be borrowed before they have to be paid back. */
  most: 2.5,
};

/** 時砂: time lent to a hero who stands still, and taken back afterwards. */
class Sands implements Law {
  readonly id = "sands";
  /** Seconds of the world's time borrowed so far. */
  private debt = 0;
  private paying = false;

  get status(): string {
    return this.debt <= 0 ? "" : `${this.paying ? "償還" : "借來"} ${this.debt.toFixed(1)} 秒`;
  }

  update(): void {
    // Everything it does is in the pace.
  }

  pace(dt: number, moving: boolean): number {
    if (moving && this.debt > 0) this.paying = true;
    if (this.paying) {
      this.debt -= dt * (SANDS.fast - 1);
      if (this.debt <= 0) {
        this.debt = 0;
        this.paying = false;
      }
      return SANDS.fast;
    }
    if (moving) return 1;
    this.debt += dt * (1 - SANDS.slow);
    this.paying = this.debt >= SANDS.most;
    return SANDS.slow;
  }
}

const MAKERS: Readonly<Record<LawId, () => Law>> = {
  mirror: () => new Mirror(),
  shrink: () => new Shrink(),
  starRing: () => new StarRing(),
  tide: () => new Tide(),
  theft: () => new Theft(),
  legion: () => new Legion(),
  rebirth: () => new Rebirth(),
  meteor: () => new Meteor(),
  mist: () => new Mist(),
  sands: () => new Sands(),
};

export function createLaw(id: LawId): Law {
  return MAKERS[id]();
}
