import type { RunBoosts } from "../../content/armory";
import type { MomentId } from "../../content/chronicle";
import type { HeroId } from "../../content/heroes";
import type { FallenBanner } from "../../content/legacy";
import type { Rival } from "../../content/rivals";
import type { StageId } from "../../content/stages";
import type { MoveVector } from "../Input";
import type { RunMode } from "../Session";
import { ORDERS, type OrderId } from "./orders";

/** The rules' second has so many parts: a frame of any usual display is a whole number of them. */
export const TICKS = 1440;

/** What a run began with. */
export interface Beginning {
  /** The rules it was played by: others would make something else of it. */
  rules: string;
  /** The run's own seed, and what the clock that never stands still read. */
  seed: number;
  clock: number;
  /** The number of its first enemy. */
  from: number;
  hero: HeroId;
  stage: StageId;
  endless: boolean;
  mode: RunMode;
  boosts: RunBoosts;
  banner: FallenBanner | null;
  rival: Rival | null;
}

/** A moment one may want to go to (ticks from the start). */
export interface Mark {
  at: number;
  id: MomentId;
  title: string;
}

/** 重演: everything a run was told from outside. The same rules make the same run of it. */
export interface Tape {
  begin: Beginning;
  /** Ticks. */
  length: number;
  /** Its steps and orders (`TapeWriter`). */
  track: Uint8Array;
  /** What the rules were told when they asked whether somebody is loaded: so often yes, so often no, and so on. */
  answers: number[];
  marks: Mark[];
}

/** A stick's way is one of so many, and so many steps from the middle. */
const WAYS = 1024;
const TILT = 63;
/** (Rounded, so that every machine has the same, and straight is straight.) */
const round = (v: number) => Math.round(v * 65536) / 65536 + 0;
const COS = Array.from({ length: WAYS }, (_, a) => round(Math.cos((a / WAYS) * Math.PI * 2)));
const SIN = Array.from({ length: WAYS }, (_, a) => round(Math.sin((a / WAYS) * Math.PI * 2)));

/** A stick in two bytes. */
export function stickCode({ x, z }: Readonly<MoveVector>): number {
  const tilt = Math.round(Math.min(1, Math.hypot(x, z)) * TILT);
  if (tilt === 0) return 0;
  const way = Math.round((Math.atan2(z, x) / (Math.PI * 2)) * WAYS) & (WAYS - 1);
  return way * (TILT + 1) + tilt;
}

export function stickOf(code: number, out: MoveVector): MoveVector {
  const tilt = (code & TILT) / TILT;
  const way = code >> 6;
  out.x = COS[way] * tilt;
  out.z = SIN[way] * tilt;
  return out;
}

/** What the first byte of an entry says: steps with what of them is new, or an order. */
const TURNED = 0;
const PACED = 1;
const BOTH = 2;
const ORDER = 3;
/** An entry for more steps than this says how many more. */
const MANY = 63;
/** Orders that come with a number, and with a place. */
const NUMBERED: ReadonlySet<OrderId> = new Set(["choose", "banish", "card", "here", "sand"]);
const PLACED: ReadonlySet<OrderId> = new Set(["card", "master", "sand"]);
const GRID = 64;

/** Writes steps and orders down: equal steps in a row cost no more than one. */
export class TapeWriter {
  private bytes = new Uint8Array(4096);
  private size = 0;
  /** The steps that are not written yet, and what the last ones written were like. */
  private ticks = 0;
  private stick = 0;
  private count = 0;
  private lastTicks = 0;
  private lastStick = 0;
  length = 0;

  step(ticks: number, stick: number): void {
    if (this.count > 0 && ticks === this.ticks && stick === this.stick) this.count++;
    else {
      this.flush();
      this.ticks = ticks;
      this.stick = stick;
      this.count = 1;
    }
    this.length += ticks;
  }

  order(id: OrderId, k = 0, x = 0, z = 0): void {
    this.flush();
    this.byte(ORDER | (ORDERS.indexOf(id) << 2));
    if (id === "check") for (const bits of [24, 16, 8, 0]) this.byte((k >>> bits) & 255);
    else if (NUMBERED.has(id)) this.byte(k);
    if (!PLACED.has(id)) return;
    this.whole(Math.round(x * GRID));
    this.whole(Math.round(z * GRID));
  }

  /** All of it so far. */
  get track(): Uint8Array {
    this.flush();
    return this.bytes.slice(0, this.size);
  }

  private flush(): void {
    const { count, ticks, stick } = this;
    if (count === 0) return;
    const turned = stick !== this.lastStick;
    const paced = ticks !== this.lastTicks;
    this.byte((turned && paced ? BOTH : paced ? PACED : TURNED) | (Math.min(count, MANY) << 2));
    if (count >= MANY) this.number(count - MANY);
    if (paced) this.byte(ticks);
    if (turned || !paced) {
      this.byte(stick >> 8);
      this.byte(stick & 255);
    }
    this.lastTicks = ticks;
    this.lastStick = stick;
    this.count = 0;
  }

  private byte(value: number): void {
    if (this.size === this.bytes.length) {
      const more = new Uint8Array(this.size * 2);
      more.set(this.bytes);
      this.bytes = more;
    }
    this.bytes[this.size++] = value;
  }

  private number(value: number): void {
    for (; value > 127; value = Math.floor(value / 128)) this.byte((value & 127) | 128);
    this.byte(value);
  }

  private whole(value: number): void {
    this.number(value < 0 ? -value * 2 - 1 : value * 2);
  }
}

/** Reads it again, entry by entry: `order` or `left` steps of `ticks` with `stick`, or the end. */
export class TapeReader {
  private at = 0;
  ticks = 0;
  stick = 0;
  /** Steps left of this entry. */
  left = 0;
  order: OrderId | null = null;
  k = 0;
  x = 0;
  z = 0;
  over = false;

  constructor(private readonly track: Uint8Array) {
    this.next();
  }

  /** On to the next entry. */
  next(): void {
    this.order = null;
    this.left = 0;
    if (this.at >= this.track.length) {
      this.over = true;
      return;
    }
    const first = this.byte();
    const kind = first & 3;
    const rest = first >> 2;
    if (kind === ORDER) {
      const id = ORDERS[rest];
      this.order = id;
      this.k = this.x = this.z = 0;
      if (id === "check") for (let n = 0; n < 4; n++) this.k = this.k * 256 + this.byte();
      else if (NUMBERED.has(id)) this.k = this.byte();
      if (!PLACED.has(id)) return;
      this.x = this.whole() / GRID;
      this.z = this.whole() / GRID;
      return;
    }
    this.left = rest < MANY ? rest : MANY + this.number();
    if (kind !== TURNED) this.ticks = this.byte();
    if (kind !== PACED) this.stick = this.byte() * 256 + this.byte();
  }

  private byte(): number {
    return this.track[this.at++] ?? 0;
  }

  private number(): number {
    let value = 0;
    for (let size = 1; ; size *= 128) {
      const byte = this.byte();
      value += (byte & 127) * size;
      if (byte < 128) return value;
    }
  }

  private whole(): number {
    const value = this.number();
    return value % 2 === 1 ? -(value + 1) / 2 : value / 2;
  }
}
