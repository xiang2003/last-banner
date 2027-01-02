import {
  ENEMIES,
  ENEMY_IDS,
  ENEMY_INDEX,
  FIRE_COLOR,
  type EnemyDef,
  type EnemyId,
} from "../../content/enemies";
import { type Art, ARTS_AT_ONCE, ENEMY_ARTS } from "../../content/enemyArts";
import { FOREST_SHOTS } from "../../content/lands/forest/crowd";
import type { Effects } from "../../render/Effects";
import { BALANCE } from "../../content/balance";
import { ANIM, MODE, type EnemySwarm } from "../EnemySwarm";
import type { EnemyShotLook, Hazards } from "../Hazards";
import { begin, type Duel, release } from "./arts";
import { ForestCrowd } from "./forest/ForestCrowd";
import { FrostCrowd } from "./frost/FrostCrowd";

/** Necromancers keep this far from the hero. */
const SUMMONER_DISTANCE = 6.5;
const CAST_TIME = 1.0;
/** Fresh enemies a summoner calls up from bare ground when there are not enough corpses. */
const FRESH_RAISES = 3;
const AIM_COLOR = 0xff2a55;
const CAST_COLOR = 0xa070ff;
/** A herald stands still this long to sound its rally. */
const RALLY_TIME = 0.8;
const RALLY_COLOR = 0xffb050;
/** Farther than anyone shoots, charges or casts (m). */
const NOWHERE = 1000;
/** A thrust's telegraph: the line it will stab along. */
const THRUST_COLOR = 0xff7a3a;

/** Who finds enough others at their art looks again after this long (s). */
const WAIT = 0.3;

// Behaviour steps, stored in swarm.phase.
const APPROACH = 0;
const AIM = 1;
const DASH = 2;
const CAST = 1;
/** swarm.phase of a summoner channelling a boss ritual: rooted in place, it never casts. */
export const RITUAL = 3;
/** …of anyone in the middle of its art (enemyArts.ts). */
const ART = 4;

const DEFS: readonly EnemyDef[] = ENEMY_IDS.map((id) => ENEMIES[id]);
/** Per kind: its special attack, if it has one. */
const ARTS: readonly (Art | undefined)[] = ENEMY_IDS.map((id) => ENEMY_ARTS[id]);
/** Per kind: what its shots look like, when they are no plain orbs. */
const SHOTS: Partial<Record<EnemyId, EnemyShotLook>> = {
  boneArcher: "arrow",
  spineHurler: "spine",
  horseArcher: "arrow",
  ...FOREST_SHOTS,
};
/** Per kind: what a summoner of that kind calls from bare ground (skeletons unless it says). */
const SUMMONS: readonly number[] = DEFS.map((def) => ENEMY_INDEX[(def.summons ?? "skeleton") as EnemyId]);

/**
 * Behaviour of the special enemies that live in the swarm (shooters, chargers, summoners). Plain
 * chasers need nothing; scripted bosses have their own controllers (bosses.ts). Every attack is
 * telegraphed through `hazards` before it can hurt.
 */
export class EnemyAI {
  /** Per kind: how many are at their art now. */
  private readonly busy = new Uint16Array(ENEMY_IDS.length);
  /** How many are thrusting now, of all kinds. */
  private thrusting = 0;
  /** 千年古森's crowd has ways of its own. */
  private readonly forest: ForestCrowd;
  /** So has 霜嶺雪原's. */
  readonly frost: FrostCrowd;
  /** 換你當魔王: whatever is thrown says by whom, so that one can tell who has hurt the hero. */
  signs = false;
  /** 夜襲營地: whom or what enemy `i` is after, when it is not the hero (null: it is). */
  sees: ((i: number) => Readonly<{ x: number; z: number }> | null) | null = null;

  constructor(
    private readonly swarm: EnemySwarm,
    private readonly hazards: Hazards,
    private readonly effects?: Effects,
  ) {
    this.forest = new ForestCrowd(swarm, hazards);
    this.frost = new FrostCrowd(swarm, hazards);
  }

