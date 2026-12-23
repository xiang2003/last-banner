import { ARMY } from "../../content/army";
import { ENEMIES, ENEMY_INDEX } from "../../content/enemies";
import { fusionDef } from "../../content/fusions";
import {
  BLESSED,
  BLESSING_IDS,
  FloorPlan,
  LAWS,
  TOWER,
  floorHp,
  floorHurt,
  lawCount,
  type Floor,
  type TowerBossId,
} from "../../content/tower";
import { WEAPONS, type WeaponId } from "../../content/upgrades";
import { defaultRng, deriveSeed, seededRng, shuffled, type Rng } from "../../util/rng";
import type { Banners } from "../Banners";
import type { Chests } from "../Chests";
import { createBossBrain, type BossBrain } from "../enemies/bosses";
import { EnemyAI } from "../enemies/EnemyAI";
import { MODE } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { MoveVector } from "../Input";
import type { DraftKind, Loadout, Offer } from "../progression";
import type { Relics } from "../Relics";
import type { SessionParts } from "../Session";
import type { SoulCrystals } from "../SoulCrystals";
import { createLaw, starStrike, type Law, type LawContext } from "./laws";

/** What the tower needs of the run it stands in; the session hands it over. */
export interface TowerHost extends Omit<SessionParts, "hazards" | "chests" | "crystals" | "rng"> {
  hazards: Hazards;
  chests: Chests;
  crystals: SoulCrystals;
  relics: Relics;
  banners: Banners;
  loadout: Loadout;
  /** The brains of the bosses outside: they wait as well. */
  bosses: BossBrain[];
  /** A boss has come: point at it, and note it for the codex. */
  met(enemy: TowerBossId, uid: number): void;
  announce(text: string): void;
  /** Queue a draft; it opens at the end of the step. */
  draft(kind: DraftKind): void;
  /** Drop whatever the hero's weapons (or one of them) have in flight. */
  stillWeapons(only?: WeaponId): void;
  /** The hero's weapons, the one that has dealt the most damage first. */
  weapons(): WeaponId[];
}

/** How the run did in the tower, for its report. */
export interface TowerRecord {
  /** Floors cleared: also the highest one. */
  cleared: number;
  /** The floor the hero was fighting on when the run ended (0: none). */
  fell: number;
}

/** none: it has not risen; gate: the hero is outside; fight, rest: on a floor, and after it is cleared. */
export type TowerPhase = "none" | "gate" | "fight" | "rest";

/** How close to the arena's edge the hero can stand. */
const HERO_EDGE = 0.5;

/** A brain's own deadlines (its fields named …At, …Until, …By and …Lands) wait along with it. */
function delay(brain: BossBrain, seconds: number): void {
  const fields = brain as unknown as Record<string, unknown>;
  for (const [key, value] of Object.entries(fields))
    if (typeof value === "number" && value > 0 && /(At|Until|By|Lands)$/.test(key))
      fields[key] = value + seconds;
}

/**
 * 通天塔: the gate on the field, the floors behind it, and the field waiting meanwhile. The session
 * asks it a few questions each step and hands it the step while the hero is inside; what is on the
 * floors is in content/tower.ts, what the laws do in ./laws.ts.
 *
 * Simulation only; render/TowerView draws it.
 */
export class Tower {
  phase: TowerPhase = "none";
  /** Where the gate stands, which is also the middle of the arena. */
  x = 0;
  z = 0;
  /** When it rose (shared clock). */
  risenAt = 0;
  /** The floor being fought, or the next one to be. */
  floor = 1;
  /** Floors cleared this run. */
  cleared = 0;
  /** How far from the middle one can stand now (縮界 draws it in). */
  radius: number = TOWER.radius;
  /** How fast the world runs next to the hero (時砂). */
  pace = 1;
  /** What blows on the hero are multiplied by on this floor. */
  hurt = 1;
  /** 塔印: bosses felled on the field since the tower rose, each worth a blessing on the way in. */
  seals = 0;
  /** The weapon a boss has stolen (竊技). */
  stolen: WeaponId | null = null;
  /** The laws at work on the floor being fought. */
  readonly laws: Law[] = [];
  /** Uids of the bosses that have to fall. */
  readonly bosses: number[] = [];
  /** Called when the hero goes in or comes out (the views change the scene). */
  onMove?: () => void;

