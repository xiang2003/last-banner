import type { EnemyId } from "../../content/enemies";
import {
  isMount,
  MOUNT,
  MOUNT_IDS,
  mountName,
  MOUNTS,
  STRIDES,
  TRAMPLE,
  type MountId,
} from "../../content/mounts";
import { TENTH } from "../../content/lands/frost/ways";
import { STABLE, type Steed } from "../../content/stable";
import type { Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import { GroundZones } from "../weapons/zones";

/** What the mounts need of the run; the session hands it over. */
export interface MountsHost {
  hero: Hero;
  swarm: EnemySwarm;
  cues?: Cues;
  meter: DamageMeter;
  /** On the floor of a tower or a ring there is nobody to ride. */
  floor: { readonly inside: boolean };
  /** HP of a common enemy, here and now. */
  baseHp(): number;
  /** Announce something: in place of what is being announced, or (`tell`) only if nothing is. */
  announce(text: string): void;
  tell(text: string): boolean;
  /** Nothing keeps the hero's own giant from them: no duel, no 萬軍化身. */
  open(): boolean;
}

/** The hero's own giant on its way to them. */
export interface Coming {
  id: MountId;
  x: number;
  z: number;
  /** It carries them for so long (s). */
  lasts: number;
  /** The one from their stable, and not somebody they once let go. */
  own: boolean;
}

/** One on its knees, waiting for the hero. */
export interface Kneeling {
  id: MountId;
  x: number;
  z: number;
  /** The way it faces. */
  yaw: number;
  /** Seconds it still waits (at first a little more: while it goes down). */
  left: number;
}

/** Seconds between two ticks of the ground it has set on fire. */
const BURN_TICK = 0.5;
/** Those it has passed are left alone, unless they touch it (cosine of the way to them and its own). */
const BEHIND = -0.15;
/** Those it tramples to death fly on through the air for about so long (s). */
const FLIGHT = 0.42;
/** Bones fly to it at most this often (s). */
const BONES_EVERY = 0.16;
/** Who was struck, and when, is forgotten once so many are remembered. */
const REMEMBER = 600;

/**
 * 坐騎: a beaten giant kneels, and the hero who walks up to it rides it. While it lasts, moving is the
 * attack: whoever is run over is struck and thrown aside, and every blow meant for the hero wears the
 * mount down instead. The one the hero has had tamed comes of itself, when they are nearly down.
 * Simulation only: render/MountView draws it, content/mounts and content/stable have the numbers.
 */
export class Mounts {
  /** Whether giants kneel at all (the balance sim can play without it). */
  enabled = true;
  kneeling: Kneeling | null = null;
  riding: MountId | null = null;
  /** What is left of its strength (0–1). */
  strength = 0;
  /** Seconds it has been ridden. */
  rode = 0;
  /** 衝鋒: how near full speed it is (0–1). */
  charge = 0;
  /** When it last took a blow for the hero. */
  hurtAt = -Infinity;
  /** Whether it runs, and which way. */
  moving = false;
  heading = 0;
  /** Every one ridden this run, in order (the hero's own does not count). */
  readonly ridden: MountId[] = [];
  /** 馴獸師: the hero's own, somewhere near; how often it can still come, and how often it has. */
  steed: Steed | null = null;
  calls = 0;
  came = 0;
  /** It is on its way. */
  coming: Coming | null = null;

  private rest = 0;
  private callAt = 0;
  /** What a ride lasts if nothing touches it (s). */
  private lasts: number = MOUNT.seconds;
  private now = 0;
  private lastX = 0;
  private lastZ = 0;
  private walked = 0;
  private aweAt = 0;
  private stampAt = 0;
  /** Strides of this ride. */
  private strides = 0;
  private bonesAt = 0;
  /** Whom it has struck (uid), and until when they are left alone. */
  private readonly struck = new Map<number, number>();
  private readonly fires = new GroundZones(24);
  private burnAt = 0;

  constructor(private readonly host: MountsHost) {}

  /** How much faster the hero is for it. */
  get pace(): number {
    if (!this.riding) return 1;
    return MOUNT.pace * (1 + this.charge * STRIDES.armoredGiant.pace);
  }

  /** A new run (the clock it goes by may start anew too). */
  reset(): void {
    this.dismount();
    this.kneeling = null;
    this.rest = 0;
    this.aweAt = this.burnAt = this.bonesAt = 0;
    this.ridden.length = 0;
    this.fires.count = 0;
    this.struck.clear();
    this.hurtAt = -Infinity;
    this.rode = this.heading = this.walked = this.stampAt = this.strides = this.charge = 0;
    this.bring(undefined);
  }

  /** This run the hero's own giant is at hand (none: undefined). */
  bring(steed: Steed | undefined): void {
    this.steed = steed ?? null;
    this.calls = steed ? STABLE.times[steed.level - 1] : 0;
    this.came = this.callAt = 0;
    this.coming = null;
  }

  /**
   * A giant has fallen at (x, z). True when it goes down on its knees instead of dying: then its body
   * is no longer the swarm's.
   */
  fell(enemy: EnemyId, x: number, z: number, yaw = 0): boolean {
    if (!this.enabled || !isMount(enemy) || this.host.floor.inside) return false;
    if (this.riding) {
      this.strength = Math.min(1, this.strength + MOUNT.again);
      return false;
    }
    if (this.kneeling || this.coming || this.rest > 0) return false;
    this.kneeling = { id: enemy, x, z, yaw, left: MOUNT.kneels + MOUNT.waits };
    const { swarm } = this.host;
    const { radius, shove } = MOUNT.awe;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      if (swarm.common(i)) swarm.shove(i, x, z, shove);
    });
    this.host.cues?.emit("mountKneel", x, z, 0, MOUNT_IDS.indexOf(enemy));
    this.host.tell(`${mountName(enemy)}臣服了：走過去騎上牠`);
    return true;
  }

  /** The hero has gone on to another field (遠征): what carries them comes along, whoever still kneels does not. */
  follow(): void {
    const { x, z } = this.host.hero.position;
    this.lastX = x;
    this.lastZ = z;
    this.kneeling = this.coming = null;
    this.fires.count = 0;
  }

  /** A step of the run, once the hero has moved. */
  update(dt: number, now: number): void {
    this.now = now;
    const { x, z } = this.host.hero.position;
    const dx = x - this.lastX;
    const dz = z - this.lastZ;
    this.lastX = x;
    this.lastZ = z;
    if (this.host.floor.inside) {
      // Another field: whoever it was stays outside.
      this.dismount();
      this.kneeling = this.coming = null;
      this.fires.count = 0;
      return;
    }
    this.smoulder();
    if (this.riding) return this.ride(this.riding, dt, dx, dz);
    if (this.coming) return this.approach(this.coming, dt, x, z);
    if (this.kneeling) this.wait(this.kneeling, dt, x, z);
    else this.rest = Math.max(0, this.rest - dt);
    if (this.steed && !this.riding) this.heed(this.steed);
  }

  /** Does the hero need it? */
  private heed(steed: Steed): void {
    const { hero } = this.host;
    if (this.calls === 0 || this.now < this.callAt || !hero.alive || !this.host.open()) return;
    if (hero.hp < hero.maxHp * STABLE.below[steed.level - 1]) this.call(steed);
  }

  /** The hero's own sets out for them. */
  call({ id, level }: Steed): void {
    this.calls--;
    this.callAt = this.now + STABLE.rest;
    this.summon(id, STABLE.seconds[level - 1], true);
  }

  /** One they once let go comes back and carries them as long as any (false: just now it cannot). */
  repay(id: MountId): boolean {
    if (this.riding || this.coming || this.host.floor.inside || !this.host.open()) return false;
    this.summon(id, MOUNT.seconds, false);
    return true;
  }

  /** It comes from where most of the enemies are, right over them. */
  private summon(id: MountId, lasts: number, own: boolean): void {
    const { hero, swarm, cues } = this.host;
    const { x, z } = hero.position;
    let ex = 0;
    let ez = 0;
    const { from, pace, roar } = STABLE;
    const there = this.now + from / pace + 0.2;
    swarm.forEachAliveInRadius(x, z, from, (i) => {
      const d = Math.hypot(swarm.x[i] - x, swarm.z[i] - z);
      ex += (swarm.x[i] - x) / (d || 1);
      ez += (swarm.z[i] - z) / (d || 1);
      if (d <= roar && swarm.common(i)) swarm.root(i, there);
    });
    const way = Math.atan2(ez, ex);
    // One that knelt nearby makes way.
    const other = this.kneeling;
    if (other) cues?.emit("mountGone", other.x, other.z, 0, MOUNT_IDS.indexOf(other.id));
    this.kneeling = null;
    this.coming = { id, x: x + Math.cos(way) * from, z: z + Math.sin(way) * from, lasts, own };
    this.charge = this.walked = 0;
    this.struck.clear();
    hero.extinguish();
    hero.spare(there);
    cues?.emit("steedCall", x, z, roar, MOUNT_IDS.indexOf(id));
    this.host.announce(`${mountName(id)}來接你了！`);
  }

  /** On its way, over whoever is in between; once it is there the hero is on its back. */
  private approach(beast: Coming, dt: number, x: number, z: number): void {
    const { id } = beast;
    const left = Math.hypot(x - beast.x, z - beast.z);
    const step = STABLE.pace * dt;
    if (left <= step + MOUNT.radius) {
      if (beast.own) this.came++;
      this.mount(id, beast.lasts);
      return;
    }
    this.heading = Math.atan2(z - beast.z, x - beast.x);
    beast.x += Math.cos(this.heading) * step;
    beast.z += Math.sin(this.heading) * step;
    this.trample(id, beast.x, beast.z);
    this.walked += step;
    if (this.walked < MOUNT.stride) return;
    this.walked %= MOUNT.stride;
    this.host.cues?.emit("mountStep", beast.x, beast.z, TRAMPLE.reach, this.heading);
  }

  private wait(beast: Kneeling, dt: number, x: number, z: number): void {
    beast.left -= dt;
    if (beast.left <= MOUNT.waits && Math.hypot(beast.x - x, beast.z - z) <= MOUNT.reach) {
      this.ridden.push(beast.id);
      this.mount(beast.id);
      this.host.announce(`${MOUNTS[beast.id].trait}：${MOUNTS[beast.id].text}`);
    } else if (beast.left <= 0) {
      this.kneeling = null;
      this.host.cues?.emit("mountGone", beast.x, beast.z, 0, MOUNT_IDS.indexOf(beast.id));
    } else if (this.now >= this.aweAt) {
      const { swarm } = this.host;
      const { radius, root, every } = MOUNT.awe;
      this.aweAt = this.now + every;
      swarm.forEachAliveInRadius(beast.x, beast.z, radius, (i) => {
        if (swarm.common(i)) swarm.root(i, this.now + root);
      });
    }
  }

  private mount(id: MountId, seconds: number = MOUNT.seconds): void {
    const { hero, cues } = this.host;
    const { x, z } = hero.position;
    this.kneeling = this.coming = null;
    this.riding = id;
    this.lasts = seconds;
    this.strength = 1;
    this.rode = 0;
    this.charge = 0;
    this.walked = this.strides = 0;
    this.stampAt = this.now + STRIDES.marbleColossus.every;
    this.struck.clear();
    hero.extinguish();
    this.hurtAt = -Infinity;
    hero.guard = (amount) => {
      // (The same blow costs every ride the same time.)
      this.strength -= (amount / hero.maxHp) * MOUNT.blow * (MOUNT.seconds / this.lasts);
      this.hurtAt = this.now;
    };
    this.throwBack(MOUNT.up.radius, MOUNT.up.shove, 0);
    cues?.emit("mountUp", x, z, MOUNT.up.radius, MOUNT_IDS.indexOf(id));
  }

  private ride(id: MountId, dt: number, dx: number, dz: number): void {
    const { hero, meter } = this.host;
    const { x, z } = hero.position;
    this.rode += dt;
    this.strength -= dt / this.lasts;
    meter.tick("mount", id, dt);
    const speed = Math.hypot(dx, dz) / dt;
    this.moving = speed > MOUNT.still;
    if (this.moving) {
      const to = Math.atan2(dz, dx);
      if (id === "armoredGiant") this.gather(dt, to);
      this.heading = to;
      this.trample(id, x, z);
      this.walked += speed * dt;
      if (this.walked >= MOUNT.stride) {
        this.walked %= MOUNT.stride;
        this.step(id, x, z);
      }
    } else this.charge = Math.max(0, this.charge - dt * 2.5);
    if (this.strength <= 0) this.collapse(id, x, z);
  }

  /** 衝鋒: straight on it gains speed, turning costs some. */
  private gather(dt: number, to: number): void {
    const { build, turn } = STRIDES.armoredGiant;
    const off = to - this.heading;
    const turned = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) / Math.PI;
    const before = this.charge;
    this.charge = Math.min(1, Math.max(0, before - turned * turn + dt / build));
    if (before < 1 && this.charge === 1) {
      const { x, z } = this.host.hero.position;
      this.host.cues?.emit("mountCharge", x, z, 0, to);
    }
  }

  /** Strike whoever is in its way, each once in a while. */
  private trample(id: MountId, x: number, z: number): void {
    const { swarm, cues } = this.host;
    const wide = id === "swampBulwark";
    const strong = id === "mountainBrute" ? STRIDES.mountainBrute : null;
    const reach = wide ? STRIDES.swampBulwark.reach : TRAMPLE.reach;
    const shove = wide ? STRIDES.swampBulwark.shove : (strong?.shove ?? TRAMPLE.shove);
    const force = TRAMPLE.damage * (strong?.damage ?? 1) * (1 + this.charge * STRIDES.armoredGiant.damage);
    const cos = Math.cos(this.heading);
    const sin = Math.sin(this.heading);
    if (this.struck.size > REMEMBER) this.struck.clear();
    swarm.forEachAliveInRadius(x, z, reach + 1, (i) => {
      const body = swarm.kinds[swarm.kind[i]].radius;
      const ex = swarm.x[i] - x;
      const ez = swarm.z[i] - z;
      const d = Math.hypot(ex, ez);
      if (d > reach + body) return;
      if ((ex * cos + ez * sin) / (d || 1) < BEHIND && d > MOUNT.radius + body + 0.1) return;
      const uid = swarm.uid[i];
      if ((this.struck.get(uid) ?? 0) > this.now) return;
      const big = !swarm.common(i);
      this.struck.set(uid, this.now + (big ? TRAMPLE.bigEvery : TRAMPLE.every));
      const ax = swarm.x[i];
      const az = swarm.z[i];
      if (big) cues?.emit("mountRam", ax, az, 0, MOUNT_IDS.indexOf(id));
      // Aside, out of its way; one right ahead goes to either side.
      const off = ez * cos - ex * sin;
      const side = Math.abs(off) > 0.1 ? Math.sign(off) : uid & 1 ? 1 : -1;
      const fromX = ax + sin * side - cos * 0.5;
      const fromZ = az - cos * side - sin * 0.5;
      const killed = this.hit(i, force * (big ? TRAMPLE.big : 1), shove, fromX, fromZ, id);
      if (!killed) return;
      if (!big) swarm.fling(i, FLIGHT * (1 + (uid % 5) * 0.12 + this.charge * 0.5));
      if (id === "boneGolem") this.mend(ax, az, x, z);
    });
  }

  /** 拾骨: the bones of the fallen hold it together a little longer. */
  private mend(ax: number, az: number, x: number, z: number): void {
    this.strength = Math.min(1, this.strength + STRIDES.boneGolem.perKill);
    if (this.now < this.bonesAt) return;
    this.bonesAt = this.now + BONES_EVERY;
    this.host.cues?.emit("mountBones", ax, az, Math.hypot(x - ax, z - az), Math.atan2(z - az, x - ax));
  }

  private step(id: MountId, x: number, z: number): void {
    const { cues } = this.host;
    cues?.emit(
      "mountStep",
      x,
      z,
      id === "swampBulwark" ? STRIDES.swampBulwark.reach : TRAMPLE.reach,
      this.heading,
    );
    if (this.charge >= 0.6) cues?.emit("mountRush", x, z, this.charge, this.heading);
    if (id === "magmaColossus") {
      const { radius, seconds } = STRIDES.magmaColossus;
      this.fires.add(x, z, radius, this.now + seconds);
      cues?.emit("colossusEmber", x, z, radius, seconds);
    }
    if (id === "elderTreant" && this.now >= this.stampAt) this.takeRoot(x, z);
    if (id === "mountainBrute" && ++this.strides % TENTH.every === 0) this.quake(id, x, z, TENTH);
    if (id !== "marbleColossus" || this.now < this.stampAt) return;
    this.stampAt = this.now + STRIDES.marbleColossus.every;
    this.quake(id, x, z, STRIDES.marbleColossus);
  }

  /** The ground quakes under it: whoever stands near is struck, and does not get away for a moment. */
  private quake(
    id: MountId,
    x: number,
    z: number,
    { radius, damage, root, shove }: { radius: number; damage: number; root: number; shove: number },
  ): void {
    const { cues, swarm } = this.host;
    cues?.emit("mountQuake", x, z, radius, MOUNT_IDS.indexOf(id));
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      if (!this.hit(i, damage, shove, x, z)) swarm.root(i, this.now + root);
    });
  }

  /** 纏根: roots come up where it has trodden, and hold the crowd round it. */
  private takeRoot(x: number, z: number): void {
    const { every, radius, root } = STRIDES.elderTreant;
    const { cues, swarm } = this.host;
    this.stampAt = this.now + every;
    cues?.emit("colossusRoots", x, z, radius, root);
    swarm.forEachAliveInRadius(x, z, radius, (i) => swarm.root(i, this.now + root));
  }

  /** The ground it has set on fire burns on, also once it is gone. */
  private smoulder(): void {
    const { swarm } = this.host;
    this.fires.expire(this.now);
    if (this.fires.count === 0 || this.now < this.burnAt) return;
    this.burnAt = this.now + BURN_TICK;
    const share = STRIDES.magmaColossus.burn * BURN_TICK;
    this.fires.forEachInside(swarm, (i) => this.hit(i, share, 0, swarm.x[i], swarm.z[i], "magmaColossus"));
  }

  /** Its strength is spent: it bursts, and the hero jumps clear. */
  private collapse(id: MountId, x: number, z: number): void {
    this.dismount(id);
    const { radius, damage, shove, safe } = MOUNT.fall;
    this.throwBack(radius, shove, damage, id);
    this.host.hero.spare(this.now + safe);
    this.host.cues?.emit("mountFall", x, z, radius, MOUNT_IDS.indexOf(id));
  }

  /** The hero is on foot again. */
  private dismount(from: MountId | null = this.riding): void {
    if (!from) return;
    this.riding = null;
    this.moving = false;
    this.charge = 0;
    this.strength = 0;
    this.rest = MOUNT.rest;
    this.host.hero.guard = null;
  }

  private throwBack(radius: number, shove: number, damage: number, whose = this.riding): void {
    const { swarm, hero } = this.host;
    const { x, z } = hero.position;
    swarm.forEachAliveInRadius(x, z, radius, (i) => {
      if (damage > 0) this.hit(i, damage, shove, x, z, whose);
      else swarm.shove(i, x, z, shove);
    });
  }

  /** Strike enemy `i` for `share` of a common enemy's HP. True when that killed it. */
  private hit(
    i: number,
    share: number,
    shove: number,
    fromX: number,
    fromZ: number,
    whose: MountId | null = this.riding,
  ): boolean {
    const { swarm } = this.host;
    if (!swarm.isAlive(i)) return false;
    if (shove > 0) swarm.shove(i, fromX, fromZ, shove);
    swarm.sourceKind = "mount";
    swarm.source = whose ?? "";
    const killed = swarm.damage(i, this.host.baseHp() * share, fromX, fromZ);
    swarm.sourceKind = "weapon";
    swarm.source = "";
    return killed;
  }
}
