import type { HazardLook } from "../content/enemyArts";
import { BALANCE } from "../content/balance";
import type { Effects } from "../render/Effects";
import type { Army } from "./army/Army";
import type { Cues } from "./cues";
import { FrostWorks } from "./enemies/bosses/frostWorks";
import type { Hero } from "./Hero";
import type { Pools } from "./Pools";

/**
 * Enemy attacks that are not bodies: telegraphed strikes, lingering zones and projectiles.
 *
 * Every strike is announced: its shape is drawn on the ground for `warn` seconds before it lands,
 * so a careful player can always step out. Shapes:
 * - circle: within `radius` of (x, z).
 * - line: a strip `length` long and 2×`width` wide from (x, z) along (dirX, dirZ).
 * - arc: within `radius` and within `halfAngle` of (dirX, dirZ) — a cone in front.
 * - ring: between `inner` and `radius`, except a safe gap of `halfAngle` around (dirX, dirZ).
 * - storm: within `radius`, except inside any of the `safe` circles.
 *
 * Besides: waves, rings that run outward along the ground and strike whoever they pass, except through
 * their gap; and shots, which may fly on a curve.
 *
 * Simulation only; render/HazardView draws `list` and `shots` read-only.
 */
export type HazardShape = "circle" | "line" | "arc" | "ring" | "storm";

/**
 * strike: lands once after the warning. zone: slows (and, with `burn`, sets fire) while it lasts.
 * warning: shown, never lands.
 */
export type HazardRole = "strike" | "zone" | "warning";

/** One whose blows strike the crowd as well as the hero. */
export interface Crossfire {
  /** Its `uid` (0: nobody now). */
  readonly by: number;
  /** A blow of its has come down: on everybody within `reach` of (x, z) of whom `hits` says so. */
  strike(x: number, z: number, reach: number, hits: (px: number, pz: number, r: number) => boolean): void;
}

export interface Hazard {
  /** Unique per activation (pooled objects are reused). */
  id: number;
  /** The `uid` of the boss who laid it down (0: anybody else). */
  by: number;
  role: HazardRole;
  shape: HazardShape;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  radius: number;
  inner: number;
  halfAngle: number;
  width: number;
  length: number;
  /** Storm only: centres (x, z pairs) of the safe circles and their radius. */
  safe: number[];
  safeRadius: number;
  /** When it was created and when it lands (strike/warning) or ends (zone). */
  born: number;
  at: number;
  damage: number;
  /** Zone: hero speed multiplier inside. */
  slow: number;
  /**
   * Fire. Strike: burn stacks it adds to the hero it hits. Zone: burning ground, adding this many
   * stacks per BALANCE.burn.groundStacksPerSecond to a hero standing in it and burning soldiers.
   */
  burn: number;
  /** Its fire may burn the hero to death (bosses). */
  burnLethal: boolean;
  /** Zone: poison damage per second to a hero standing in it (soldiers take BALANCE.poison's). */
  poison: number;
  /** Strike: leaves a poison pool of its radius for this many seconds where it lands (0 = none). */
  pool: number;
  /**
   * Strike: instead of `damage`, it takes this share of the max HP of each one it hits (0 = use
   * `damage`). A boss's ultimate: as dangerous at the end of a run as at its start.
   */
  share: number;
  /** A boss's ultimate: drawn with a heavy edge so it stands out from everything else. */
  ultimate: boolean;
  color: number;
  /** Whose hand it comes from: how its mark and its landing look. */
  look: HazardLook;
  /** Strike: what is thrown there, from where (null = nothing is seen flying). */
  thrown: Thrown | null;
  fromX: number;
  fromZ: number;
  /** A view of its own draws it (it moves about): HazardView leaves it out. */
  unseen: boolean;
}

/** A ring running outward from (x, z), open within `half` radians of (dirX, dirZ). */
export interface Wave {
  id: number;
  /** The `uid` of the boss who sent it (0: anybody else). */
  by: number;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  half: number;
  radius: number;
  speed: number;
  color: number;
  look: HazardLook;
  damage: number;
  /** When it sets out, and how far it has run. */
  born: number;
  front: number;
}

