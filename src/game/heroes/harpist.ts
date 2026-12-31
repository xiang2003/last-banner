import type { WeaponId } from "../../content/upgrades";
import {
  chordReach,
  FATED,
  HARP,
  HARP_HINT,
  HARP_NEWS,
  nearness,
  STRING_VOICES,
  VOICES,
  type HarpVoice,
} from "../../content/harpist";
import type { HeroId } from "../../content/heroes";
import { ANTHEM, REQUIEM } from "../../content/schools";
import { seededRng } from "../../util/rng";
import type { Army } from "../army/Army";
import type { Cues } from "../cues";
import type { DamageMeter } from "../DamageMeter";
import type { EnemySwarm } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";
import { Dues } from "./dues";

/** What the harp needs of the run; the session hands it over. */
export interface HarpHost {
  hero: Hero;
  swarm: EnemySwarm;
  army?: Pick<Army, "hearten" | "mend" | "rouse">;
  hazards?: Pick<Hazards, "takeShots">;
  cues?: Cues;
  meter: DamageMeter;
  /** HP of a common (1×) enemy now. */
  baseHp(): number;
  /** The shared clock (s). */
  now(): number;
  /** Her weapons in the order she learned them, and their levels. */
  weapons(): ReadonlyMap<WeaponId, number>;
  /** The passives' multiplier on every reach. */
  area(): number;
  /** Heal the hero, by what heals her now. */
  heal(amount: number): void;
  /** 鏡中之我: her reflection plays along on the other side of the mirror (it runs along x at `line`). */
  mirror?(): Readonly<{ line: number; uid: number }> | null;
  /** Say it on the screen, unless something else is still being said there (then: false). */
  tell?(text: string): boolean;
}

/** One string of the harp: a weapon she wields. */
export interface HarpString {
  slot: WeaponId;
  level: number;
  /** Whether it has sounded since the last chord. */
  lit: boolean;
  /** When it last sounded, and how long after the time before (the harp's clock). */
  soundedAt: number;
  wait: number;
  /** When its weapon was last at work. */
  heldAt: number;
}

/** A chord on its way over the field. */
export interface Chord {
  /** When it began (the harp's clock); -Infinity: not yet. */
  at: number;
  x: number;
  z: number;
  /** Where the mirror stands, if it goes out on both sides of it. */
  line: number | null;
  /** The weapons it is made of: one ring each, in this order. */
  readonly slots: WeaponId[];
  /** How far the rings go (m). */
  reach: number;
  /** 大和: they come back. */
  back: boolean;
  /** The blow, in shares of a common enemy's HP. */
  damage: number;
  /** 安魂曲: how much longer than usual they sleep. */
  deep: number;
  chill: number;
  daze: number;
  expose: number;
  shove: number;
  /** Rings that have set out, and whether they have been heard to turn round. */
  rung: number;
  turned: boolean;
}

export const MOST_STRINGS = 6;
/** So many chords may be under way at once. */
export const MOST_CHORDS = 3;
const MOST_DUE = 1536;
/** A string counts as long as its weapon was at work so lately (s): stolen or silenced ones are not waited for. */
const HELD = 0.25;

/** Seconds until the first ring of `chord` is at the rim. */
export const crossing = (chord: Readonly<Chord>): number => chord.reach / HARP.speed;

const newChord = (): Chord => ({
  at: -Infinity,
  x: 0,
  z: 0,
  line: null,
  slots: [],
  reach: 0,
  back: false,
  damage: 0,
  deep: 1,
  chill: 0,
  daze: 0,
  expose: 0,
  shove: 0,
  rung: 0,
  turned: false,
});

/**
 * 五音, the harpist's trait: every weapon she wields is a string that sounds when it goes off, and when all of
 * them have sounded they make a chord. Simulation only; render/HarpView draws it.
 */
export class Harp {
  active = false;
  /** 安魂曲: her chords send to sleep and hurt nobody. */
  lulls = false;
  /** 行軍曲: they have the soldiers strike and hurt nobody themselves. */
  rouses = false;
  /** The harp's own clock. */
  t = 0;
  readonly strings: HarpString[] = [];
  readonly chords: readonly Chord[] = Array.from({ length: MOST_CHORDS }, newChord);
  /** When the last chord began, how many there were in this run, and how many of them were 大和. */
  chordAt = -Infinity;
  played = 0;
  grand = 0;

  private source: HeroId = "blademaster";
  private rng = seededRng(1);
  private readonly dues = new Dues(MOST_DUE);
  /** What there is still to be said once: by strings (1: how it goes). */
  private readonly told = new Set<number>();

  constructor(private readonly host: HarpHost) {}