  /** A new run: nobody of the last one is remembered. */
  renew(): void {
    this.forest.forget();
    this.frost.forget();
  }

  /**
   * `baseHp` is the stage's current HP for a 1× enemy (raised dead use it). While they are `watching`
   * a duel nobody lifts a hand, and whoever `acts` a part in a stratagem does nothing else.
   */
  update(
    dt: number,
    now: number,
    heroX: number,
    heroZ: number,
    baseHp: number,
    watching = false,
    acts?: (i: number) => boolean,
  ): void {
    const s = this.swarm;
    this.count();
    this.forest.prepare(dt, now, baseHp);
    this.frost.look(dt, now, baseHp, watching ? heroX + NOWHERE : heroX, heroZ);
    for (let i = 0; i < s.count; i++) {
      if (!s.isAlive(i) || s.named[i] || acts?.(i) || s.asleep(i) || s.afloat[i] > 0) continue;
      // 日蝕: who cannot see the hero acts as if it were nowhere near.
      const prey = this.sees?.(i);
      const hx = prey ? prey.x : watching || s.isBlind(i) ? heroX + NOWHERE : heroX;
      const hz = prey ? prey.z : heroZ;
      if (this.forest.moves(i, hx, hz) || this.frost.moves(i, hx, hz)) continue;
      // (What the forest's giant has announced is taken back when it falls.)
      this.hazards.actor = this.forest.owner(i) || this.frost.owner(i) || (this.signs ? s.uid[i] : 0);
      const def = DEFS[s.kind[i]];
      const art = ARTS[s.kind[i]];
      if (art && s.phase[i] === ART) {
        this.perform(i, art, dt, now);
        continue;
      }
      // (Who calls the dead does so from afar.)
      if (watching && def.behavior === "summoner" && s.phase[i] === APPROACH) continue;
      switch (def.behavior) {
        case "shooter":
          this.shooter(i, def, dt, now, hx, hz);
          break;
        case "charger":
          this.charger(i, def, dt, now, hx, hz);
          break;
        case "lancer":
          // Some of them swing where the others thrust.
          if (art && s.uid[i] % (art.share ?? 1) === 0) this.artist(i, art, dt, now, hx, hz);
          else this.lancer(i, def, dt, now, hx, hz);
          break;
        case "summoner":
          this.summoner(i, def, dt, now, hx, hz, baseHp);
          break;
        case "chase":
          if (art) this.artist(i, art, dt, now, hx, hz);
          else if (def.pulse) this.pulser(i, def.pulse, dt, now, hx, hz);
          else if (def.rally) this.rallier(i, def.rally, dt, hx, hz);
          break;
      }
    }
    this.hazards.actor = 0;
  }

  /** Enemy `i` has just come onto the field with the crowd: who rides in company brings the others along. */
  arrived(i: number, hx: number, hz: number): void {
    if (i < 0) return;
    this.forest.arrived(i, hx, hz);
    this.frost.arrived(i, hx, hz);
  }

  /** Who is in the middle of an attack that only so many may make at the same time? */
  private count(): void {
    const s = this.swarm;
    this.busy.fill(0);
    this.thrusting = 0;
    for (let i = 0; i < s.count; i++) {
      if (s.phase[i] === APPROACH || !s.isAlive(i)) continue;
      if (s.phase[i] === ART) this.busy[s.kind[i]]++;
      else if (s.phase[i] === AIM && DEFS[s.kind[i]].behavior === "lancer") this.thrusting++;
    }
  }

  /** Take the stance of its art, aimed at where the hero is now; or wait, when enough are at it. */
  private start(i: number, art: Art, now: number, hx: number, hz: number): void {
    const s = this.swarm;
    if (this.busy[s.kind[i]] >= ARTS_AT_ONCE[art.kind]) {
      s.timer[i] = Math.max(s.timer[i], WAIT);
      return;
    }
    this.busy[s.kind[i]]++;
    s.phase[i] = ART;
    s.mode[i] = MODE.hold;
    s.timer[i] = art.stand;
    s.goalX[i] = hx;
    s.goalZ[i] = hz;
    s.act(i, DEFS[s.kind[i]].behavior === "summoner" ? ANIM.cast : ANIM.attack, art.stand + 0.2);
    begin(art, this.hazards, now, this.duel(i));
  }