/** What may be thrown high through the air. */
export type Thrown = "arrow" | "flask" | "rock";

/** A body the enemies' blows can meet, besides the hero and the soldiers. */
export interface Guest {
  readonly stands: boolean;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  hurt(amount: number): void;
}

/** How a shot looks. */
export const SHOT_LOOKS = ["orb", "arrow", "spine", "dart", "ring", "leaf", "axe", "icicle"] as const;
export type EnemyShotLook = (typeof SHOT_LOOKS)[number];

/** Where a shot goes on to when it has flown its range: a unit vector, and how far. */
export interface Bounce {
  dirX: number;
  dirZ: number;
  range: number;
}

export type HazardSpec = Partial<Omit<Hazard, "id" | "born" | "at" | "safe">> & {
  shape: HazardShape;
  x: number;
  z: number;
  safe?: readonly number[];
};

const MAX_SHOTS = 96;
const SHOT_RADIUS = 0.3;
/** 鏡中之我: a shot of its cuts whoever is so near (m), this often (s). */
const SHOT_CUTS = 0.7;
const CUT = 0.12;
const HERO_RADIUS = 0.5;
const SOLDIER_RADIUS = 0.45;
const BURN = BALANCE.burn;
const POISON = BALANCE.poison;

export class Hazards {
  /** Active hazards (read-only outside). */
  readonly list: Hazard[] = [];
  private readonly free: Hazard[] = [];
  private nextId = 1;

  // Enemy projectiles (structure of arrays).
  shotCount = 0;
  readonly shotX = new Float32Array(MAX_SHOTS);
  readonly shotZ = new Float32Array(MAX_SHOTS);
  readonly shotDx = new Float32Array(MAX_SHOTS);
  readonly shotDz = new Float32Array(MAX_SHOTS);
  private readonly shotSpeed = new Float32Array(MAX_SHOTS);
  private readonly shotLeft = new Float32Array(MAX_SHOTS);
  private readonly shotDamage = new Float32Array(MAX_SHOTS);
  private readonly shotBurn = new Uint8Array(MAX_SHOTS);
  /** Seconds and radius of the poison pool a shot leaves where it ends (0 = none). */
  private readonly shotPool = new Float32Array(MAX_SHOTS);
  private readonly shotPoolRadius = new Float32Array(MAX_SHOTS);
  readonly shotColor = new Uint32Array(MAX_SHOTS);
  /** How fast it turns (radians a second), and its place in SHOT_LOOKS. */
  private readonly shotTurn = new Float32Array(MAX_SHOTS);
  readonly shotLook = new Uint8Array(MAX_SHOTS);
  /** The `uid` of whoever threw it (0: somebody who is not named). */
  private readonly shotBy = new Uint32Array(MAX_SHOTS);
  /** Where it goes on to where its way ends, and how far (0: nowhere). */
  private readonly shotOnX = new Float32Array(MAX_SHOTS);
  private readonly shotOnZ = new Float32Array(MAX_SHOTS);
  private readonly shotOn = new Float32Array(MAX_SHOTS);
  /** Rings on their way outward (read-only outside). */
  readonly waves: Wave[] = [];
  /** Somebody besides the hero and the army whom a blow may meet (降將). */
  guest: Guest | null = null;
  /** …and what stands on the field and can be torn down, with whoever keeps it (夜襲營地). */
  hosts: readonly Guest[] = [];
  /** Whose blows are being laid down now: the look of every mark that does not say its own. */
  mood: HazardLook = "plain";
  /** What the attacks of whoever acts now are worth (set by the session, like `mood`). */
  might = 1;
  /** The boss who acts now, by `uid` (0: somebody else): what it lays down can be taken back. */
  actor = 0;

