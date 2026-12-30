import { CONFIG } from "../../config";
import { ENEMY_ARTS, type Art } from "../../content/enemyArts";
import { ENEMIES, ENEMY_IDS, ENEMY_INDEX, type EnemyId } from "../../content/enemies";
import { OWN_BLOW, RIVAL, STOLEN_ARTS, TAUNTS, canRise, rivalName, type Rival } from "../../content/rivals";
import { STAGES, type StageId } from "../../content/stages";
import type { WeaponId } from "../../content/upgrades";
import { seededRng, type Rng } from "../../util/rng";
import type { Banners } from "../Banners";
import type { Brambles } from "../forest/Brambles";
import type { Frost } from "../frost/Frost";
import type { Eldertrees } from "../forest/Eldertrees";
import type { Cues } from "../cues";
import { begin, release, type Duel } from "../enemies/arts";
import type { BossBrain, BossContext } from "../enemies/bosses";
import { ANIM, MODE, type EnemySwarm } from "../EnemySwarm";
import type { Eruptions } from "../Eruptions";
import type { Hero } from "../Hero";
import { clearanceAt, type Legacy } from "../Legacy";
import type { Pillars } from "../Pillars";
import type { Pools } from "../Pools";

/** What he needs of the run; the session hands it over. */
export interface VendettaHost {
  readonly hero: Hero;
  readonly swarm: EnemySwarm;
  readonly cues?: Cues;
  /** What stands fixed on the field: he waits clear of it, and of the fallen banner. */
  readonly eruptions: Eruptions;
  readonly pools: Pools;
  readonly pillars: Pillars;
  readonly banners: Banners;
  readonly eldertrees?: Eldertrees;
  readonly brambles?: Brambles;
  readonly frost?: Frost;
  readonly legacy: Legacy;
  /** Something else has the field: he does not come of himself until it is over. */
  busy(): boolean;
  /** He is after the hero: his ways, his bar. */
  met(enemy: EnemyId, brain: BossBrain): void;
  announce(text: string): void;
}

/** How a run went about its field's rival, and who may be the next. */
export interface RivalRecord {
  /** Who waited here, if anybody. */
  found: Rival | null;
  beaten: boolean;
  /** The hero fell while he was after them. */
  won: boolean;
  /** Who struck the hero down, and what the hero fought with, most damage first (null: nobody did). */
  slayer: { enemy: EnemyId; arms: WeaponId[] } | null;
}

/** Spots tried before the clearest of them has to do. */
const TRIES = 40;
/** An elite this much farther away than one of the crowd still gets the credit for a fallen hero (m). */
const RENOWN = 4;

/** What he fights with: his own way, and between two of those what he took. */
export function artsOf({ enemy, arms }: Pick<Rival, "enemy" | "arms">): Art[] {
  const own = ENEMY_ARTS[enemy] ?? OWN_BLOW;
  return arms.flatMap((id) => [STOLEN_ARTS[id], own]);
}

/** How large he has grown. */
export function grownOf(enemy: EnemyId): number {
  const { elite, mounted, foot } = RIVAL.grown;
  const def = ENEMIES[enemy];
  if ("elite" in def && def.elite) return elite;
  return def.radius >= 0.55 ? mounted : foot;
}

/** Walks at the hero, or leaps at them if they run, and uses his arts in turn, faster once he rages. */
export class RivalBrain implements BossBrain {
  status = "";
  readonly enemy: EnemyId;
  private readonly arts: Art[];
  private turn = 0;
  /** Arts left of this row. */
  private row = 0;
  /** What he is at keeps him so long (s): the roar he begins with, a leap. */
  private busy: number = RIVAL.roar;
  private leapIn: number = RIVAL.leap.every;
  /** The art he is at, and where the hero was when it began. */
  private art: Art | null = null;
  private hx = 0;
  private hz = 0;
  private timer = 0;
  /** How near he comes. */
  private readonly near: number;

