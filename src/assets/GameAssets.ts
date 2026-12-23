import type { FactionId, SoldierId } from "../content/army";
import { SOLDIERS } from "../content/army";
import { COLOSSI } from "../content/colossi";
import { ENEMIES, type EnemyId } from "../content/enemies";
import { heroDef, type HeroId } from "../content/heroes";
import type { UnitId } from "../content/units";
import type { VatData } from "../render/vat";
import { bakeEnemyVat, placeholderEnemyFor } from "./enemyKit";
import { LoadQueue } from "./LoadQueue";
import { placeholderHero } from "./placeholderUnit";
import { placeholderSoldierFor } from "./soldierKit";
import { fetchUnit, type UnitSource } from "./unitLoader";

/** Models downloading at once: few enough that an urgent one gets most of a slow connection. */
const PARALLEL = 4;
/** What baking an enemy counts for on the progress bar, next to 1 for downloading a model. */
const BAKE_WEIGHT = 0.25;

/** Anyone there is a model of. */
export type Someone =
  | { kind: "hero"; id: HeroId }
  | { kind: "soldier"; id: SoldierId }
  | { kind: "enemy" | "mount" | "general"; id: EnemyId }
  | { kind: "colossus"; id: FactionId };

function unitIdOf(who: Someone): UnitId {
  if (who.kind === "hero") return heroDef(who.id).unit;
  if (who.kind === "soldier") return SOLDIERS[who.id].unit;
  if (who.kind === "colossus") return COLOSSI[who.id].unit;
  return ENEMIES[who.id].unit;
}

/** What has to be ready before a run may start. */
export interface RunNeeds {
  hero: HeroId;
  enemies: readonly EnemyId[];
  soldiers: readonly SoldierId[];
}

/**
 * The models of the game, loaded as they are needed instead of all at the start: the title's hero,
 * then the enemies of the chosen battlefield (before the run starts), then in the background the
 * soldiers that could be recruited. A model the pack does not provide is a placeholder, as ever.
 *
 * `dress` receives each enemy once it is ready to be drawn: its model, and its baked crowd
 * animation if the swarm draws it.
 */
export class GameAssets {
  private readonly units: LoadQueue<UnitId, UnitSource | null>;
  private readonly dressed = new Map<EnemyId, VatData | null>();
  /** Enemies to bake ahead of the run while the menus are up. */
  private ahead: readonly EnemyId[] = [];
  private readonly standIns = new Map<string, UnitSource>();

  constructor(
    private readonly vatFps: number,
    private readonly dress: (id: EnemyId, source: UnitSource, vat: VatData | null) => void,
    load: (id: UnitId, report: (fraction: number) => void) => Promise<UnitSource | null> = fetchUnit,
  ) {
    this.units = new LoadQueue(load, PARALLEL);
  }

  /** The hero's model (a stand-in if it is not loaded: check `heroReady`). */
  hero(id: HeroId): UnitSource {
    return this.units.get(heroDef(id).unit) ?? this.standIn(`hero:${id}`, placeholderHero);
  }

  heroReady(id: HeroId): boolean {
    return this.units.has(heroDef(id).unit);
  }

  async loadHero(id: HeroId): Promise<void> {
    await this.units.when(heroDef(id).unit);
  }

  /** The soldier's model (a stand-in if it is not loaded: check `soldiersReady`). */
  soldier(id: SoldierId): UnitSource {
    return (
      this.units.get(SOLDIERS[id].unit) ?? this.standIn(`soldier:${id}`, () => placeholderSoldierFor(id))
    );
  }

  /** The model of the giant an army of `id` becomes (萬軍化身; a stand-in as long as it is not loaded). */
  colossus(id: FactionId): UnitSource {
    const soldier = (Object.keys(SOLDIERS) as SoldierId[]).find((s) => SOLDIERS[s].faction === id)!;
    return (
      this.units.get(COLOSSI[id].unit) ?? this.standIn(`colossus:${id}`, () => placeholderSoldierFor(soldier))
    );
  }