  private perform(i: number, art: Art, dt: number, now: number): void {
    const s = this.swarm;
    s.timer[i] -= dt;
    if (s.timer[i] > 0) return;
    release(art, this.hazards, now, this.duel(i));
    s.turns[i]++;
    s.phase[i] = APPROACH;
    s.mode[i] = MODE.chase;
    s.timer[i] = art.every;
    s.walk(i);
  }

  private duel(i: number): Duel {
    const s = this.swarm;
    const dx = s.goalX[i] - s.x[i];
    const dz = s.goalZ[i] - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    return {
      x: s.x[i],
      z: s.z[i],
      hx: s.goalX[i],
      hz: s.goalZ[i],
      dirX: dx / d,
      dirZ: dz / d,
      might: s.mightOf(i),
      turn: s.uid[i] + s.turns[i],
    };
  }

  /** One of the crowd that walks at the hero and, if it is among those who know it, has an art. */
  private artist(i: number, art: Art, dt: number, now: number, hx: number, hz: number): void {
    const s = this.swarm;
    if (s.uid[i] % (art.share ?? 1) !== 0) return;
    s.timer[i] -= dt;
    if (s.timer[i] <= 0 && Math.hypot(hx - s.x[i], hz - s.z[i]) <= art.reach) this.start(i, art, now, hx, hz);
  }

  /** Walk into range, aim along a warning line, then loose a shot down that line. */
  private shooter(i: number, def: EnemyDef, dt: number, now: number, hx: number, hz: number): void {
    const s = this.swarm;
    const range = def.range ?? 7;
    const windup = def.windup ?? 0.8;
    s.timer[i] -= dt;
    const dx = hx - s.x[i];
    const dz = hz - s.z[i];
    const d = Math.hypot(dx, dz) || 1;
    if (s.phase[i] === APPROACH) {
      const own = ARTS[s.kind[i]];
      // Some of them may know it, and the others shoot straight.
      const art = own && s.uid[i] % (own.share ?? 1) === 0 ? own : undefined;
      if (art && s.timer[i] <= 0 && d <= art.reach) {
        this.start(i, art, now, hx, hz);
      } else if (!art && d <= range && s.timer[i] <= 0) {
        s.phase[i] = AIM;
        s.mode[i] = MODE.hold;
        s.timer[i] = windup;
        s.goalX[i] = dx / d;
        s.goalZ[i] = dz / d;
        s.act(i, ANIM.attack, windup + 0.2);
        // A wide ring of shots warns with short spokes: full-length lines all around would cover the
        // screen once a few throwers gather.
        const aim = (def.fan?.count ?? 1) > 3 ? range * 0.45 : range * 1.4;
        this.forEachShot(def, dx / d, dz / d, (dirX, dirZ) => {
          this.hazards.warning(now, windup, {
            shape: "line",
            x: s.x[i],
            z: s.z[i],
            dirX,
            dirZ,
            length: aim,
            width: 0.12,
            color: AIM_COLOR,
          });
        });
      } else {
        // Reloading in range: hold ground instead of walking into the hero's blade.
        const wasHolding = s.mode[i] === MODE.hold;
        s.mode[i] = d <= range * 0.85 ? MODE.hold : MODE.chase;
        if (wasHolding && s.mode[i] === MODE.chase) s.walk(i);
      }
    } else if (s.timer[i] <= 0) {
      this.forEachShot(def, s.goalX[i], s.goalZ[i], (dirX, dirZ) => {
        this.hazards.shoot(
          s.x[i] + dirX * 0.5,
          s.z[i] + dirZ * 0.5,
          dirX,
          dirZ,
          def.shotSpeed ?? 10,
          (def.shotDamage ?? 6) * s.mightOf(i),
          range * 1.6,
          def.pool ? BALANCE.poison.color : undefined,
          0,
          def.pool,
          { look: SHOTS[ENEMY_IDS[s.kind[i]]] },
        );
      });
      s.phase[i] = APPROACH;
      s.timer[i] = (def.cooldown ?? 3) - windup;
      s.walk(i);
    }
  }