  /** Hero speed multiplier from zones this frame (1 = none). */
  heroSlow = 1;
  /** Stacks per second of the hottest burning ground under the hero this frame (0 = none). */
  heroFire = 0;
  /** When burning ground may next add stacks to the hero, and next burn the soldiers in it. */
  private heroFireAt = 0;
  private soldierFireAt = 0;
  /** Poison damage per second the hero stands in this frame (0 = none). */
  heroPoison = 0;
  /** When poison next ticks. */
  private poisonAt = 0;
  /** The stage's fixed poison pools (set by the session). */
  pools?: Pools;
  /** The round arena everything happens in, if any (通天塔): safe circles are laid inside it. */
  bounds: {
    readonly x: number;
    readonly z: number;
    readonly radius: number;
    /** Is (x, z) off the floor, or about to be struck by something that is no hazard of ours? */
    danger?(x: number, z: number): boolean;
  } | null = null;
  /** Where landed strikes and enemy shots are reported as moments to feel (set by the session). */
  cues?: Cues;

  /** Whose blows strike the crowd as well (鏡中之我). */
  crossfire: Crossfire | null = null;
  /** Told when a strike or a ring has come down so near the hero (m) and missed (鏡中擂台's shades love it). */
  onMiss: { within: number; tell: () => void } | null = null;
  /** Barrels, rods, totems: what the bosses of 霜嶺雪原 set up. */
  readonly frost = new FrostWorks(this);
  /** Is `update` going through its lists? And who has fallen meanwhile (`withdraw`)? */
  private stepping = false;
  private readonly leaving: number[] = [];

  /** Announce a strike landing after `warn` seconds. */
  strike(now: number, warn: number, damage: number, spec: HazardSpec): Hazard {
    return this.add("strike", now, now + warn, damage * this.might, spec);
  }

  /** A lasting area that slows the hero for `seconds`. */
  zone(now: number, seconds: number, slow: number, spec: HazardSpec): Hazard {
    const h = this.add("zone", now, now + seconds, 0, spec);
    h.slow = slow;
    return h;
  }

  /** Burning ground for `seconds`: sets the hero on fire and burns soldiers while they stand in it. */
  fire(now: number, seconds: number, spec: HazardSpec): Hazard {
    const h = this.add("zone", now, now + seconds, 0, spec);
    h.burn = spec.burn ?? 1;
    return h;
  }

  /** A poison pool for `seconds`: slows the hero and poisons hero and soldiers standing in it. */
  poison(now: number, seconds: number, spec: HazardSpec): Hazard {
    const h = this.add("zone", now, now + seconds, 0, { color: POISON.color, ...spec });
    h.slow = POISON.slow;
    h.poison = POISON.heroDps;
    return h;
  }

  /** A harmless warning shape for `seconds` (aim lines; the attack itself comes separately). */
  warning(now: number, seconds: number, spec: HazardSpec): Hazard {
    return this.add("warning", now, now + seconds, 0, spec);
  }

  /** Send a ring outward from `born` on. */
  wave(born: number, damage: number, spec: Omit<Wave, "id" | "by" | "born" | "front" | "damage">): void {
    const [id, by] = [this.nextId++, this.actor];
    this.waves.push({ ...spec, id, by, born, front: 0, damage: damage * this.might });
  }

  /** Fire an enemy projectile. */
  shoot(
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    speed: number,
    damage: number,
    range: number,
    color = 0xff6a7a,
    burn = 0,
    pool?: { radius: number; seconds: number },
    { turn = 0, look = "orb", bounce }: { turn?: number; look?: EnemyShotLook; bounce?: Bounce } = {},
  ): void {
    if (this.shotCount >= MAX_SHOTS) return;
    this.cues?.emit("enemyShot", x, z);
    const d = Math.hypot(dirX, dirZ) || 1;
    const s = this.shotCount++;
    this.shotX[s] = x;
    this.shotZ[s] = z;
    this.shotDx[s] = dirX / d;
    this.shotDz[s] = dirZ / d;
    this.shotSpeed[s] = speed;
    this.shotLeft[s] = range;
    this.shotDamage[s] = damage * this.might;
    this.shotBurn[s] = burn;
    this.shotPool[s] = pool?.seconds ?? 0;
    this.shotPoolRadius[s] = pool?.radius ?? 0;
    this.shotColor[s] = color;
    this.shotTurn[s] = turn;
    this.shotLook[s] = SHOT_LOOKS.indexOf(look);
    this.shotBy[s] = this.actor;
    this.shotOnX[s] = bounce?.dirX ?? 0;
    this.shotOnZ[s] = bounce?.dirZ ?? 0;
    this.shotOn[s] = bounce?.range ?? 0;
  }

