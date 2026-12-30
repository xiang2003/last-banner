import { BALANCE } from "../../../content/balance";
import { ENEMY_INDEX, type EnemyId } from "../../../content/enemies";
import { LOOK_COLORS } from "../../../content/enemyArts";
import { BALL } from "../../../content/lands/frost/ways";
import { MODE } from "../../EnemySwarm";
import { LOST, beat, claim, find, type FrostStep } from "./step";

/** Somebody inside a ball. */
interface Rolled {
  readonly uid: number;
  readonly kind: number;
}

/** A snowball on its way down its lane. */
export interface Ball {
  /** Who made it (uid), and how hard they hit. */
  readonly by: number;
  readonly might: number;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  /** How large it is (m, from its middle). */
  r: number;
  readonly born: number;
  /** How far it has rolled and how far it goes (m); it does not roll before it is pushed. */
  gone: number;
  readonly lane: number;
  rolls: boolean;
  /** Has it run over the hero? Is it shown where it bursts? */
  struck: boolean;
  shown: boolean;
  readonly inside: Rolled[];
}

/** Whoever has been thrown out of one, lying there from … until …. */
export interface Dizzy {
  readonly uid: number;
  readonly from: number;
  readonly until: number;
}

/** Its own people: whoever is not among them rolls out of the way. */
const PEOPLE = new Set(
  (["frostGrunt", "dwarfMiner", "iceAxer", "frostShaman", "boarRider", "ramRider"] satisfies EnemyId[]).map(
    (id) => ENEMY_INDEX[id],
  ),
);
/** The snow it throws up, and the soldiers it rolls over, every so often (s). */
const PLOUGHS = 0.12;
const CRUSHES = 0.4;
const TAU = Math.PI * 2;
const HERO = BALANCE.hero.radius;

/** How large a ball is that has rolled so far down its lane, without whoever is in it. */
const growth = ({ gone, lane }: Ball): number => BALL.from + (BALL.to - BALL.from) * Math.min(1, gone / lane);

/** 雪山蠻王's snowballs: they grow as they roll, take his own people along, and burst into splinters. */
export class Snowballs {
  readonly list: Ball[] = [];
  readonly dizzy: Dizzy[] = [];
  private readonly found: number[] = [];

  /** Enemy `i` begins to roll one before him, `lane` metres down (dirX, dirZ) from there. */
  form(c: FrostStep, i: number, dirX: number, dirZ: number, lane: number): void {
    const { swarm: s, now, hazards } = c;
    const x = s.x[i] + dirX * BALL.ahead;
    const z = s.z[i] + dirZ * BALL.ahead;
    this.list.push({
      by: s.uid[i],
      might: s.mightOf(i),
      x,
      z,
      dirX,
      dirZ,
      r: 0,
      born: now,
      gone: 0,
      lane,
      rolls: false,
      struck: false,
      shown: false,
      inside: [],
    });
    const lasts = BALL.takes + lane / BALL.speed;
    claim(
      c,
      i,
      () =>
        hazards.warning(now, lasts, {
          shape: "line",
          x,
          z,
          dirX,
          dirZ,
          length: lane,
          // (As wide as it can get with everybody in it.)
          width: BALL.to + BALL.each * BALL.swallows,
          look: "frost",
          color: LOOK_COLORS.frost,
        }),
      lasts,
    );
    hazards.cues?.emit("ballForms", x, z, BALL.from, BALL.takes);
  }

  /** He pushes it: off it goes. */
  push(c: FrostStep, uid: number): void {
    const ball = this.list.find((b) => b.by === uid && !b.rolls);
    if (!ball) return;
    ball.rolls = true;
    c.hazards.cues?.emit("ballRolls", ball.x, ball.z, ball.r, Math.atan2(ball.dirZ, ball.dirX));
  }

  /** Is `uid` inside one? */
  holds(uid: number): boolean {
    for (const { inside } of this.list) for (const rolled of inside) if (rolled.uid === uid) return true;
    return false;
  }

  /** Before anybody moves. */
  update(c: FrostStep): void {
    const { list, dizzy } = this;
    const { swarm: s, now } = c;
    for (let k = dizzy.length - 1; k >= 0; k--)
      if (now >= dizzy[k].until || find(c, dizzy[k].uid) < 0) dizzy.splice(k, 1);
    for (let k = list.length - 1; k >= 0; k--) {
      const ball = list[k];
      const i = find(c, ball.by);
      // Without him it falls apart, and so it does when the hero is not to be seen (two fight a duel).
      if (i < 0 || !s.isAlive(i) || Math.hypot(c.hx - ball.x, c.hz - ball.z) > LOST) {
        c.hazards.withdraw(ball.by);
        list.splice(k, 1);
        // (His body need not be there any more: he may have gone down on his knees, see Mounts.)
        this.empty(c, ball, 0);
      } else if (!ball.rolls) {
        ball.r = BALL.from * Math.min(1, (now - ball.born) / BALL.takes);
      } else if (this.roll(c, ball, i)) {
        list.splice(k, 1);
        this.burst(c, ball, i);
      }
    }
  }