  constructor(
    readonly uid: number,
    private readonly rival: Rival,
  ) {
    this.enemy = rival.enemy;
    this.arts = artsOf(rival);
    this.near = RIVAL.circles + ENEMIES[rival.enemy].radius * grownOf(rival.enemy);
  }

  update({ swarm: s, hazards, dt, now, hx, hz }: BossContext, i: number): void {
    const { level } = this.rival;
    this.busy -= dt;
    if (this.busy > 0) return;
    const raging = s.hp[i] < s.maxHp[i] * RIVAL.rage;
    this.timer -= dt;
    this.leapIn -= dt;
    if (this.art) {
      if (this.timer > 0) return;
      release(this.art, hazards, now, this.duel(s, i));
      if (this.art.kind === "leap") s.toss(i, this.hx, this.hz, this.art.air, 0);
      this.art = null;
      this.turn++;
      const rest = (RIVAL.every - RIVAL.everyPer * (level - 1)) * (raging ? RIVAL.rageMul : 1);
      this.timer = --this.row > 0 ? RIVAL.breath : rest;
    }
    this.status = raging ? "暴怒" : "";
    const d = Math.hypot(hx - s.x[i], hz - s.z[i]);
    const { leap } = RIVAL;
    if (d > leap.from && this.leapIn <= 0) {
      hazards.strike(now, leap.air, leap.damage * this.might, {
        shape: "circle",
        x: hx,
        z: hz,
        radius: leap.radius,
      });
      s.mode[i] = MODE.hold;
      s.act(i, ANIM.attack, leap.air);
      s.toss(i, hx, hz, leap.air, 0);
      this.status = "撲擊！";
      this.busy = leap.air + RIVAL.breath;
      this.leapIn = leap.every - leap.per * (level - 1);
      return;
    }
    const next = this.arts[this.turn % this.arts.length];
    if (this.timer <= 0 && d <= next.reach) {
      if (this.row <= 0) this.row = RIVAL.combo[level - 1] ?? 1;
      this.art = next;
      this.status = `${next.name}！`;
      this.timer = next.stand;
      [this.hx, this.hz] = [hx, hz];
      s.mode[i] = MODE.hold;
      s.act(i, ANIM.attack, next.stand + 0.2);
      begin(next, hazards, now, this.duel(s, i));
      return;
    }
    if (s.mode[i] !== MODE.goal) s.walk(i);
    s.mode[i] = MODE.goal;
    s.goalX[i] = hx;
    s.goalZ[i] = hz;
    if (d < this.near + 0.5) {
      const a = Math.atan2(s.z[i] - hz, s.x[i] - hx) + 0.6;
      s.goalX[i] += Math.cos(a) * this.near;
      s.goalZ[i] += Math.sin(a) * this.near;
    }
    s.goalSpeed[i] = RIVAL.speed + RIVAL.speedPer * (level - 1);
  }

  private get might(): number {
    return 1 + RIVAL.mightPer * (this.rival.level - 1);
  }

  private duel(s: EnemySwarm, i: number): Duel {
    const dx = this.hx - s.x[i];
    const dz = this.hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    return {
      x: s.x[i],
      z: s.z[i],
      hx: this.hx,
      hz: this.hz,
      dirX: dx / d,
      dirZ: dz / d,
      might: this.might,
      turn: this.turn,
    };
  }
}

/**
 * 宿敵 during a run: he stands somewhere on the battlefield where an earlier hero fell to him, and keeps
 * after the hero out of their sight. The player is told of him and may turn on him when they feel up to
 * it; whom nobody has come for comes himself. Whatever is drawn for him comes from a stream of its own,
 * and a field without one plays out as it always did. Simulation only: render/RivalView draws what he
 * wears.
 */
export class Vendetta {
  rival: Rival | null = null;
  phase: "none" | "waits" | "fights" | "beaten" = "none";
  /** Where he is (while he waits: where he will be found). */
  x = 0;
  z = 0;
  /** The player has been told of him. */
  known = false;