  /** True when a body of radius `r` at (px, pz) is inside hazard `h`. */
  static contains(h: Hazard, px: number, pz: number, r: number): boolean {
    const dx = px - h.x;
    const dz = pz - h.z;
    const d = Math.hypot(dx, dz);
    switch (h.shape) {
      case "circle":
        return d <= h.radius + r;
      case "line": {
        const along = dx * h.dirX + dz * h.dirZ;
        const across = Math.abs(dx * h.dirZ - dz * h.dirX);
        return along >= -r && along <= h.length + r && across <= h.width + r;
      }
      case "arc":
        return d <= h.radius + r && (d < r || angleTo(h, dx, dz, d) <= h.halfAngle);
      case "ring":
        return d >= h.inner - r && d <= h.radius + r && angleTo(h, dx, dz, d) > h.halfAngle;
      case "storm": {
        if (d > h.radius) return false;
        for (let k = 0; k < h.safe.length; k += 2) {
          if (Math.hypot(px - h.safe[k], pz - h.safe[k + 1]) <= h.safeRadius - r * 0.5) return false;
        }
        return true;
      }
    }
  }

  /**
   * Land due strikes, expire zones and warnings, move projectiles. Damage only applies while
   * `harmful` (the run is on); hero and soldiers inside a strike are hit.
   */
  update(
    dt: number,
    now: number,
    hero: Hero,
    army: Army | undefined,
    harmful: boolean,
    effects?: Effects,
  ): void {
    this.stepping = true;
    const hx = hero.position.x;
    const hz = hero.position.z;
    let slow = 1;
    let fire = 0;
    let lethalFire = false;
    let poison = 0;
    let poisonZones = 0;
    const burnSoldiers = harmful && army !== undefined && now >= this.soldierFireAt;
    if (burnSoldiers) this.soldierFireAt = now + BURN.tick;
    for (let k = this.list.length - 1; k >= 0; k--) {
      const h = this.list[k];
      if (h.role === "zone" && harmful) {
        if (Hazards.contains(h, hx, hz, 0)) {
          slow = Math.min(slow, h.slow);
          if (h.burn > fire) fire = h.burn;
          lethalFire ||= h.burn > 0 && h.burnLethal;
          if (h.poison > poison) poison = h.poison;
        }
        if (h.poison > 0 && now < h.at) poisonZones++;
        if (h.burn > 0 && burnSoldiers) this.burnSoldiers(h, army, now);
      }
      if (now < h.at) continue;
      if (h.role === "strike") {
        if (harmful) {
          if (Hazards.contains(h, hx, hz, HERO_RADIUS)) {
            // Invulnerability stops the blow, not the fire: being hit a moment ago is no shelter.
            hero.foe = h.by;
            hero.takeDamage(h.share > 0 ? hero.maxHp * h.share : h.damage, now);
            hero.ignite(h.burn, now, h.burnLethal);
          } else if (this.onMiss && this.grazes(h, hx, hz, this.onMiss.within)) {
            this.onMiss.tell();
          }
          if (army) {
            for (const s of army.list) {
              if (s.alive && Hazards.contains(h, s.position.x, s.position.z, SOLDIER_RADIUS)) {
                army.hurt(s, h.share > 0 ? s.maxHp * h.share : h.damage, now);
              }
            }
          }
          const guest = this.guest;
          if (guest?.stands && Hazards.contains(h, guest.x, guest.z, guest.radius)) guest.hurt(h.damage);
          // (What one can only run from does not tear down what cannot run.)
          if (!h.ultimate)
            for (const host of this.hosts)
              if (host.stands && Hazards.contains(h, host.x, host.z, host.radius)) host.hurt(h.damage);
        }
        if (harmful && this.crosses(h.by))
          this.crossfire!.strike(h.x, h.z, h.shape === "line" ? h.length + h.width : h.radius, (px, pz, r) =>
            Hazards.contains(h, px, pz, r),
          );
        this.landEffect(h, effects);
        this.strikeCue(h);
        if (h.pool > 0) this.poison(now, h.pool, { shape: "circle", x: h.x, z: h.z, radius: h.radius });
      }
      this.release(k);
    }
    const pools = this.pools?.def ? this.pools : undefined;
    if (harmful && pools?.contains(hx, hz, 0)) {
      slow = Math.min(slow, POISON.slow);
      poison = Math.max(poison, POISON.heroDps);
    }
    this.heroPoison = poison;
    if (harmful && (poisonZones > 0 || pools) && now >= this.poisonAt) {
      this.poisonAt = now + POISON.tick;
      if (poison > 0) hero.poison(poison * POISON.tick, now);
      if (army) this.poisonSoldiers(army, now);
    }
    this.heroSlow = slow;
    this.heroFire = fire;
    // Standing in fire adds stacks at once on stepping in, then once a second (per its rate).
    if (fire > 0 && now >= this.heroFireAt) {
      hero.ignite(fire, now, lethalFire);
      this.heroFireAt = now + 1 / BURN.groundStacksPerSecond;
    }
    this.updateWaves(now, hero, army, harmful);
    this.updateShots(dt, now, hero, army, harmful);
    if (this.frost.busy) this.frost.update(dt, now, hero, army, harmful);
    this.stepping = false;
    for (const uid of this.leaving) this.withdraw(uid);
    this.leaving.length = 0;
  }

