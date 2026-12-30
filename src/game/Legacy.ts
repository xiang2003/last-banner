import { ENEMIES, ENEMY_INDEX, type EnemyDef, type EnemyId } from "../content/enemies";
import { HEROES, HERO_IDS } from "../content/heroes";
import { LEGACY, type FallenBanner } from "../content/legacy";
import { secretFor, secretSites } from "../content/secrets";
import { STAGES, type Stage, type StageId } from "../content/stages";
import { seededRng, type Rng } from "../util/rng";
import type { Banners } from "./Banners";
import type { Brambles } from "./forest/Brambles";
import type { Frost } from "./frost/Frost";
import type { Eldertrees } from "./forest/Eldertrees";
import type { Cues } from "./cues";
import type { EnemySwarm } from "./EnemySwarm";
import type { Eruptions } from "./Eruptions";
import { bestOf, type Heirloom, type InheritOffer } from "./inheritance";
import type { DamageMeter } from "./DamageMeter";
import type { Pillars } from "./Pillars";
import type { Pools } from "./Pools";
import type { Loadout } from "./progression";

/** The parts of the run it reads and acts on. */
export interface LegacyField {
  readonly swarm: EnemySwarm;
  readonly cues?: Cues;
  readonly loadout: Loadout;
  readonly meter: DamageMeter;
  /** What stands fixed on the field: the banner is planted clear of it. */
  readonly eruptions: Eruptions;
  readonly pools: Pools;
  readonly pillars: Pillars;
  readonly banners: Banners;
  readonly eldertrees?: Eldertrees;
  readonly brambles?: Brambles;
  readonly frost?: Frost;
  /** An elite has come (it gets a health bar and a pointer). */
  met(enemy: EnemyId, uid: number): void;
  announce(text: string): void;
  /** Open the cards of what is inherited. */
  draft(): void;
}

/** What a run did with the fallen banner of its battlefield, and the one it leaves behind itself. */
export interface LegacyRecord {
  found: FallenBanner | null;
  raised: boolean;
  left: FallenBanner | null;
}

/** Spots tried for the banner before the clearest of them has to do. */
const TRIES = 40;

const isElite = (def: EnemyDef): boolean => def.elite === true && !def.boss;

/** How far (x, z) is from the edge of the nearest fixed thing on `stageId`'s field (m), up to `far`. */
export function clearanceAt(
  field: Pick<
    LegacyField,
    "eruptions" | "pools" | "pillars" | "banners" | "eldertrees" | "brambles" | "frost"
  >,
  stageId: StageId,
  x: number,
  z: number,
  far: number,
): number {
  let clear = far;
  const near = (sx: number, sz: number, r = 0) => {
    clear = Math.min(clear, Math.hypot(sx - x, sz - z) - r);
  };
  const secret = secretFor(stageId);
  if (secret) for (const [sx, sz] of secretSites(secret)) near(sx, sz);
  const reach = far + 4;
  field.eruptions.forEachVent(x, z, reach, (vx, vz) => near(vx, vz));
  field.pools.forEachPool(x, z, reach, near);
  field.pillars.forEachPillar(x, z, reach, (px, pz) => near(px, pz));
  field.banners.forEachBanner(x, z, reach, (bx, bz) => near(bx, bz));
  field.eldertrees?.forEachTree(x, z, reach, (tx, tz) => near(tx, tz, 1));
  field.brambles?.forEachBush(x, z, reach, (bx, bz) => near(bx, bz, 0.5));
  field.frost?.fires.forEachFire(x, z, reach, (fx, fz) => near(fx, fz, 1));
  // (A lake reaches farther than a tree: its middle is looked for that much farther off.)
  field.frost?.ice.forEachLake(x, z, reach + 7, near);
  return clear;
}

/**
 * 殘旗遺志 during a run: where the torn banner of the army that fell here stands, the raising of it,
 * the shades that rise against it, and what is still to be inherited. Everything it draws comes from a
 * stream of its own, and without a banner it does nothing, so such a run plays out as it always did.
 * Simulation only (render/LegacyView draws it).
 */
export class Legacy {
  /** The banner that stands on this field, or null. */
  banner: FallenBanner | null = null;
  x = 0;
  z = 0;
  /** How far it has been raised, 0..1. */
  progress = 0;
  /** The player has been told of it: an arrow points at it until it is up. */
  known = false;
  raised = false;
  /** The hero is raising it right now. */
  raising = false;
  /** The stage's master has fallen (endless mode): whoever falls now fell after a victory. */
  fieldTaken = false;
  /** Whether the shades have risen (they do so once). */
  woken = false;
  private stage: Stage = STAGES.graveyard;
  private rng: Rng = seededRng(0);
  /** Until the cards open, once it is up (s; 0: not waiting). */
  private cardsIn = 0;
  /** What has been taken of it already. */
  private readonly taken = new Set<Heirloom["what"]>();

  constructor(private readonly field: LegacyField) {}

  /** A new run on `stageId`, with the banner that fell there before (or none), from its own `seed`. */
  reset(banner: FallenBanner | null, stageId: StageId, seed: number): void {
    this.banner = banner;
    this.stage = STAGES[stageId];
    this.progress = 0;
    this.known = false;
    this.raised = false;
    this.raising = false;
    this.fieldTaken = false;
    this.woken = false;
    this.cardsIn = 0;
    this.taken.clear();
    this.x = 0;
    this.z = 0;
    if (!banner) return;
    this.rng = seededRng(seed);
    this.plant(stageId);
  }