  /** Who he is among the swarm; 0 while nobody is near enough to see him. */
  private uid = 0;
  private stageId: StageId = "graveyard";
  private rng: Rng = seededRng(0);

  constructor(private readonly host: VendettaHost) {}

  /** A new run on `stageId`, with whoever waits there (or nobody), from its own `seed`. */
  reset(rival: Rival | null, stageId: StageId, seed: number): void {
    this.rival = rival;
    this.phase = rival ? "waits" : "none";
    this.stageId = stageId;
    this.known = false;
    this.uid = 0;
    this.x = this.z = 0;
    if (!rival) return;
    this.rng = seededRng(seed);
    this.settle();
  }

  /** Whether he is after the hero, or will be by the run's second `until`. */
  due(until: number): boolean {
    return this.phase === "fights" || (this.phase === "waits" && until >= RIVAL.comesAt);
  }

  /** An arrow points at him from the moment the player knows of him until the fight. */
  get pointed(): boolean {
    return this.known && this.phase === "waits";
  }

  /** What he is called, if `uid` is he. */
  nameOf(uid: number): string | null {
    return this.rival && uid !== 0 && uid === this.uid ? rivalName(this.rival) : null;
  }

  /** His index in the swarm, or -1 while he is not on the field. */
  get index(): number {
    return this.uid === 0 ? -1 : this.host.swarm.indexOf(this.uid);
  }

  /** A step of the field, `elapsed` seconds into the run; `baseHp` is a common enemy's HP now. */
  update(elapsed: number, baseHp: number): void {
    const { rival, host } = this;
    if (!rival || this.phase === "none" || this.phase === "beaten") return;
    const { swarm, hero } = host;
    const i = this.index;
    if (this.phase === "fights") {
      // Gone, and not by anybody's hand: the field has been swept.
      if (i < 0) this.phase = "none";
      else [this.x, this.z] = [swarm.x[i], swarm.z[i]];
      return;
    }
    if (!this.known && elapsed >= RIVAL.knownAt) {
      this.known = true;
      host.announce(`${rivalName(rival)} 一路跟著你，循著箭頭去做個了斷`);
    }
    const { x: hx, z: hz } = hero.position;
    const d = Math.hypot(hx - this.x, hz - this.z);
    if (elapsed >= RIVAL.comesAt && !host.busy()) this.come(i, baseHp);
    else if (i < 0) {
      this.uid = 0;
      if (this.known && d <= RIVAL.shows) this.stand(baseHp);
      else if (d > RIVAL.trails) {
        this.x = hx + ((this.x - hx) * RIVAL.trails) / d;
        this.z = hz + ((this.z - hz) * RIVAL.trails) / d;
      }
    } else if (d <= RIVAL.reach || swarm.hp[i] < swarm.maxHp[i]) this.wake(i, baseHp);
    else if (d > RIVAL.hides) {
      swarm.dismiss(i);
      this.uid = 0;
    }
  }

  /** Whoever has `uid` has fallen at (x, z). True when it was he. */
  fell(uid: number, x: number, z: number): boolean {
    if (!this.rival || uid === 0 || uid !== this.uid) return false;
    this.phase = "beaten";
    this.host.announce(`雪恥！${rivalName(this.rival)} 倒下了`);
    this.host.cues?.emit("rivalFell", x, z, this.rival.level);
    return true;
  }

  /** How it stands; `arms` is what the hero fights with if they have just fallen, or null. */
  record(arms: WeaponId[] | null): RivalRecord {
    const { rival: found, phase } = this;
    return {
      found,
      beaten: phase === "beaten",
      won: arms !== null && phase === "fights" && this.index >= 0,
      slayer: arms && { enemy: this.slayer(), arms },
    };
  }