  /** `h` has missed the hero, but by no more than `within` (whoever stands in a storm's safe place, by a hair). */
  private grazes(h: Hazard, hx: number, hz: number, within: number): boolean {
    return h.shape === "storm" || Hazards.contains(h, hx, hz, HERO_RADIUS + within);
  }

  /** Each body a ring passes over is struck once: when the front goes by. */
  private updateWaves(now: number, hero: Hero, army: Army | undefined, harmful: boolean): void {
    for (let k = this.waves.length - 1; k >= 0; k--) {
      const w = this.waves[k];
      if (now < w.born) continue;
      const from = w.front;
      w.front = (now - w.born) * w.speed;
      const reaches = (x: number, z: number) => {
        const d = Math.hypot(x - w.x, z - w.z);
        return d > from && d <= w.front && d <= w.radius;
      };
      const passes = (x: number, z: number) => {
        if (!reaches(x, z)) return false;
        const dx = x - w.x;
        const dz = z - w.z;
        const d = Math.hypot(dx, dz);
        return Math.acos(Math.min(1, Math.max(-1, (dx * w.dirX + dz * w.dirZ) / d))) > w.half;
      };
      if (harmful) {
        const { x: hx, z: hz } = hero.position;
        if (passes(hx, hz)) {
          hero.foe = w.by;
          hero.takeDamage(w.damage, now);
        } else if (this.onMiss && reaches(hx, hz)) this.onMiss.tell();
        for (const s of army?.list ?? []) {
          if (s.alive && passes(s.position.x, s.position.z)) army!.hurt(s, w.damage, now);
        }
        if (this.guest?.stands && passes(this.guest.x, this.guest.z)) this.guest.hurt(w.damage);
        for (const host of this.hosts) if (host.stands && passes(host.x, host.z)) host.hurt(w.damage);
        if (this.crosses(w.by)) this.crossfire!.strike(w.x, w.z, Math.min(w.front, w.radius), passes);
      }
      if (w.front >= w.radius) this.waves.splice(k, 1);
    }
  }

  /** Do the blows of `by` strike the crowd as well? */
  private crosses(by: number): boolean {
    return by !== 0 && this.crossfire?.by === by;
  }

  /** One fire tick for the soldiers standing in burning ground `h`. */
  private burnSoldiers(h: Hazard, army: Army, now: number): void {
    const damage = BURN.groundSoldierDps * BURN.tick;
    for (const s of army.list) {
      if (s.alive && Hazards.contains(h, s.position.x, s.position.z, 0)) army.hurt(s, damage, now);
    }
  }