  private seed = 0;
  private rng: Rng = defaultRng;
  private plan = new FloorPlan(0);
  /** Whether this run's battlefield has a tower. */
  private possible = false;
  private readonly brains: BossBrain[] = [];
  private readonly ai: EnemyAI;
  private readonly ctx: LawContext;
  /** Brings the field back, `seconds` later than it was left. */
  private field: ((seconds: number) => void) | null = null;
  private leftAt = 0;
  private startedAt = 0;
  private overture = false;
  /** Rest: when the rewards come, and until when the next panel waits for what still flies in. */
  private rewardAt = 0;
  private gatherUntil = 0;
  /** The panel is up, or about to be. */
  private asked = false;
  /** Walking into the gate opens the panel (again only once the hero has stepped away from it). */
  private armed = true;
  // The special blessings' clocks.
  private lampAt = 0;
  private starAt = 0;
  private shieldAt = 0;

  constructor(private readonly host: TowerHost) {
    this.ai = new EnemyAI(host.swarm, host.hazards, host.effects);
    this.ctx = {
      swarm: host.swarm,
      hazards: host.hazards,
      effects: host.effects,
      rng: () => this.rng(),
      dt: 0,
      now: 0,
      hx: 0,
      hz: 0,
      baseHp: 0,
      announce: (text) => host.announce(text),
      hero: host.hero,
      army: host.army,
      cues: host.cues,
      x: 0,
      z: 0,
      tier: 1,
      bosses: this.bosses,
      addBoss: (enemy, x, z, hp) => this.addBoss(enemy, x, z, hp),
      rebrain: (uid, enemy) => this.rebrain(uid, enemy),
      setRadius: (radius) => (this.radius = radius),
      steal: (weapon) => {
        this.stolen = weapon;
        host.stillWeapons(weapon);
      },
      weapons: () => host.weapons(),
      title: (id) => {
        const fused = host.loadout.fused.get(id);
        return fused ? fusionDef(fused).name : WEAPONS[id].name;
      },
      say: (text) => host.announce(text),
    };
  }

  get inside(): boolean {
    return this.phase === "fight" || this.phase === "rest";
  }

  /** The next floor to fight, or the one being fought. */
  get ahead(): Floor {
    return this.plan.at(this.floor);
  }

  /** The bosses of this floor and the next (their models should be in by then). */
  get coming(): TowerBossId[] {
    return [...this.ahead.bosses, ...this.plan.at(this.floor + 1).bosses];
  }

  /** The floor being fought and its laws, in words ("" outside and between floors). */
  get heading(): string {
    if (this.phase !== "fight") return "";
    const names = this.ahead.laws.map((id) => LAWS[id].name).join("、");
    return `通天塔 第 ${this.floor} 層${names && `　塔律：${names}`}`;
  }

  get record(): TowerRecord | undefined {
    if (this.cleared === 0 && !this.inside) return undefined;
    return { cleared: this.cleared, fell: this.phase === "fight" ? this.floor : 0 };
  }

  /** A new run: no tower yet, and nothing left of the last one's. */
  reset(seed: number, possible: boolean): void {
    this.seed = seed;
    this.plan = new FloorPlan(seed);
    this.possible = possible;
    this.phase = "none";
    this.floor = 1;
    this.cleared = 0;
    this.seals = 0;
    this.field = null;
    this.asked = false;
    this.armed = true;
    this.lampAt = this.starAt = this.shieldAt = 0;
    this.lift();
    this.bosses.length = 0;
    this.brains.length = 0;
    this.onMove?.();
  }

  /** The tower rises beside the hero. False where there is none, or it stands already. */
  rise(): boolean {
    if (!this.possible || this.phase !== "none") return false;
    const { hero, time, cues } = this.host;
    this.phase = "gate";
    this.x = hero.position.x + TOWER.rise.x;
    this.z = hero.position.z + TOWER.rise.z;
    this.risenAt = time.value;
    cues?.emit("towerRise", this.x, this.z);
    return true;
  }

  /** A boss has fallen on the field: holding out there before going in is worth something. */
  earnSeal(): boolean {
    if (this.phase !== "gate") return false;
    this.seals++;
    return true;
  }

  /** Ask whether to go in (the HUD's button, the key, the gate). */
  ask(): void {
    if (this.phase !== "gate" || this.asked) return;
    this.asked = true;
    this.host.draft("tower");
  }