  /** The directions of one volley along (dirX, dirZ): one shot, or a fan spread evenly around it. */
  private forEachShot(def: EnemyDef, dirX: number, dirZ: number, fire: (x: number, z: number) => void): void {
    const count = def.fan?.count ?? 1;
    if (count <= 1) {
      fire(dirX, dirZ);
      return;
    }
    const spread = def.fan!.spread;
    for (let k = 0; k < count; k++) {
      const a = -spread / 2 + (spread * k) / (count - 1);
      const c = Math.cos(a);
      const sn = Math.sin(a);
      fire(dirX * c - dirZ * sn, dirX * sn + dirZ * c);
    }
  }

  /**
   * Walk at the hero; once close, plant the feet and thrust along a short line (the strike's own
   * telegraph), then walk on. Side-stepping the line is the answer.
   */
  private lancer(i: number, def: EnemyDef, dt: number, now: number, hx: number, hz: number): void {
    const s = this.swarm;
    s.timer[i] -= dt;
    if (s.phase[i] === APPROACH) {
      const dx = hx - s.x[i];
      const dz = hz - s.z[i];
      const d = Math.hypot(dx, dz) || 1;
      if (s.timer[i] > 0 || d > (def.thrustTrigger ?? 2.4)) return;
      if (this.thrusting >= BALANCE.enemy.thrusts) {
        s.timer[i] = WAIT;
        return;
      }
      this.thrusting++;
      const windup = def.windup ?? 0.6;
      s.phase[i] = AIM;
      s.mode[i] = MODE.hold;
      s.timer[i] = windup;
      s.act(i, ANIM.attack, windup + 0.2);
      this.hazards.strike(now, windup, (def.thrustDamage ?? 8) * s.mightOf(i), {
        shape: "line",
        x: s.x[i],
        z: s.z[i],
        dirX: dx,
        dirZ: dz,
        length: def.thrustLength ?? 3,
        width: def.thrustWidth ?? 0.45,
        color: THRUST_COLOR,
      });
    } else if (s.timer[i] <= 0) {
      s.phase[i] = APPROACH;
      s.mode[i] = MODE.chase;
      s.timer[i] = def.cooldown ?? 3.5;
      s.walk(i);
    }
  }

  /** A chaser that every few seconds, when close, stops and pulses fire around itself. */
  private pulser(
    i: number,
    pulse: NonNullable<EnemyDef["pulse"]>,
    dt: number,
    now: number,
    hx: number,
    hz: number,
  ): void {
    const s = this.swarm;
    s.timer[i] -= dt;
    if (s.phase[i] === APPROACH) {
      if (s.timer[i] > 0 || Math.hypot(hx - s.x[i], hz - s.z[i]) > pulse.trigger) return;
      s.phase[i] = CAST;
      s.mode[i] = MODE.hold;
      s.timer[i] = pulse.windup;
      s.act(i, ANIM.attack, pulse.windup + 0.2);
      this.hazards.strike(now, pulse.windup, pulse.damage, {
        shape: "circle",
        x: s.x[i],
        z: s.z[i],
        radius: pulse.radius,
        burn: pulse.burn,
        color: FIRE_COLOR,
      });
    } else if (s.timer[i] <= 0) {
      s.phase[i] = APPROACH;
      s.mode[i] = MODE.chase;
      s.timer[i] = pulse.every;
      s.walk(i);
    }
  }