  /** One poison tick for the soldiers standing in a pool (fixed or left behind). */
  private poisonSoldiers(army: Army, now: number): void {
    const damage = POISON.soldierDps * POISON.tick;
    for (const s of army.list) {
      if (!s.alive) continue;
      const x = s.position.x;
      const z = s.position.z;
      let inside = this.pools?.contains(x, z, 0) ?? false;
      for (let k = 0; !inside && k < this.list.length; k++) {
        const h = this.list[k];
        inside = h.role === "zone" && h.poison > 0 && Hazards.contains(h, x, z, 0);
      }
      if (inside) army.hurt(s, damage, now);
    }
  }

  /**
   * Boss `uid` fights no more: what it has announced does not come down. (Ground that burns burns on.) A blow
   * that lands may well be somebody's end, by a barrel of his own or by the burst of a soldier it fells: what
   * he had announced is taken back when that step is over, not out of the lists it is going through.
   */
  withdraw(uid: number): void {
    if (this.stepping) {
      this.leaving.push(uid);
      return;
    }
    for (let k = this.list.length - 1; k >= 0; k--)
      if (this.list[k].by === uid && this.list[k].role !== "zone") this.release(k);
    for (let k = this.waves.length - 1; k >= 0; k--) if (this.waves[k].by === uid) this.waves.splice(k, 1);
    this.frost.withdraw(uid);
  }

  clear(): void {
    for (let k = this.list.length - 1; k >= 0; k--) this.release(k);
    this.waves.length = 0;
    this.frost.clear();
    this.shotCount = 0;
    this.heroPoison = 0;
    this.poisonAt = 0;
    this.heroSlow = 1;
    this.heroFire = 0;
    this.heroFireAt = 0;
    this.soldierFireAt = 0;
  }

  private updateShots(dt: number, now: number, hero: Hero, army: Army | undefined, harmful: boolean): void {
    const hx = hero.position.x;
    const hz = hero.position.z;
    const heroReach = (HERO_RADIUS + SHOT_RADIUS) ** 2;
    const soldierReach = (SOLDIER_RADIUS + SHOT_RADIUS) ** 2;
    for (let s = this.shotCount - 1; s >= 0; s--) {
      const step = Math.min(this.shotSpeed[s] * dt, this.shotLeft[s]);
      if (this.shotTurn[s] !== 0) {
        const c = Math.cos(this.shotTurn[s] * dt);
        const sn = Math.sin(this.shotTurn[s] * dt);
        const dx = this.shotDx[s];
        this.shotDx[s] = dx * c - this.shotDz[s] * sn;
        this.shotDz[s] = dx * sn + this.shotDz[s] * c;
      }
      this.shotX[s] += this.shotDx[s] * step;
      this.shotZ[s] += this.shotDz[s] * step;
      this.shotLeft[s] -= step;
      const x = this.shotX[s];
      const z = this.shotZ[s];
      // (It cuts its way through the crowd, a few times a second.)
      if (harmful && Math.floor(now / CUT) > Math.floor((now - dt) / CUT) && this.crosses(this.shotBy[s]))
        this.crossfire!.strike(x, z, SHOT_CUTS, () => true);
      let hit = false;
      if ((x - hx) ** 2 + (z - hz) ** 2 <= heroReach) {
        if (harmful) {
          hero.foe = this.shotBy[s];
          hero.takeDamage(this.shotDamage[s], now);
          hero.ignite(this.shotBurn[s], now);
        }
        hit = true;
      } else if (army) {
        for (const soldier of army.list) {
          if (!soldier.alive || soldier.aloof || soldier.under) continue;
          if ((x - soldier.position.x) ** 2 + (z - soldier.position.z) ** 2 <= soldierReach) {
            if (harmful) army.hurt(soldier, this.shotDamage[s], now);
            hit = true;
            break;
          }
        }
      }
      for (const host of this.hosts) {
        if (hit || !host.stands || (x - host.x) ** 2 + (z - host.z) ** 2 > (host.radius + SHOT_RADIUS) ** 2)
          continue;
        if (harmful) host.hurt(this.shotDamage[s]);
        hit = true;
      }
      if (!hit && this.shotLeft[s] <= 0 && this.shotOn[s] > 0) {
        // It comes off the ice, and goes on another way.
        this.shotDx[s] = this.shotOnX[s];
        this.shotDz[s] = this.shotOnZ[s];
        this.shotLeft[s] = this.shotOn[s];
        this.shotOn[s] = 0;
        this.cues?.emit("axeBounce", x, z, 0, Math.atan2(this.shotDz[s], this.shotDx[s]));
      }
      if (hit || this.shotLeft[s] <= 0) {
        if (this.shotPool[s] > 0) {
          this.poison(now, this.shotPool[s], { shape: "circle", x, z, radius: this.shotPoolRadius[s] });
        }
        this.removeShot(s);
      }
    }
  }