  /** Whoever stands nearest to the fallen hero; an elite somewhat farther off takes the credit. */
  private slayer(): EnemyId {
    const { swarm, hero } = this.host;
    let best: EnemyId | null = null;
    let least = Infinity;
    for (let i = 0; i < swarm.count; i++) {
      const id = ENEMY_IDS[swarm.kind[i]];
      if (!swarm.isAlive(i) || swarm.shade[i] || !canRise(id)) continue;
      const d = Math.hypot(swarm.x[i] - hero.position.x, swarm.z[i] - hero.position.z);
      const far = swarm.common(i) ? d : d - RENOWN;
      if (far < least) [least, best] = [far, id];
    }
    if (best) return best;
    // Nobody is about (the hero burned to death, say): one of the first who come here has seen it.
    const [first] = Object.keys(STAGES[this.stageId].waves[0].weights) as EnemyId[];
    return first;
  }

  /** The first spot tried that is clear of everything, or the clearest of them all. */
  private settle(): void {
    const { legacy } = this.host;
    let best = -Infinity;
    for (let k = 0; k < TRIES && best < RIVAL.clearance; k++) {
      const a = this.rng() * Math.PI * 2;
      const r = RIVAL.near + this.rng() * (RIVAL.far - RIVAL.near);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const beside = legacy.banner && Math.hypot(x - legacy.x, z - legacy.z) < RIVAL.apart;
      const clear = beside ? -1 : clearanceAt(this.host, this.stageId, x, z, RIVAL.clearance);
      if (clear <= best) continue;
      best = clear;
      this.x = x;
      this.z = z;
    }
  }

  /** He is on the field at (x, z), and stands there. Returns his index, or -1: there is no room. */
  private stand(baseHp: number): number {
    const { rival, host } = this;
    const { swarm, hero } = host;
    if (!rival) return -1;
    const kind = ENEMY_INDEX[rival.enemy];
    const before = swarm.useRng(this.rng);
    const hp = this.hpOf(rival, baseHp);
    const i = swarm.spawnAt(this.x, this.z, hp, kind, hero.position.x, hero.position.z);
    swarm.useRng(before);
    if (i < 0) return i;
    swarm.named[i] = 1;
    swarm.scale[i] = swarm.kinds[kind].scale * grownOf(rival.enemy);
    swarm.mode[i] = MODE.hold;
    swarm.animSpeed[i] = 0;
    this.uid = swarm.uid[i];
    return i;
  }

  private hpOf({ level }: Rival, baseHp: number): number {
    return baseHp * RIVAL.hp * (1 + RIVAL.hpPer * (level - 1));
  }

  /** Nobody has come for him: he steps out of the crowd, wherever the hero is. */
  private come(i: number, baseHp: number): void {
    const { hero } = this.host;
    if (i < 0) {
      const { spawnRadiusMin } = CONFIG;
      const a = this.rng() * Math.PI * 2;
      this.x = hero.position.x + Math.cos(a) * spawnRadiusMin;
      this.z = hero.position.z + Math.sin(a) * spawnRadiusMin;
      i = this.stand(baseHp);
    }
    if (i >= 0) this.wake(i, baseHp);
  }

  private wake(i: number, baseHp: number): void {
    const { rival, host } = this;
    const { swarm, cues } = host;
    if (!rival) return;
    this.phase = "fights";
    this.known = true;
    // (He has been standing there since the crowd was weaker, or has been struck from afar.)
    const hp = this.hpOf(rival, baseHp);
    swarm.hp[i] = Math.max(1, (swarm.hp[i] / swarm.maxHp[i]) * hp);
    swarm.maxHp[i] = hp;
    swarm.act(i, ANIM.attack, RIVAL.roar);
    host.met(rival.enemy, new RivalBrain(this.uid, rival));
    cues?.emit("rivalWakes", swarm.x[i], swarm.z[i], rival.level);
    host.announce(
      `${rivalName(rival)}：「${TAUNTS[Math.min(rival.felled, TAUNTS.length) - 1] ?? TAUNTS[0]}」`,
    );
  }
}