  /**
   * A chaser that every few seconds, when the hero is near, stops to sound a rally: the enemies
   * around it that have not heard one yet walk faster from then on.
   */
  private rallier(
    i: number,
    rally: NonNullable<EnemyDef["rally"]>,
    dt: number,
    hx: number,
    hz: number,
  ): void {
    const s = this.swarm;
    s.timer[i] -= dt;
    if (s.phase[i] === APPROACH) {
      if (s.timer[i] > 0 || Math.hypot(hx - s.x[i], hz - s.z[i]) > rally.trigger) return;
      s.phase[i] = CAST;
      s.mode[i] = MODE.hold;
      s.timer[i] = RALLY_TIME;
      s.act(i, ANIM.attack, RALLY_TIME);
    } else if (s.timer[i] <= 0) {
      const x = s.x[i];
      const z = s.z[i];
      s.forEachAliveInRadius(x, z, rally.radius, (j) => {
        if (j === i || s.rallied[j]) return;
        s.rallied[j] = 1;
        s.hasten(j, rally.haste);
      });
      this.effects?.ring(x, z, rally.radius, RALLY_COLOR, 0.5);
      this.hazards.cues?.emit("rally", x, z, rally.radius);
      s.phase[i] = APPROACH;
      s.mode[i] = MODE.chase;
      s.timer[i] = rally.every;
      s.walk(i);
    }
  }

  /** Close in, wind up along a warning line, dash through it; heavy ones slam where they stop. */
  private charger(i: number, def: EnemyDef, dt: number, now: number, hx: number, hz: number): void {
    const s = this.swarm;
    const windup = def.windup ?? 1;
    const dashSpeed = def.dashSpeed ?? 10;
    const dashRange = def.dashRange ?? 8;
    s.timer[i] -= dt;
    if (s.phase[i] === APPROACH) {
      const dx = hx - s.x[i];
      const dz = hz - s.z[i];
      const d = Math.hypot(dx, dz) || 1;
      const art = ARTS[s.kind[i]];
      // Every other time its art, if it has one.
      if (art && s.turns[i] % 2 === 1) {
        if (s.timer[i] <= 0 && d <= art.reach) this.start(i, art, now, hx, hz);
        return;
      }
      if (s.timer[i] > 0 || d > (def.dashTrigger ?? 8)) return;
      s.phase[i] = AIM;
      s.mode[i] = MODE.hold;
      s.timer[i] = windup;
      s.goalX[i] = dx / d;
      s.goalZ[i] = dz / d;
      s.act(i, ANIM.attack, windup);
      this.hazards.warning(now, windup + dashRange / dashSpeed, {
        shape: "line",
        x: s.x[i],
        z: s.z[i],
        dirX: dx,
        dirZ: dz,
        length: dashRange,
        width: s.kinds[s.kind[i]].radius,
        color: AIM_COLOR,
      });
      const slam = def.slamRadius ?? 0;
      if (slam > 0) {
        this.hazards.strike(now, windup + dashRange / dashSpeed, def.slamDamage ?? 10, {
          shape: "circle",
          x: s.x[i] + (dx / d) * dashRange,
          z: s.z[i] + (dz / d) * dashRange,
          radius: slam,
        });
      }
    } else if (s.phase[i] === AIM) {
      if (s.timer[i] > 0) return;
      s.phase[i] = DASH;
      s.mode[i] = MODE.dash;
      s.goalSpeed[i] = dashSpeed;
      s.timer[i] = dashRange / dashSpeed;
      s.walk(i);
    } else if (s.timer[i] <= 0) {
      s.phase[i] = APPROACH;
      s.mode[i] = MODE.chase;
      s.timer[i] = ARTS[s.kind[i]]?.every ?? def.cooldown ?? 4;
      s.turns[i]++;
      if (def.pool) {
        this.hazards.poison(now, def.pool.seconds, {
          shape: "circle",
          x: s.x[i],
          z: s.z[i],
          radius: def.pool.radius,
        });
      }
      if (def.slamFire) {
        const fire = def.slamFire;
        this.hazards.fire(now, fire.seconds, {
          shape: "circle",
          x: s.x[i],
          z: s.z[i],
          radius: fire.radius,
          burn: fire.burn,
          color: fire.color,
        });
      }
      if (def.trail) {
        // Fire along the path it just ran (back from where it stopped).
        this.hazards.fire(now, def.trail.seconds, {
          shape: "line",
          x: s.x[i] - s.goalX[i] * dashRange,
          z: s.z[i] - s.goalZ[i] * dashRange,
          dirX: s.goalX[i],
          dirZ: s.goalZ[i],
          length: dashRange,
          width: def.trail.width,
          burn: def.trail.burn,
          color: FIRE_COLOR,
        });
      }
    }
  }

