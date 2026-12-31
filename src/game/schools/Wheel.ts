import { WHEEL, type WheelField } from "../../content/schools";
import type { MoveVector } from "../Input";
import { turnBy } from "../angles";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

/** A coin on its way down. */
export interface Coin {
  x: number;
  z: number;
  /** Seconds until it lands. */
  left: number;
}

const TAU = Math.PI * 2;
const STEP = TAU / WHEEL.fields.length;
/** It stands so long, for all to see (s); a coin falls so long, one after the other. */
export const RESTS = 0.8;
export const FALLS = 0.45;
const APART = 0.07;

/** 輪盤: a wheel of fortune turns round him, and the field his needle points at when it stops is his. */
export class Wheel implements SchoolRule {
  /** How far the wheel has turned, and where the needle points (radians). */
  turn = 0;
  needle = 0;
  /** Since when it runs this time (s), and what it gave last (null: it is running). */
  clock = 0;
  given: WheelField | null = null;
  /** How long the fire round him burns yet, and how long he is quick yet (s). */
  burns = 0;
  quick = 0;
  readonly coins: Coin[] = [];
  private tickAt = 0;
  private passed = 0;

  constructor(private readonly host: SchoolHost) {
    this.turn = host.rng() * TAU;
  }

  get cooldownMul(): number {
    return this.quick > 0 ? WHEEL.haste.cooldown : 1;
  }

  /** Which field the needle points at. */
  get at(): number {
    const n = WHEEL.fields.length;
    return ((Math.round((this.needle - this.turn) / STEP) % n) + n) % n;
  }

  clear(): void {
    this.coins.length = 0;
    this.burns = 0;
    this.clock = 0;
    this.given = null;
  }

  update(dt: number, move: MoveVector): void {
    const { host } = this;
    host.meter.tick("trait", "gambler", dt);
    this.quick = Math.max(0, this.quick - dt);
    if (move.x !== 0 || move.z !== 0)
      this.needle = turnBy(this.needle, Math.atan2(move.z, move.x), WHEEL.needle * dt);
    this.burn(dt);
    this.rain(dt);
    this.clock += dt;
    const stops = WHEEL.runs + WHEEL.slows;
    if (this.clock >= stops + RESTS) {
      this.clock = 0;
      this.given = null;
    }
    if (this.given) return;
    const slowed = Math.max(0, this.clock - WHEEL.runs) / WHEEL.slows;
    this.turn += WHEEL.speed * Math.max(0, 1 - slowed) * dt;
    const { at } = this;
    const { x, z } = host.hero.position;
    if (at !== this.passed) host.cues?.emit("wheelTicks", x, z, slowed, at);
    this.passed = at;
    if (this.clock < stops) return;
    this.given = WHEEL.fields[at];
    host.cues?.emit("wheelStops", x, z, 0, at);
    if (this.given === "jackpot")
      for (const field of ["blades", "frost", "gold", "haste"] as const) this.pay(field);
    else this.pay(this.given);
  }

  private pay(field: WheelField): void {
    const { host } = this;
    const { hero, army, swarm, cues } = host;
    const { x, z } = hero.position;
    switch (field) {
      case "blades": {
        const { radius, damage } = WHEEL.blades;
        this.strike(x, z, radius, damage);
        cues?.emit("wheelBlades", x, z, radius);
        break;
      }
      case "haste":
        this.quick = WHEEL.haste.seconds;
        break;
      case "frost": {
        const { radius, seconds, chill, damage } = WHEEL.frost;
        const now = host.now();
        swarm.forEachAliveInRadius(x, z, radius, (i) => {
          if (swarm.common(i)) swarm.root(i, now + seconds);
          swarm.chill(i, now + chill);
        });
        this.strike(x, z, radius, damage);
        cues?.emit("wheelFrost", x, z, radius);
        break;
      }
      case "fire":
        this.burns = WHEEL.fire.seconds;
        this.tickAt = 0;
        break;
      case "heart":
        hero.heal(hero.maxHp * WHEEL.heart.heals);
        army.mend(WHEEL.heart.mends);
        cues?.emit("wheelHeart", x, z, 1.6);
        break;
      case "gold":
        this.toss();
        break;
      case "joker":
        hero.hp = Math.max(1, hero.hp - hero.maxHp * WHEEL.joker);
        cues?.emit("wheelJoker", x, z);
        break;
      case "jackpot":
        break;
    }
  }

  private strike(x: number, z: number, radius: number, damage: number): void {
    const { host } = this;
    const each = damage * armed(WHEEL.perWeaponLevel, host.arms());
    host.swarm.forEachAliveInRadius(x, z, radius, (i) => blow(host, "gambler", i, each, WHEEL.big));
  }

  /** Coins at the heads of whoever is about, one after the other. */
  private toss(): void {
    const { swarm, hero, rng } = this.host;
    const { x, z } = hero.position;
    const { coins, reach } = WHEEL.gold;
    const near: number[] = [];
    swarm.forEachAliveInRadius(x, z, reach, (i) => {
      near.push(i);
    });
    for (let k = 0; k < coins; k++) {
      const left = FALLS + k * APART;
      const i = near[Math.floor(rng() * near.length)];
      const a = rng() * TAU;
      this.coins.push(
        i === undefined
          ? { x: x + Math.cos(a) * 3, z: z + Math.sin(a) * 3, left }
          : { x: swarm.x[i], z: swarm.z[i], left },
      );
    }
  }

  private rain(dt: number): void {
    const { coins, host } = this;
    for (let k = coins.length - 1; k >= 0; k--) {
      const coin = coins[k];
      if ((coin.left -= dt) > 0) continue;
      coins.splice(k, 1);
      this.strike(coin.x, coin.z, WHEEL.gold.radius, WHEEL.gold.damage);
      host.cues?.emit("wheelCoin", coin.x, coin.z, WHEEL.gold.radius);
    }
  }

  private burn(dt: number): void {
    if (this.burns <= 0) return;
    this.burns = Math.max(0, this.burns - dt);
    if ((this.tickAt -= dt) > 0) return;
    this.tickAt = WHEEL.fire.tick;
    const { x, z } = this.host.hero.position;
    this.strike(x, z, WHEEL.fire.radius, WHEEL.fire.damage);
  }
}