  /** The cards of the tower's own drafts. */
  offers(kind: "tower" | "blessing"): Offer[] {
    const { inside, seals } = this;
    if (kind === "tower")
      return [true, false].map((go) => ({ kind: "tower", go, floor: this.ahead, inside, seals }));
    const { blessings, roster } = this.host.loadout;
    const left = BLESSING_IDS.filter((id) => !blessings.includes(id) && (id !== "banner" || roster.size > 0));
    return shuffled(left, seededRng(deriveSeed(this.seed, `blessing ${this.cleared} ${blessings.length}`)))
      .slice(0, TOWER.blessingChoices)
      .map((id) => ({ kind: "blessing", id }));
  }

  /** The player's answer: in (or on up), or not. */
  answer(go: boolean): void {
    this.asked = false;
    if (this.phase === "gate") {
      this.armed = false;
      if (go) this.enter();
    } else if (this.phase === "rest") {
      if (go) this.begin();
      else this.leave();
    }
  }

  /** How much of `dt`, the hero's own time, passes for the world. */
  flow(dt: number, move: MoveVector): number {
    this.pace = 1;
    if (this.phase !== "fight" || this.overture || !this.host.hero.alive) return dt;
    const moving = move.x !== 0 || move.z !== 0;
    for (const law of this.laws) if (law.pace) this.pace *= law.pace(dt, moving);
    return dt * this.pace;
  }

  /** A step outside: has the hero walked into the gate? */
  watch(now: number, hx: number, hz: number): void {
    this.bless(now, hx, hz);
    if (this.phase !== "gate") return;
    const d = Math.hypot(hx - this.x, hz - this.z);
    if (d > TOWER.rearmRadius) this.armed = true;
    else if (this.armed && d < TOWER.doorRadius) this.ask();
  }

  /** A step inside, in place of everything that goes on on the field. */
  update(dt: number, now: number, hx: number, hz: number): void {
    const c = this.ctx;
    c.dt = dt;
    c.now = now;
    c.hx = hx;
    c.hz = hz;
    this.bless(now, hx, hz);
    if (this.phase === "rest") return this.rest(now);
    this.ai.update(dt, now, hx, hz, c.baseHp);
    if (now >= this.startedAt + TOWER.overture) {
      if (this.overture) this.wake();
      this.think();
      for (const law of this.laws) law.update(c);
    }
    if (!this.bosses.some((uid) => this.stands(uid))) this.clear(now);
  }

  /** Keep the hero on the floor. */
  holdHero(): void {
    if (!this.inside) return;
    const p = this.host.hero.position;
    const d = Math.hypot(p.x - this.x, p.z - this.z);
    const most = this.radius - HERO_EDGE;
    if (d <= most) return;
    p.x = this.x + ((p.x - this.x) / d) * most;
    p.z = this.z + ((p.z - this.z) / d) * most;
  }