  /** Anyone's model once it has arrived (a portrait's; it waits its turn behind what a run needs). */
  async unitOf(who: Someone): Promise<UnitSource> {
    const loaded = await this.units.arrival(unitIdOf(who));
    if (loaded) return loaded;
    if (who.kind === "hero") return this.hero(who.id);
    if (who.kind === "soldier") return this.soldier(who.id);
    if (who.kind === "colossus") return this.colossus(who.id);
    return this.standIn(`enemy:${who.id}`, () => placeholderEnemyFor(who.id));
  }

  soldiersReady(ids: readonly SoldierId[]): boolean {
    return ids.every((id) => this.units.has(SOLDIERS[id].unit));
  }

  async loadSoldiers(ids: readonly SoldierId[]): Promise<void> {
    this.wantSoldiers(ids, true);
    await Promise.all(ids.map((id) => this.units.when(SOLDIERS[id].unit)));
  }

  wantSoldiers(ids: readonly SoldierId[], urgent = false): void {
    this.units.want(
      ids.map((id) => SOLDIERS[id].unit),
      urgent,
    );
  }

  wantHeroes(ids: readonly HeroId[]): void {
    this.units.want(ids.map((id) => heroDef(id).unit));
  }

  /** Download a battlefield's enemies first of all, and bake them while the menus are up. */
  wantEnemies(ids: readonly EnemyId[]): void {
    this.ahead = ids;
    this.units.want(
      ids.map((id) => ENEMIES[id].unit),
      true,
    );
  }

  /**
   * Bake one enemy that has arrived (it takes a few frames' time, so ahead of a run: by the time one
   * starts there is nothing left to bake).
   */
  bakeAhead(): void {
    const id = this.ahead.find((e) => !this.dressed.has(e) && this.units.has(ENEMIES[e].unit));
    if (id) this.dressUp(id);
  }

  /** Can this enemy be drawn? */
  hasEnemy(id: EnemyId): boolean {
    return this.dressed.has(id);
  }

  ready(needs: RunNeeds): boolean {
    return (
      this.heroReady(needs.hero) &&
      this.soldiersReady(needs.soldiers) &&
      needs.enemies.every((id) => this.dressed.has(id))
    );
  }

  /** How far `prepare` for the same needs has come, 0–1. */
  progress(needs: RunNeeds): number {
    const units = new Set(this.unitsOf(needs));
    let done = 0;
    for (const id of units) done += this.units.fraction(id);
    for (const id of needs.enemies) if (this.dressed.has(id)) done += BAKE_WEIGHT;
    return done / (units.size + needs.enemies.length * BAKE_WEIGHT);
  }

  /** Get everything a run needs, ahead of anything else still downloading. */
  async prepare(needs: RunNeeds): Promise<void> {
    const units = this.unitsOf(needs);
    this.units.want(units, true);
    // One at a time on purpose: a bake blocks the page.
    /* oxlint-disable no-await-in-loop */
    for (const id of needs.enemies) {
      await this.units.when(ENEMIES[id].unit);
      if (this.dressed.has(id)) continue;
      this.dressUp(id);
      // Let the page draw the progress bar between bakes.
      await new Promise((next) => setTimeout(next, 0));
    }
    /* oxlint-enable no-await-in-loop */
    await Promise.all(units.map((id) => this.units.when(id)));
  }

  /** Where the last enemy's model came from (debug overlay). */
  enemySource: UnitSource["source"] = "glb";

  /** Texels of baked animation so far (debug overlay). */
  get vatTexels(): number {
    let n = 0;
    for (const vat of this.dressed.values())
      if (vat) n += vat.positions.image.width * vat.positions.image.height;
    return n;
  }

  private unitsOf(needs: RunNeeds): UnitId[] {
    return [
      heroDef(needs.hero).unit,
      ...needs.soldiers.map((id) => SOLDIERS[id].unit),
      ...needs.enemies.map((id) => ENEMIES[id].unit),
    ];
  }

  private dressUp(id: EnemyId): void {
    const source = this.units.get(ENEMIES[id].unit) ?? placeholderEnemyFor(id);
    const vat = ENEMIES[id].render === "vat" ? bakeEnemyVat(id, source, this.vatFps) : null;
    this.enemySource = source.source;
    this.dressed.set(id, vat);
    this.dress(id, source, vat);
  }

  private standIn(key: string, make: () => UnitSource): UnitSource {
    let unit = this.standIns.get(key);
    if (!unit) this.standIns.set(key, (unit = make()));
    return unit;
  }
}