  reset(plays: boolean, source: HeroId, seed: number, lulls = false, rouses = false): void {
    this.active = plays;
    this.lulls = lulls;
    this.rouses = rouses;
    this.source = source;
    this.rng = seededRng(seed);
    this.t = 0;
    this.played = this.grand = 0;
    this.told.clear();
    // (The school has a word of its own about how it goes.)
    if (lulls || rouses) this.told.add(1);
    this.strings.length = 0;
    this.clear();
  }

  /** Whatever is under way is gone, and no string has sounded: she is somewhere else now. */
  clear(): void {
    this.chordAt = -Infinity;
    this.dues.clear();
    for (const chord of this.chords) chord.at = -Infinity;
    for (const s of this.strings) {
      s.lit = false;
      s.soundedAt = this.t;
    }
  }

  /** The weapon in `slot` has been at work for a step, and has gone off in it or not. */
  heard(slot: WeaponId, fired: boolean): void {
    if (!this.active) return;
    const s = this.strings.find((each) => each.slot === slot);
    if (!s) return;
    s.heldAt = this.t;
    if (fired || this.t - s.soundedAt >= HARP.hum) this.sound(s);
  }

  /** A step of the run. Once it is `over` the last rings still go out, but hurt nobody any more. */
  update(dt: number, over = false): void {
    if (!this.active) return;
    this.t += dt;
    if (over) this.dues.clear();
    else {
      this.host.meter.tick("trait", this.source, dt);
      this.string();
      if (this.t - this.chordAt >= HARP.rest) this.play();
      const { swarm } = this.host;
      swarm.sourceKind = "trait";
      swarm.source = this.source;
      this.dues.pay(swarm, this.t, this.strike);
      swarm.sourceKind = "weapon";
      swarm.source = "";
    }
    for (const chord of this.chords) this.roll(chord, over);
  }

  /** How far the first ring of `chord` has come (m); beyond its reach it has turned back, or is gone. */
  front(chord: Readonly<Chord>): number {
    return (this.t - chord.at) * HARP.speed;
  }

  /** The harp has the strings of the weapons she wields now. */
  private string(): void {
    const { strings } = this;
    const weapons = this.host.weapons();
    for (let k = strings.length - 1; k >= 0; k--) if (!weapons.has(strings[k].slot)) strings.splice(k, 1);
    for (const [slot, level] of weapons) {
      const s = strings.find((each) => each.slot === slot);
      if (s) s.level = level;
      else if (strings.length < MOST_STRINGS)
        strings.push({ slot, level, lit: false, soundedAt: this.t, wait: HARP.hum, heldAt: this.t });
    }
  }

  private sound(s: HarpString): void {
    s.wait = Math.min(HARP.hum, Math.max(0.2, this.t - s.soundedAt));
    s.soundedAt = this.t;
    if (s.lit) return;
    s.lit = true;
    const { x, z } = this.host.hero.position;
    let lit = 0;
    for (const each of this.strings) if (each.lit) lit++;
    this.host.cues?.emit("harpNote", x, z, lit, this.strings.indexOf(s));
  }

  /** If every string whose weapon is at work has sounded, they make a chord. */
  private play(): void {
    let n = 0;
    for (const s of this.strings) {
      if (this.t - s.heldAt > HELD) continue;
      if (!s.lit) return;
      n++;
    }
    if (n === 0) return;
    const chord = this.chords.reduce((a, b) => (a.at <= b.at ? a : b));
    this.begin(chord, n);
    for (const s of this.strings) s.lit = false;
  }

  private begin(chord: Chord, n: number): void {
    const { hero, army, cues } = this.host;
    const { x, z } = hero.position;
    chord.at = this.chordAt = this.t;
    chord.x = x;
    chord.z = z;
    chord.slots.length = chord.damage = chord.chill = chord.daze = chord.expose = chord.shove = 0;
    chord.rung = 0;
    chord.turned = false;
    let wider = 0;
    let heal = 0;
    let deep = 0;
    for (const s of this.strings) {
      if (this.t - s.heldAt > HELD) continue;
      chord.slots.push(s.slot);
      const voice = VOICES[this.voiceOf(s.slot)];
      chord.damage += HARP.damage * (1 + HARP.perWeaponLevel * (s.level - 1)) * (voice.damage ?? 1);
      deep += (voice.damage ?? 1) / n;
      chord.chill = Math.max(chord.chill, voice.chill ?? 0);
      chord.daze = Math.max(chord.daze, voice.daze ?? 0);
      chord.expose = Math.max(chord.expose, voice.expose ?? 0);
      chord.shove = Math.max(chord.shove, voice.shove ?? 0);
      wider = Math.max(wider, voice.wider ?? 0);
      heal = Math.max(heal, voice.heal ?? 0);
    }
    chord.deep = deep;
    chord.reach = (chordReach(n) + wider) * this.host.area();
    chord.back = n >= HARP.major.strings;
    const glass = this.host.mirror?.() ?? null;
    chord.line = glass?.line ?? null;
    this.reach(chord, glass?.uid ?? 0);
    this.played++;
    if (chord.back) this.grand++;
    if (heal > 0) this.host.heal(heal);
    if (n >= HARP.minor.strings) army?.hearten(HARP.minor.haste, HARP.minor.seconds);
    if (this.rouses) army?.rouse(x, z, chord.reach, ANTHEM.stroke * deep);
    if (chord.back) army?.mend(HARP.major.mend);
    cues?.emit("harpChord", x, z, chord.reach, n);
    this.say(n);
  }