  /** Keep everyone else on the floor. */
  confine(): void {
    if (!this.inside) return;
    const { swarm, army } = this.host;
    for (let i = 0; i < swarm.count; i++) {
      const most = this.radius - swarm.kinds[swarm.kind[i]].radius;
      const dx = swarm.x[i] - this.x;
      const dz = swarm.z[i] - this.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= most * most) continue;
      const k = most / Math.sqrt(d2);
      swarm.x[i] = this.x + dx * k;
      swarm.z[i] = this.z + dz * k;
    }
    army.confine(this.x, this.z, this.radius - ARMY.radius);
  }

  /** Inside: is (x, z) off the floor, or about to be struck by a law? (The bot asks.) */
  danger(x: number, z: number): boolean {
    if (!this.inside) return false;
    if (Math.hypot(x - this.x, z - this.z) > this.radius - HERO_EDGE) return true;
    return this.laws.some((law) => law.danger?.(x - this.x, z - this.z, this.radius) ?? false);
  }

  /** The brain that moves boss `uid`, if it is one of the floor's. */
  brainOf(uid: number): BossBrain | undefined {
    return this.brains.find((b) => b.uid === uid);
  }

  /** 不滅殘燈: takes a killing blow back, if the lamp is lit. */
  rekindle(): boolean {
    const { hero, time, loadout, cues } = this.host;
    if (!loadout.blessings.includes("lamp") || time.value < this.lampAt) return false;
    this.lampAt = time.value + BLESSED.lamp.every;
    hero.hp = Math.round(hero.maxHp * BLESSED.lamp.hpShare);
    hero.extinguish();
    cues?.emit("heroRally", hero.position.x, hero.position.z);
    return true;
  }

  /** Go in: the field stands still, and nothing of it follows. */
  private enter(): void {
    const { hero, swarm, army, gems, chests, crystals, relics, banners, hazards, effects, time } = this.host;
    const things = [gems, chests, crystals, relics, banners].map((t) => t.putAside());
    const crowd = swarm.putAside();
    const { summonCap } = swarm;
    const outsideRng = swarm.useRng(() => this.rng());
    this.field = (seconds) => {
      for (const back of things) back();
      crowd(seconds);
      swarm.summonCap = summonCap;
      swarm.useRng(outsideRng);
      for (const brain of this.host.bosses) delay(brain, seconds);
    };
    this.leftAt = time.value;
    swarm.summonCap = TOWER.summonCap;
    hazards.clear();
    this.host.stillWeapons();
    hero.extinguish();
    hero.position.x = this.x;
    hero.position.z = this.z + 3;
    army.regroup(hero.position.x, hero.position.z, time.value);
    effects?.clear();
    this.begin();
    // The floor waits meanwhile: a draft stops the world.
    for (; this.seals > 0; this.seals--) this.host.draft("blessing");
    this.onMove?.();
    this.host.cues?.emit("towerEnter", hero.position.x, hero.position.z);
  }

  /** Come out at the gate; the field goes on where it was. */
  private leave(): void {
    const { hero, swarm, army, hazards, effects, time } = this.host;
    this.phase = "gate";
    this.lift();
    hazards.clear();
    this.host.stillWeapons();
    this.field?.(time.value - this.leftAt);
    this.field = null;
    hero.position.x = this.x;
    hero.position.z = this.z + TOWER.doorstep;
    army.regroup(hero.position.x, hero.position.z, time.value);
    effects?.clear();
    // Whoever crowded round the gate gives the hero room to step out.
    const { x, z } = hero.position;
    for (let i = 0; i < swarm.count; i++)
      if (Math.hypot(swarm.x[i] - x, swarm.z[i] - z) < 6) swarm.shove(i, x, z, 14);
    this.onMove?.();
    this.host.cues?.emit("towerLeave", x, z);
  }

  /** Begin the floor ahead. */
  private begin(): void {
    const { hero, hazards, time } = this.host;
    const floor = this.ahead;
    const c = this.ctx;
    this.rng = seededRng(deriveSeed(this.seed, `floor ${floor.n}`));
    this.phase = "fight";
    this.startedAt = time.value;
    this.overture = true;
    this.hurt = floorHurt(floor.n);
    c.baseHp = floorHp(floor.n);
    c.tier = Math.max(1, lawCount(floor.n));
    c.x = this.x;
    c.z = this.z;
    this.lift();
    hazards.bounds = this;
    this.bosses.length = 0;
    this.brains.length = 0;
    // They come from across the middle (from the middle itself, from up the screen).
    const { x: hx, z: hz } = hero.position;
    c.hx = hx;
    c.hz = hz;
    const off = Math.hypot(this.x - hx, this.z - hz);
    const way = off > 0.5 ? Math.atan2(this.z - hz, this.x - hx) : -Math.PI / 2;
    const n = floor.bosses.length;
    floor.bosses.forEach((enemy, k) => {
      const a = way + (k - (n - 1) / 2) * 0.9;
      const hp = c.baseHp * ENEMIES[enemy].hpMul * (n > 1 ? TOWER.pairHp : 1);
      this.addBoss(enemy, hx + Math.cos(a) * TOWER.bossDistance, hz + Math.sin(a) * TOWER.bossDistance, hp);
    });
    for (const id of floor.laws) this.laws.push(createLaw(id));
    if (this.laws.some((law) => law.guard)) {
      this.host.swarm.guard = (i, amount) => {
        for (const law of this.laws) if (law.guard) amount = law.guard(c, i, amount);
        return amount;
      };
    }
    this.host.announce(this.heading);
  }

  /** Every boss has fallen: the floor is quiet, the hero is mended and the fallen get up. */
  private clear(now: number): void {
    const { hero, swarm, army, hazards, gems, crystals, relics, cues } = this.host;
    const n = this.floor++;
    this.cleared = n;
    this.host.loadout.towerFloors = n;
    this.phase = "rest";
    this.lift();
    swarm.crumble(true);
    hazards.clear();
    hero.extinguish();
    hero.heal((hero.maxHp - hero.hp) * TOWER.heal);
    army.raiseFallen(ARMY.reviveHp);
    if (n % TOWER.starEvery === 0) relics.drop("generalStar", this.x, this.z);
    gems.magnetAll();
    crystals.magnetAll();
    relics.magnetAll();
    this.rewardAt = now + TOWER.restFor;
    this.gatherUntil = 0;
    this.host.announce(`第 ${n} 層通過！`);
    cues?.emit("towerClear", hero.position.x, hero.position.z, TOWER.radius, n);
  }

  /** Between floors: the rewards, then (once all that flies in has arrived) the panel. */
  private rest(now: number): void {
    const { gems, crystals, relics } = this.host;
    if (now < this.rewardAt || this.asked) return;
    if (this.gatherUntil === 0) {
      this.gatherUntil = now + TOWER.gatherFor;
      this.host.draft("chest");
      if (this.cleared % TOWER.blessingEvery === 0) this.host.draft("blessing");
      return;
    }
    if (gems.count + crystals.count + relics.count > 0 && now < this.gatherUntil) return;
    this.asked = true;
    this.host.draft("tower");
  }

  /** No law holds any more. */
  private lift(): void {
    const { swarm, hazards } = this.host;
    this.laws.length = 0;
    this.radius = TOWER.radius;
    this.pace = 1;
    this.stolen = null;
    swarm.guard = undefined;
    swarm.veil = 0;
    hazards.bounds = null;
  }

  /** The bosses have been seen: let them loose. */
  private wake(): void {
    const { swarm } = this.host;
    this.overture = false;
    for (const uid of this.bosses) {
      const i = swarm.indexOf(uid);
      if (i < 0) continue;
      swarm.mode[i] = MODE.chase;
      swarm.invulnerable[i] = 0;
    }
  }

  private think(): void {
    const { swarm } = this.host;
    for (let k = this.brains.length - 1; k >= 0; k--) {
      const i = swarm.indexOf(this.brains[k].uid);
      if (i < 0 || !swarm.isAlive(i)) this.brains.splice(k, 1);
      else this.brains[k].update(this.ctx, i);
    }
  }

  private stands(uid: number): boolean {
    const i = this.host.swarm.indexOf(uid);
    return i >= 0 && this.host.swarm.isAlive(i);
  }

  private addBoss(enemy: TowerBossId, x: number, z: number, hp: number): void {
    const { swarm, cues } = this.host;
    const d = Math.hypot(x - this.x, z - this.z);
    const k = Math.min(1, (this.radius - TOWER.bossEdge) / (d || 1));
    x = this.x + (x - this.x) * k;
    z = this.z + (z - this.z) * k;
    const kind = ENEMY_INDEX[enemy];
    const i = swarm.spawnAt(x, z, hp, kind, this.ctx.hx, this.ctx.hz);
    if (i < 0) return;
    const uid = swarm.uid[i];
    if (this.overture) {
      // It waits for its laws, and nothing can hurt it until then.
      swarm.mode[i] = MODE.hold;
      swarm.invulnerable[i] = 1;
    }
    this.bosses.push(uid);
    this.rebrain(uid, enemy);
    this.host.met(enemy, uid);
    cues?.emit("bossArrive", x, z, 0, kind);
  }

  private rebrain(uid: number, enemy: TowerBossId | null): void {
    const k = this.brains.findIndex((b) => b.uid === uid);
    if (k >= 0) this.brains.splice(k, 1);
    const brain = enemy && createBossBrain(enemy, uid);
    if (brain) this.brains.push(brain);
  }

  /** What the special blessings do by themselves, on the field as in the tower. */
  private bless(now: number, hx: number, hz: number): void {
    const { hero, loadout } = this.host;
    if (loadout.blessings.length === 0) return;
    const { mirrorShield, starCall } = BLESSED;
    if (loadout.blessings.includes("mirrorShield") && now >= this.shieldAt) {
      this.shieldAt = now + mirrorShield.every;
      hero.addShield(hero.maxHp * mirrorShield.share);
    }
    if (loadout.blessings.includes("starCall") && now >= this.starAt) {
      this.starAt = now + starCall.every;
      this.callStar(hx, hz);
    }
  }

  /** 召星令: a star on the toughest enemy near the hero. */
  private callStar(hx: number, hz: number): void {
    const { swarm, cues } = this.host;
    const { reach, radius, share } = BLESSED.starCall;
    let best = -1;
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i) || swarm.invulnerable[i]) continue;
      if (Math.hypot(swarm.x[i] - hx, swarm.z[i] - hz) > reach) continue;
      if (best < 0 || swarm.maxHp[i] > swarm.maxHp[best]) best = i;
    }
    if (best < 0) return;
    starStrike(swarm, swarm.x[best], swarm.z[best], radius, share, cues);
  }
}
