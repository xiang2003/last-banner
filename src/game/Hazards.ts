import { BALANCE } from "../content/balance";
import type { Effects } from "../render/Effects";
import type { Army } from "./army/Army";
import type { Cues } from "./cues";
import type { Hero } from "./Hero";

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
 * Simulation only; render/HazardView draws `list` and `shots` read-only.
 */
export type HazardShape = "circle" | "line" | "arc" | "ring" | "storm";

/**
 * strike: lands once after the warning. zone: slows (and, with `burn`, sets fire) while it lasts.
 * warning: shown, never lands.
 */
export type HazardRole = "strike" | "zone" | "warning";

export interface Hazard {
  /** Unique per activation (pooled objects are reused). */
  id: number;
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
  color: number;
}

export type HazardSpec = Partial<Omit<Hazard, "id" | "born" | "at" | "safe">> & {
  shape: HazardShape;
  x: number;
  z: number;
  safe?: readonly number[];
};

const MAX_SHOTS = 96;
const SHOT_RADIUS = 0.3;
const HERO_RADIUS = 0.5;
const SOLDIER_RADIUS = 0.45;
const BURN = BALANCE.burn;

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
  readonly shotColor = new Uint32Array(MAX_SHOTS);

  /** Hero speed multiplier from zones this frame (1 = none). */
  heroSlow = 1;
  /** Stacks per second of the hottest burning ground under the hero this frame (0 = none). */
  heroFire = 0;
  /** When burning ground may next add stacks to the hero, and next burn the soldiers in it. */
  private heroFireAt = 0;
  private soldierFireAt = 0;
  /** Where landed strikes and enemy shots are reported as moments to feel (set by the session). */
  cues?: Cues;

  /** Announce a strike landing after `warn` seconds. */
  strike(now: number, warn: number, damage: number, spec: HazardSpec): Hazard {
    return this.add("strike", now, now + warn, damage, spec);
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

  /** A harmless warning shape for `seconds` (aim lines; the attack itself comes separately). */
  warning(now: number, seconds: number, spec: HazardSpec): Hazard {
    return this.add("warning", now, now + seconds, 0, spec);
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
    this.shotDamage[s] = damage;
    this.shotBurn[s] = burn;
    this.shotColor[s] = color;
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
    const hx = hero.position.x;
    const hz = hero.position.z;
    let slow = 1;
    let fire = 0;
    let lethalFire = false;
    const burnSoldiers = harmful && army !== undefined && now >= this.soldierFireAt;
    if (burnSoldiers) this.soldierFireAt = now + BURN.tick;
    for (let k = this.list.length - 1; k >= 0; k--) {
      const h = this.list[k];
      if (h.role === "zone" && harmful) {
        if (Hazards.contains(h, hx, hz, 0)) {
          slow = Math.min(slow, h.slow);
          if (h.burn > fire) fire = h.burn;
          lethalFire ||= h.burn > 0 && h.burnLethal;
        }
        if (h.burn > 0 && burnSoldiers) this.burnSoldiers(h, army, now);
      }
      if (now < h.at) continue;
      if (h.role === "strike") {
        if (harmful) {
          if (Hazards.contains(h, hx, hz, HERO_RADIUS)) {
            // Invulnerability stops the blow, not the fire: being hit a moment ago is no shelter.
            hero.takeDamage(h.damage, now);
            hero.ignite(h.burn, now, h.burnLethal);
          }
          if (army) {
            for (const s of army.list) {
              if (s.alive && Hazards.contains(h, s.position.x, s.position.z, SOLDIER_RADIUS)) {
                army.hurt(s, h.damage, now);
              }
            }
          }
        }
        this.landEffect(h, effects);
        this.strikeCue(h);
      }
      this.release(k);
    }
    this.heroSlow = slow;
    this.heroFire = fire;
    // Standing in fire adds stacks at once on stepping in, then once a second (per its rate).
    if (fire > 0 && now >= this.heroFireAt) {
      hero.ignite(fire, now, lethalFire);
      this.heroFireAt = now + 1 / BURN.groundStacksPerSecond;
    }
    this.updateShots(dt, now, hero, army, harmful);
  }

  /** One fire tick for the soldiers standing in burning ground `h`. */
  private burnSoldiers(h: Hazard, army: Army, now: number): void {
    const damage = BURN.groundSoldierDps * BURN.tick;
    for (const s of army.list) {
      if (s.alive && Hazards.contains(h, s.position.x, s.position.z, 0)) army.hurt(s, damage, now);
    }
  }

  clear(): void {
    for (let k = this.list.length - 1; k >= 0; k--) this.release(k);
    this.shotCount = 0;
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
      this.shotX[s] += this.shotDx[s] * step;
      this.shotZ[s] += this.shotDz[s] * step;
      this.shotLeft[s] -= step;
      const x = this.shotX[s];
      const z = this.shotZ[s];
      let hit = false;
      if ((x - hx) ** 2 + (z - hz) ** 2 <= heroReach) {
        if (harmful) {
          hero.takeDamage(this.shotDamage[s], now);
          hero.ignite(this.shotBurn[s], now);
        }
        hit = true;
      } else if (army) {
        for (const soldier of army.list) {
          if (!soldier.alive) continue;
          if ((x - soldier.position.x) ** 2 + (z - soldier.position.z) ** 2 <= soldierReach) {
            if (harmful) army.hurt(soldier, this.shotDamage[s], now);
            hit = true;
            break;
          }
        }
      }
      if (hit || this.shotLeft[s] <= 0) this.removeShot(s);
    }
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
    this.shotColor[s] = this.shotColor[last];
  }

  /** Report a landed strike at its middle, sized by its reach. */
  private strikeCue(h: Hazard): void {
    if (!this.cues) return;
    if (h.shape === "line") {
      const half = h.length * 0.5;
      this.cues.emit("strike", h.x + h.dirX * half, h.z + h.dirZ * half, h.width * 2, h.damage);
    } else if (h.shape === "arc") {
      const half = h.radius * 0.5;
      this.cues.emit("strike", h.x + h.dirX * half, h.z + h.dirZ * half, h.radius, h.damage);
    } else {
      this.cues.emit("strike", h.x, h.z, h.radius, h.damage);
    }
  }

  private landEffect(h: Hazard, effects?: Effects): void {
    if (!effects) return;
    switch (h.shape) {
      case "circle":
        effects.blast(h.x, h.z, h.radius, h.color);
        break;
      case "line":
        effects.blast(h.x + h.dirX * h.length * 0.5, h.z + h.dirZ * h.length * 0.5, h.width * 2, h.color);
        break;
      case "arc":
        effects.blast(h.x + h.dirX * h.radius * 0.5, h.z + h.dirZ * h.radius * 0.5, h.radius * 0.6, h.color);
        break;
      case "ring":
        effects.ring(h.x, h.z, h.radius, h.color, 0.35);
        effects.ring(h.x, h.z, (h.radius + h.inner) / 2, h.color, 0.3);
        break;
      case "storm":
        effects.ring(h.x, h.z, h.radius, h.color, 0.4);
        effects.blast(h.x, h.z, h.radius * 0.8, h.color, 0.4);
        break;
    }
  }

  private add(role: HazardRole, now: number, at: number, damage: number, spec: HazardSpec): Hazard {
    const h = this.free.pop() ?? blank();
    const dir = Math.hypot(spec.dirX ?? 0, spec.dirZ ?? 0);
    h.id = this.nextId++;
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
    h.born = now;
    h.at = at;
    h.damage = damage;
    h.slow = 1;
    h.burn = spec.burn ?? 0;
    h.burnLethal = spec.burnLethal ?? false;
    h.color = spec.color ?? 0xff4a3a;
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

/** Angle between the hazard's direction and the offset (dx, dz) of length d. */
function angleTo(h: Hazard, dx: number, dz: number, d: number): number {
  if (d < 1e-6) return 0;
  const cos = (dx * h.dirX + dz * h.dirZ) / d;
  return Math.acos(Math.max(-1, Math.min(1, cos)));
}

function blank(): Hazard {
  return {
    id: 0,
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
    color: 0,
  };
}