  /**
   * Take every enemy shot within `r` of (x, z) out of the air. `fn` hears where each was and which way
   * it flew (a unit vector). Returns how many there were.
   */
  takeShots(
    x: number,
    z: number,
    r: number,
    fn?: (x: number, z: number, dx: number, dz: number) => void,
  ): number {
    let n = 0;
    for (let s = this.shotCount - 1; s >= 0; s--) {
      if (Math.hypot(this.shotX[s] - x, this.shotZ[s] - z) > r) continue;
      fn?.(this.shotX[s], this.shotZ[s], this.shotDx[s], this.shotDz[s]);
      this.removeShot(s);
      n++;
    }
    return n;
  }

  private removeShot(s: number): void {
    const last = --this.shotCount;
    this.shotX[s] = this.shotX[last];
    this.shotZ[s] = this.shotZ[last];
    this.shotDx[s] = this.shotDx[last];
    this.shotDz[s] = this.shotDz[last];
    this.shotSpeed[s] = this.shotSpeed[last];
    this.shotLeft[s] = this.shotLeft[last];
    this.shotDamage[s] = this.shotDamage[last];
    this.shotBurn[s] = this.shotBurn[last];
    this.shotPool[s] = this.shotPool[last];
    this.shotPoolRadius[s] = this.shotPoolRadius[last];
    this.shotColor[s] = this.shotColor[last];
    this.shotTurn[s] = this.shotTurn[last];
    this.shotLook[s] = this.shotLook[last];
    this.shotBy[s] = this.shotBy[last];
    this.shotOnX[s] = this.shotOnX[last];
    this.shotOnZ[s] = this.shotOnZ[last];
    this.shotOn[s] = this.shotOn[last];
  }

  /** Report a landed strike at its middle, sized by its reach. */
  private strikeCue(h: Hazard): void {
    if (!this.cues) return;
    if (h.look !== "plain") {
      // It has a landing of its own (vfx/landings.ts): this is only heard.
      this.cues.emit("strike", h.x, h.z, 0, h.damage);
    } else if (h.shape === "line") {
      const half = h.length * 0.5;
      this.cues.emit("strike", h.x + h.dirX * half, h.z + h.dirZ * half, h.width * 2, h.damage);
    } else if (h.shape === "arc") {
      const half = h.radius * 0.5;
      this.cues.emit("strike", h.x + h.dirX * half, h.z + h.dirZ * half, half, h.damage);
    } else if (h.shape === "storm") {
      // It came down everywhere: nothing marks the middle (which may well be a safe place).
      this.cues.emit("strike", h.x, h.z, 1, h.damage);
    } else {
      this.cues.emit("strike", h.x, h.z, h.radius, h.damage);
    }
  }