  /** A step down its lane; true when it is at the end of it. */
  private roll(c: FrostStep, ball: Ball, i: number): boolean {
    const { swarm: s, hazards, now } = c;
    const step = Math.min(BALL.speed * c.dt, ball.lane - ball.gone);
    ball.gone += step;
    ball.x += ball.dirX * step;
    ball.z += ball.dirZ * step;
    this.swallow(c, ball);
    ball.r = growth(ball) + BALL.each * ball.inside.length;
    for (const { uid } of ball.inside) {
      const j = find(c, uid);
      if (j < 0) continue;
      s.x[j] = ball.x;
      s.z[j] = ball.z;
    }
    const near = Math.hypot(c.hx - ball.x, c.hz - ball.z) < ball.r + HERO;
    if (near ? !ball.struck : beat(c, i, CRUSHES)) {
      ball.struck ||= near;
      hazards.strike(now, 0, BALL.damage * ball.might, {
        shape: "circle",
        x: ball.x,
        z: ball.z,
        radius: ball.r,
        look: "frost",
        color: LOOK_COLORS.frost,
      });
    }
    if (beat(c, i, PLOUGHS))
      hazards.cues?.emit("ballPloughs", ball.x, ball.z, ball.r, Math.atan2(ball.dirZ, ball.dirX));
    const left = (ball.lane - ball.gone) / BALL.speed;
    if (!ball.shown && left <= BALL.shown) this.show(c, ball, i, left);
    return left <= 0;
  }

  /** Whoever of his own stands in its way is in it now, as long as there is room. */
  private swallow(c: FrostStep, ball: Ball): void {
    const { swarm: s, hazards } = c;
    if (ball.inside.length >= BALL.swallows) return;
    this.found.length = 0;
    s.forEachAliveInRadius(ball.x, ball.z, ball.r, this.note);
    for (const j of this.found) {
      if (ball.inside.length >= BALL.swallows) return;
      if (!PEOPLE.has(s.kind[j]) || !s.common(j) || s.away[j] || s.invulnerable[j]) continue;
      ball.inside.push({ uid: s.uid[j], kind: s.kind[j] });
      s.away[j] = 1;
      s.phase[j] = 0;
      s.goalSpeed[j] = 0;
      s.mode[j] = MODE.chase;
      hazards.withdraw(s.uid[j]);
      hazards.cues?.emit("ballSwallows", s.x[j], s.z[j], ball.r);
    }
  }

  private readonly note = (j: number): void => void this.found.push(j);

  /** Where it bursts, and the ways its splinters fly. */
  private show(c: FrostStep, ball: Ball, i: number, left: number): void {
    const { hazards, now } = c;
    const x = ball.x + ball.dirX * (ball.lane - ball.gone);
    const z = ball.z + ball.dirZ * (ball.lane - ball.gone);
    ball.shown = true;
    const mark = { x, z, look: "frost", color: LOOK_COLORS.frost } as const;
    claim(c, i, () => {
      hazards.strike(now, left, BALL.burstDamage * ball.might, {
        ...mark,
        shape: "circle",
        radius: BALL.burst,
      });
      for (let k = 0; k < BALL.splinters; k++) {
        const a = splinter(ball, k);
        hazards.warning(now, left, {
          ...mark,
          shape: "line",
          dirX: Math.cos(a),
          dirZ: Math.sin(a),
          length: BALL.splinterRange,
          width: 0.12,
        });
      }
    });
  }

  private burst(c: FrostStep, ball: Ball, i: number): void {
    const { swarm: s, hazards } = c;
    claim(c, i, () => {
      for (let k = 0; k < BALL.splinters; k++) {
        const a = splinter(ball, k);
        hazards.shoot(
          ball.x,
          ball.z,
          Math.cos(a),
          Math.sin(a),
          BALL.splinterSpeed,
          BALL.splinterDamage * s.mightOf(i),
          BALL.splinterRange,
          LOOK_COLORS.frost,
          0,
          undefined,
          { look: "icicle" },
        );
      }
    });
    this.empty(c, ball, BALL.throws + ball.r);
  }

  /** Everybody comes out again, thrown so far (m), and lies there for a while: hurt them now. */
  private empty(c: FrostStep, ball: Ball, far: number): void {
    const { swarm: s, now } = c;
    const { inside } = ball;
    let out = 0;
    inside.forEach(({ uid }, k) => {
      const j = find(c, uid);
      if (j < 0 || !s.isAlive(j)) return;
      const a = Math.atan2(ball.dirZ, ball.dirX) + ((k + 0.5) * TAU) / inside.length;
      const lies = now + BALL.air + BALL.dazed;
      s.away[j] = 0;
      s.moveTo(j, ball.x, ball.z);
      s.toss(j, ball.x + Math.cos(a) * far, ball.z + Math.sin(a) * far, BALL.air, BALL.dazed);
      s.expose(j, now + BALL.exposed);
      s.timer[j] = Math.max(s.timer[j], BALL.air + BALL.dazed + 0.5);
      this.dizzy.push({ uid, from: now + BALL.air, until: lies });
      out++;
    });
    // (Nobody and nothing left of it: a new run has begun.)
    if (out === 0 && find(c, ball.by) < 0) return;
    c.hazards.cues?.emit("ballBursts", ball.x, ball.z, far > 0 ? BALL.burst : ball.r, out);
  }
}

/** The way splinter `k` flies (radians): none of them straight back at him. */
const splinter = (ball: Ball, k: number): number =>
  Math.atan2(ball.dirZ, ball.dirX) + (k * TAU) / BALL.splinters;