  /** The first spot tried that is clear of everything, or the clearest of them all. */
  private plant(stageId: StageId): void {
    let best = -Infinity;
    for (let k = 0; k < TRIES && best < LEGACY.clearance; k++) {
      const a = this.rng() * Math.PI * 2;
      const r = LEGACY.near + this.rng() * (LEGACY.far - LEGACY.near);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const clear = clearanceAt(this.field, stageId, x, z, LEGACY.clearance);
      if (clear <= best) continue;
      best = clear;
      this.x = x;
      this.z = z;
    }
  }

  /** Step the field's time (never inside 通天塔); `baseHp` is what an enemy of this minute has. */
  update(dt: number, now: number, elapsed: number, hx: number, hz: number, baseHp: number): void {
    const { banner, field } = this;
    if (!banner) return;
    if (this.raised) {
      if (this.cardsIn <= 0) return;
      this.cardsIn -= dt;
      if (this.cardsIn <= 0) field.draft();
      return;
    }
    if (!this.known && elapsed >= LEGACY.knownAt) {
      this.known = true;
      field.announce(`${HEROES[banner.hero].name}的殘旗還立在遠方，循著箭頭把它升起來`);
    }
    this.raising = (hx - this.x) ** 2 + (hz - this.z) ** 2 <= LEGACY.radius ** 2;
    if (this.raising && !this.woken) this.wake(now, elapsed, hx, hz, baseHp);
    const step = dt / LEGACY.seconds;
    this.progress = Math.max(0, this.progress + (this.raising ? step : -step * LEGACY.sink));
    if (this.progress >= 1) this.raise(banner);
  }

  /** The shades rise round the banner: some of the crowd of this minute, and the stage's first elite. */
  private wake(now: number, elapsed: number, hx: number, hz: number, baseHp: number): void {
    const { field, rng, stage, x, z } = this;
    const { swarm, cues } = field;
    const { count, hp, ring, stiff } = LEGACY.shades;
    this.woken = true;
    this.known = true;
    const before = swarm.useRng(rng);
    const rise = (enemy: EnemyId, angle: number, far: number): number => {
      const sx = x + Math.cos(angle) * far;
      const sz = z + Math.sin(angle) * far;
      const i = swarm.spawnAt(sx, sz, baseHp * ENEMIES[enemy].hpMul * hp, ENEMY_INDEX[enemy], hx, hz);
      if (i < 0) return i;
      swarm.shade[i] = 1;
      // They need a moment to get to their feet (an elite shrugs it off).
      swarm.root(i, now + stiff);
      cues?.emit("shadeRise", sx, sz);
      return i;
    };
    const turn = rng() * Math.PI * 2;
    for (let k = 0; k < count; k++) {
      const angle = turn + ((k + 0.6 * (rng() - 0.5)) / count) * Math.PI * 2;
      rise(this.common(elapsed), angle, ring + rng() - 0.5);
    }
    const elite = stage.events.map((ev) => ev.enemy).find((id) => isElite(ENEMIES[id]));
    // It comes from behind the banner.
    const i = elite ? rise(elite, Math.atan2(z - hz, x - hx), ring + 1) : -1;
    if (elite && i >= 0) field.met(elite, swarm.uid[i]);
    swarm.useRng(before);
    cues?.emit("legacyWake", x, z, LEGACY.radius);
    field.announce("亡魂守著這面旗！站在圈裡，把它升起來");
  }

  /** One of the crowd that comes at this time of the stage. */
  private common(elapsed: number): EnemyId {
    const { waves } = this.stage;
    const wave = waves.findLast((w) => w.from <= elapsed) ?? waves[0];
    const ids = Object.entries(wave.weights) as [EnemyId, number][];
    let roll = this.rng() * ids.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [id, weight] of ids) if ((roll -= weight) < 0) return id;
    return ids[0][0];
  }

  /** It is up: golden light throws the crowd back, and the cards follow once that has been seen. */
  private raise(banner: FallenBanner): void {
    const { field, x, z } = this;
    const { swarm } = field;
    this.progress = 1;
    this.raised = true;
    this.raising = false;
    this.cardsIn = LEGACY.cardsAfter;
    const { shoveRadius, shove } = LEGACY;
    swarm.forEachAliveInRadius(x, z, shoveRadius, (i) => swarm.shove(i, x, z, shove));
    field.cues?.emit("legacyRaised", x, z, shoveRadius, HERO_IDS.indexOf(banner.hero));
    field.announce("殘旗再起！倒下的人把遺志交給你");
  }

  /** Whether an arrow points at it: from the moment the player knows of it until it is up. */
  get pointed(): boolean {
    return this.known && !this.raised;
  }

  /** How many cards may still be taken. */
  get picksLeft(): number {
    if (!this.banner || !this.raised) return 0;
    const picks = this.banner.generation >= LEGACY.twoFrom ? 2 : 1;
    return Math.max(0, picks - this.taken.size);
  }

  /** The cards it opens now (none: nothing of it is of use to this hero). */
  offers(): InheritOffer[] {
    return this.banner ? this.field.loadout.inheritOffers(this.banner, this.taken) : [];
  }

  /** A card of it was taken. Returns whether another may be. */
  took(gift: Heirloom): boolean {
    this.taken.add(gift.what);
    return this.picksLeft > 0;
  }

  /**
   * How this run stands with the banners of its field. `fallen` is when and as whom the hero fell, or
   * null while they live, and for a run whose end leaves none (a victory, a retreat, the day's challenge).
   */
  record(fallen: Pick<FallenBanner, "hero" | "seconds"> | null): LegacyRecord {
    const { banner: found, raised, field } = this;
    const leaves = fallen && !this.fieldTaken && fallen.seconds >= LEGACY.minSeconds;
    return {
      found,
      raised,
      left: leaves
        ? {
            hero: fallen.hero,
            seconds: Math.floor(fallen.seconds),
            ...bestOf(field.loadout, field.meter),
            generation: found && raised ? found.generation + 1 : 1,
          }
        : null,
    };
  }
}