  /** Keep away from the hero; every few seconds raise the dead around itself. */
  private summoner(
    i: number,
    def: EnemyDef,
    dt: number,
    now: number,
    hx: number,
    hz: number,
    baseHp: number,
  ): void {
    const s = this.swarm;
    if (s.phase[i] === RITUAL) {
      s.mode[i] = MODE.hold;
      return;
    }
    s.timer[i] -= dt;
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    const d = Math.hypot(dx, dz) || 1;
    if (s.phase[i] === APPROACH) {
      s.mode[i] = MODE.goal;
      s.goalSpeed[i] = 0;
      s.goalX[i] = hx + (dx / d) * SUMMONER_DISTANCE;
      s.goalZ[i] = hz + (dz / d) * SUMMONER_DISTANCE;
      if (s.timer[i] > 0) return;
      // Between two summonings, its art.
      const art = ARTS[s.kind[i]];
      if (art && s.turns[i] % 2 === 1 && d <= art.reach) {
        this.start(i, art, now, hx, hz);
        return;
      }
      s.phase[i] = CAST;
      s.mode[i] = MODE.hold;
      s.timer[i] = CAST_TIME;
      s.act(i, ANIM.cast, CAST_TIME);
      this.hazards.warning(now, CAST_TIME, {
        shape: "circle",
        x: s.x[i],
        z: s.z[i],
        radius: def.raiseRadius ?? 6,
        color: CAST_COLOR,
      });
      if (def.hex) {
        this.hazards.strike(now, def.hex.warn, def.hex.damage, {
          shape: "circle",
          x: hx,
          z: hz,
          radius: def.hex.radius,
          burn: def.hex.burn,
          pool: def.pool?.seconds ?? 0,
          color: def.pool ? BALANCE.poison.color : FIRE_COLOR,
        });
      }
    } else if (s.timer[i] <= 0) {
      const max = Math.min(def.raiseCount ?? 4, s.summonRoom);
      const x = s.x[i];
      const z = s.z[i];
      const raised = s.raise(x, z, def.raiseRadius ?? 6, max, baseHp);
      const fresh = SUMMONS[s.kind[i]];
      const hp = baseHp * DEFS[fresh].hpMul;
      for (let k = raised; k < Math.min(max, raised + FRESH_RAISES); k++) {
        const a = (k / FRESH_RAISES) * Math.PI * 2 + now;
        s.spawnAt(x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, hp, fresh, hx, hz);
      }
      if (max > 0) {
        this.effects?.ring(x, z, def.raiseRadius ?? 6, CAST_COLOR, 0.5);
        this.hazards.cues?.emit("summon", x, z);
      }
      if (def.ward) {
        // The lightbearer's blessing: the crowd around it is warded (not itself, nor other elites).
        const share = def.ward;
        const until = now + BALANCE.ward.seconds;
        s.forEachAliveInRadius(x, z, def.raiseRadius ?? 6, (j) => {
          if (s.common(j)) s.ward(j, s.maxHp[j] * share, until);
        });
        this.effects?.ring(x, z, def.raiseRadius ?? 6, BALANCE.ward.color, 0.5);
        this.hazards.cues?.emit("ward", x, z, def.raiseRadius ?? 6);
      }
      s.phase[i] = APPROACH;
      s.turns[i]++;
      s.timer[i] = (def.castEvery ?? 6) - (ARTS[s.kind[i]]?.every ?? 0);
      s.walk(i);
    }
  }
}