  private landEffect(h: Hazard, effects?: Effects): void {
    if (!effects) return;
    if (h.look !== "plain") {
      effects.landing(h);
      return;
    }
    switch (h.shape) {
      case "circle":
        effects.blast(h.x, h.z, h.radius, h.color);
        break;
      case "line":
        effects.lash(h.x, h.z, h.dirX, h.dirZ, h.length, h.width, h.color);
        break;
      case "arc":
        effects.cleave(h.x, h.z, h.dirX, h.dirZ, h.halfAngle, h.radius, h.color);
        break;
      case "ring":
        effects.ring(h.x, h.z, h.radius, h.color, 0.35);
        effects.ring(h.x, h.z, (h.radius + h.inner) / 2, h.color, 0.3);
        break;
      case "storm":
        effects.storm(h.x, h.z, h.radius, h.color, h.safe, h.safeRadius);
        break;
    }
  }

  private add(role: HazardRole, now: number, at: number, damage: number, spec: HazardSpec): Hazard {
    const h = this.free.pop() ?? blank();
    const dir = Math.hypot(spec.dirX ?? 0, spec.dirZ ?? 0);
    h.id = this.nextId++;
    h.by = this.actor;
    h.role = role;
    h.shape = spec.shape;
    h.x = spec.x;
    h.z = spec.z;
    h.dirX = dir > 0 ? spec.dirX! / dir : 1;
    h.dirZ = dir > 0 ? spec.dirZ! / dir : 0;
    h.radius = spec.radius ?? 1;
    h.inner = spec.inner ?? 0;
    h.halfAngle = spec.halfAngle ?? Math.PI / 4;
    h.width = spec.width ?? 0.5;
    h.length = spec.length ?? 1;
    h.safe.length = 0;
    if (spec.safe) h.safe.push(...spec.safe);
    h.safeRadius = spec.safeRadius ?? 1;
    if (this.bounds) bringInside(h, this.bounds);
    h.born = now;
    h.at = at;
    h.damage = damage;
    h.slow = 1;
    h.burn = spec.burn ?? 0;
    h.burnLethal = spec.burnLethal ?? false;
    h.poison = spec.poison ?? 0;
    h.pool = spec.pool ?? 0;
    h.share = spec.share ?? 0;
    h.ultimate = spec.ultimate ?? false;
    h.color = spec.color ?? 0xff4a3a;
    h.look = spec.look ?? (spec.ultimate || spec.shape === "storm" ? "plain" : this.mood);
    h.thrown = spec.thrown ?? null;
    h.fromX = spec.fromX ?? h.x;
    h.fromZ = spec.fromZ ?? h.z;
    h.unseen = spec.unseen ?? false;
    this.list.push(h);
    return h;
  }

  private release(k: number): void {
    const h = this.list[k];
    this.list[k] = this.list[this.list.length - 1];
    this.list.pop();
    this.free.push(h);
  }
}

/** Move the safe circles of `h` to where one can stand. */
function bringInside(h: Hazard, bounds: NonNullable<Hazards["bounds"]>): void {
  const most = Math.max(0, bounds.radius - h.safeRadius * 0.7);
  for (let k = 0; k < h.safe.length; k += 2) {
    const dx = h.safe[k] - bounds.x;
    const dz = h.safe[k + 1] - bounds.z;
    const d = Math.hypot(dx, dz);
    if (d <= most) continue;
    h.safe[k] = bounds.x + (dx / d) * most;
    h.safe[k + 1] = bounds.z + (dz / d) * most;
  }
}

/** Angle between the hazard's direction and the offset (dx, dz) of length d. */
function angleTo(h: Hazard, dx: number, dz: number, d: number): number {
  if (d < 1e-6) return 0;
  const cos = (dx * h.dirX + dz * h.dirZ) / d;
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

function blank(): Hazard {
  return {
    id: 0,
    by: 0,
    role: "strike",
    shape: "circle",
    x: 0,
    z: 0,
    dirX: 1,
    dirZ: 0,
    radius: 1,
    inner: 0,
    halfAngle: 0,
    width: 0,
    length: 0,
    safe: [],
    safeRadius: 0,
    born: 0,
    at: 0,
    damage: 0,
    slow: 1,
    burn: 0,
    burnLethal: false,
    poison: 0,
    pool: 0,
    share: 0,
    ultimate: false,
    color: 0,
    look: "plain",
    thrown: null,
    fromX: 0,
    fromZ: 0,
    unseen: false,
  };
}
