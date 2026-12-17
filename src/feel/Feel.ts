import type { FxOptions } from "pixelfx";
import type { PlayOptions } from "../audio/Sfx";
import type { SoundId } from "../audio/sounds";
import type { CueName, Cues } from "../game/cues";
import type { FxId } from "../render/fxLibrary";
import type { FxPlacement } from "../render/FxPool";
import type { HitStop } from "./HitStop";
import { RESPONSES, type CueResponse, type FxResponse } from "./responses";
import type { Shake } from "./Shake";
import { shortNumber } from "../util/format";

/** Where pixel effects go (FxPool). */
export interface FxSink {
  spawn(id: FxId, x: number, z: number, options?: FxOptions, priority?: number, place?: FxPlacement): boolean;
}

/** Where sounds go (Sfx). */
export interface SoundSink {
  play(id: SoundId, opts?: PlayOptions): void;
}

export interface FeelParts {
  fx?: FxSink;
  sound?: SoundSink;
  shake?: Shake;
  hitStop?: HitStop;
  /** Game pixels per metre on the ground, to size effects from cue sizes. */
  pixelsPerMeter: number;
  responses?: Partial<Record<CueName, CueResponse>>;
}

/** Hits on one elite or boss are summed this long before a damage number shows. */
const NUMBER_WINDOW = 0.3;
/** Gem pickups closer together than this climb the pitch ladder. */
const LADDER_WINDOW = 0.5;
const LADDER_TOP = 12;
/** Sounds this far (m) from the hero start to fade; panned across this half-width. */
const HEAR_NEAR = 9;
const PAN_SPAN = 12;

interface Tally {
  x: number;
  z: number;
  sum: number;
  since: number;
}

/**
 * Turns cues into pixel effects, sounds, camera shake and hit-stop, following RESPONSES. Every
 * output is optional, so the same class runs in tests with fakes and in the game with the real
 * canvas and audio. It also sums hits on elites and bosses into damage numbers and walks a pitch
 * ladder for gem pickups.
 */
export class Feel implements Cues {
  private readonly responses: Partial<Record<CueName, CueResponse>>;
  private readonly last = new Map<string, number>();
  private readonly tallies = new Map<number, Tally>();
  private time = 0;
  private listenerX = 0;
  private listenerZ = 0;
  private ladder = 0;
  private lastGem = -Infinity;

  constructor(private readonly parts: FeelParts) {
    this.responses = parts.responses ?? RESPONSES;
  }

  emit(name: CueName, x = 0, z = 0, size = 0, value = 0): void {
    if (name === "bigHit") this.tally(size, x, z, value);
    const r = this.responses[name];
    if (!r) return;
    if (r.fx) this.playFx(name, r.fx, x, z, size, value);
    if (r.sound) this.playSound(name, r.sound, x, z);
    if (r.minValue !== undefined && value < r.minValue) return;
    if (r.shake) this.parts.shake?.add(r.shake);
    if (r.hitStop) this.parts.hitStop?.trigger(r.hitStop);
  }

  /** Advance by `dt` (simulation seconds) and note where the hero (the listener) stands. */
  update(dt: number, listenerX: number, listenerZ: number): void {
    this.time += dt;
    this.listenerX = listenerX;
    this.listenerZ = listenerZ;
    for (const [uid, t] of this.tallies) {
      if (this.time - t.since < NUMBER_WINDOW) continue;
      this.parts.fx?.spawn("damageNumber", t.x, t.z, { text: `-${shortNumber(t.sum)}` }, 1);
      this.tallies.delete(uid);
    }
  }

  clear(): void {
    this.last.clear();
    this.tallies.clear();
    this.ladder = 0;
    this.lastGem = -Infinity;
  }

  private tally(uid: number, x: number, z: number, amount: number): void {
    const t = this.tallies.get(uid);
    if (t) {
      t.sum += amount;
      t.x = x;
      t.z = z;
    } else {
      this.tallies.set(uid, { x, z, sum: amount, since: this.time });
    }
  }

  private playFx(
    name: CueName,
    fx: FxResponse | readonly FxResponse[],
    x: number,
    z: number,
    size: number,
    value: number,
  ): void {
    const pick = Array.isArray(fx) ? pickVariant(fx as readonly FxResponse[], size) : (fx as FxResponse);
    if (!pick || !this.parts.fx) return;
    if (pick.every !== undefined && !this.ready(`fx:${name}`, pick.every)) return;
    const options: FxOptions = { ...pick.options };
    if (pick.palette) options.palette = pick.palette;
    if (pick.sizeOption && size > 0) options[pick.sizeOption] = Math.round(size * this.parts.pixelsPerMeter);
    const place: FxPlacement = {};
    if (pick.directed) place.heading = value;
    if (pick.life !== undefined) place.life = pick.life;
    if (pick.start !== undefined) place.start = pick.start;
    this.parts.fx.spawn(pick.id, x, z, options, pick.priority ?? 0, place);
  }

  private playSound(name: CueName, id: SoundId, x: number, z: number): void {
    if (!this.parts.sound) return;
    const dx = x - this.listenerX;
    const d = Math.hypot(dx, z - this.listenerZ);
    const opts: PlayOptions = {
      pan: Math.max(-1, Math.min(1, dx / PAN_SPAN)) * 0.7,
      gain: d <= HEAR_NEAR ? 1 : HEAR_NEAR / d,
    };
    if (name === "gemPickup") {
      this.ladder = this.time - this.lastGem < LADDER_WINDOW ? Math.min(LADDER_TOP, this.ladder + 1) : 0;
      this.lastGem = this.time;
      opts.semitones = this.ladder;
      opts.pan = 0;
      opts.gain = 1;
    }
    this.parts.sound.play(id, opts);
  }

  /** True (and restarts the wait) if `every` seconds passed since `key` last fired. */
  private ready(key: string, every: number): boolean {
    const last = this.last.get(key);
    if (last !== undefined && this.time - last < every) return false;
    this.last.set(key, this.time);
    return true;
  }
}

function pickVariant(variants: readonly FxResponse[], size: number): FxResponse | undefined {
  let pick: FxResponse | undefined;
  for (const v of variants) if ((v.minSize ?? 0) <= size) pick = v;
  return pick;
}