  /** Settle whom the rings of `chord` reach, and when: on the way out, and on the way back. */
  private reach(chord: Chord, reflection: number): void {
    const { swarm } = this.host;
    const tag = this.chords.indexOf(chord);
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i)) continue;
      const wide = swarm.kinds[swarm.kind[i]].radius;
      let d = Math.hypot(swarm.x[i] - chord.x, swarm.z[i] - chord.z) - wide;
      if (chord.line !== null && swarm.uid[i] !== reflection)
        d = Math.min(d, Math.hypot(swarm.x[i] - chord.x, 2 * chord.line - swarm.z[i] - chord.z) - wide);
      if (d > chord.reach) continue;
      d = Math.max(0, d);
      const share = nearness(d, chord.reach);
      const at = chord.at + d / HARP.speed;
      this.dues.add(swarm, i, at, share, tag);
      if (chord.back)
        this.dues.add(swarm, i, chord.at + (2 * chord.reach - d) / HARP.speed, share * HARP.major.back, tag);
    }
  }

  private readonly strike = (i: number, share: number, tag: number): void => {
    const { swarm } = this.host;
    const { x, z, line, damage, deep, chill, daze, expose, shove } = this.chords[tag];
    const fromZ = line !== null && Math.sign(swarm.z[i] - line) !== Math.sign(z - line) ? 2 * line - z : z;
    const now = this.host.now();
    if (this.lulls) this.lull(i, share, deep, now);
    else if (!this.rouses) {
      const big = swarm.common(i) ? 1 : HARP.big;
      if (swarm.damage(i, damage * share * big * this.host.baseHp(), x, fromZ)) return;
    }
    if (chill > 0) swarm.chill(i, now + chill);
    if (daze > 0) swarm.root(i, now + daze);
    if (expose > 0) swarm.expose(i, now + expose);
    if (shove > 0) swarm.shove(i, x, fromZ, shove);
  };

  /** Whoever hears it sleeps, the longer the nearer to her; the great ones only grow heavy. */
  private lull(i: number, share: number, deep: number, now: number): void {
    const { swarm } = this.host;
    const [rim, near] = REQUIEM.seconds;
    if (swarm.common(i)) swarm.lull(i, now + (rim + (near - rim) * Math.min(1, share)) * deep);
    else swarm.chill(i, now + REQUIEM.slows);
  }

  /** The rings of `chord` go on: each is heard as it sets out, and the first blows the shots away it comes to. */
  private roll(chord: Chord, over: boolean): void {
    const since = this.t - chord.at;
    if (since > chord.slots.length * HARP.apart + 2 * crossing(chord)) return;
    const { cues, hazards } = this.host;
    for (; chord.rung < chord.slots.length && since >= chord.rung * HARP.apart; chord.rung++)
      cues?.emit("harpRing", chord.x, chord.z, chord.reach, chord.rung);
    if (chord.back && !chord.turned && since >= crossing(chord)) {
      chord.turned = true;
      if (this.rouses) this.host.army?.rouse(chord.x, chord.z, chord.reach, ANTHEM.stroke * chord.deep);
      cues?.emit("harpBack", chord.x, chord.z, chord.reach, chord.slots.length);
    }
    if (over || chord.slots.length < HARP.minor.strings || since > crossing(chord)) return;
    hazards?.takeShots(chord.x, chord.z, this.front(chord), (x, z) => {
      cues?.emit("harpHush", x, z);
    });
  }

  /** What string `slot` brings this time (命運骰子's: anything). */
  private voiceOf(slot: WeaponId): HarpVoice {
    const voice = STRING_VOICES[slot];
    return voice === "fate" ? FATED[Math.floor(this.rng() * FATED.length)] : voice;
  }

  /** How it goes, said at the first chord; and what a bigger one brings, at the first of its kind. */
  private say(n: number): void {
    const grade =
      n >= HARP.major.strings ? HARP.major.strings : n >= HARP.minor.strings ? HARP.minor.strings : 1;
    if (this.told.has(grade)) return;
    const text = grade === 1 ? HARP_HINT : HARP_NEWS[grade]!;
    if (this.host.tell?.(text)) this.told.add(grade);
  }
}
