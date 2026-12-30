import { CHAMPION } from "../../content/arena";
import { STOLEN_ARTS } from "../../content/rivals";
import type { WeaponId } from "../../content/upgrades";
import { begin, release, type Duel } from "../enemies/arts";
import { ultimate, ULTIMATE, type BossBrain, type BossContext } from "../enemies/bosses";

/** What he needs of the ring he fights in. */
export interface MirrorFloor {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** Another of him steps out at (x, z). Its uid (−1: no room). */
  image(x: number, z: number): number;
  /** An image is there no more. */
  dismiss(uid: number): void;
}

/** One of him: the true one first, then his images. */
interface Body {
  uid: number;
  /** What it is raising (null: nothing), since when and until when (shared clock). */
  arm: WeaponId | null;
  since: number;
  at: number;
  /** Where the hero was when it began. */
  hx: number;
  hz: number;
}

/** How fast the three of them walk round the hero (rad/s), and between two of one blow (s). */
const ROUND = 0.5;
const APART = 0.45;
/** So near its place it stands (m). */
const THERE = 0.08;

const newBody = (uid: number): Body => ({ uid, arm: null, since: 0, at: 0, hx: 0, hz: 0 });

/**
 * The last of 鏡中擂台: the hero's reflection, with the weapons of whoever won here last. He keeps the
 * hero's distance and uses one weapon after the other; from whoever runs he does not run after, he
 * steps through the mirror and is there. Worn down he is three of him, and only the true one throws a
 * reflection; near his end the whole floor breaks, and there is one place to stand: opposite him.
 */
export class ChampionBrain implements BossBrain {
  readonly enemy = "reflection";
  status = "";
  /** The true one, and his images that stand. */
  readonly bodies: Body[];
  /** How far gone he is: 0 whole, 1 in three, 2 near his end. */
  stage = 0;
  /** 鏡步: where he comes out, and when (0: he is not under way). */
  step = { x: 0, z: 0, at: 0 };

  private readonly arts: readonly WeaponId[];
  private readonly might: number;
  /** Whose turn it is, with which weapon, and when. */
  private turn = 0;
  private next = 0;
  private stepIn: number = CHAMPION.step.every;
  private imagesAt = 0;
  /** 萬鏡歸一: when he calls it next (0: he has not come to it), and until when he stands and does. */
  private shatterAt = 0;
  private calling = 0;
  private angle = 0;
  private readonly duel: Duel = { x: 0, z: 0, hx: 0, hz: 0, dirX: 0, dirZ: 1, might: 1, turn: 0 };

  constructor(
    readonly uid: number,
    arms: readonly WeaponId[],
    held: number,
    private readonly floor: MirrorFloor,
  ) {
    this.bodies = [newBody(uid)];
    this.arts = arms;
    this.might = CHAMPION.might + CHAMPION.mightPer * Math.min(CHAMPION.most, held);
  }

  update(c: BossContext, i: number): void {
    const { swarm: s, dt } = c;
    const share = s.hp[i] / s.maxHp[i];
    this.stage = Math.max(this.stage, share < CHAMPION.shatters ? 2 : share < CHAMPION.splits ? 1 : 0);
    this.next -= dt;
    this.stepIn -= dt;
    this.angle += ROUND * dt;
    this.gather(c);
    this.status = this.bodies.length > 1 ? "真身才有倒影" : "";
    if (this.stepping(c, i)) return;
    this.split(c, i);
    if (this.shatter(c, i)) return;
    this.bodies.forEach((body, k) => this.move(c, body, k));
    this.fight(c);
  }

  fell({ hazards }: BossContext): void {
    for (const { uid } of this.bodies) {
      hazards.withdraw(uid);
      if (uid !== this.uid) this.floor.dismiss(uid);
    }
    this.bodies.length = 0;
  }

  /** Images that were broken are not of the party any more. */
  private gather({ swarm: s, hazards, now }: BossContext): void {
    for (let k = this.bodies.length - 1; k > 0; k--) {
      const i = s.indexOf(this.bodies[k].uid);
      if (i >= 0 && s.isAlive(i)) continue;
      hazards.withdraw(this.bodies[k].uid);
      this.bodies.splice(k, 1);
      if (this.bodies.length === 1) this.imagesAt = now + CHAMPION.again;
    }
  }

  /** 鏡步: whoever keeps away has him beside them. True while he is under way. */
  private stepping({ swarm: s, hazards, now, hx, hz }: BossContext, i: number): boolean {
    const { step } = CHAMPION;
    if (this.step.at > 0) {
      if (now < this.step.at) return true;
      s.moveTo(i, this.step.x, this.step.z);
      s.away[i] = 0;
      this.step.at = 0;
      this.next = Math.max(this.next, 0.5);
      return false;
    }
    if (this.stepIn > 0 || this.bodies[0].arm || Math.hypot(hx - s.x[i], hz - s.z[i]) < step.from)
      return false;
    this.stepIn = step.every;
    hazards.cues?.emit("arenaStep", s.x[i], s.z[i], 1);
    this.step = { x: hx, z: hz, at: now + step.warn };
    s.away[i] = 1;
    hazards.strike(now, step.warn, step.damage * this.might, {
      shape: "circle",
      x: hx,
      z: hz,
      radius: step.radius,
      look: "shadow",
    });
    hazards.cues?.emit("arenaStep", hx, hz, step.radius);
    return true;
  }

  /** 分身: his images step out of him. */
  private split({ hazards, swarm: s, now, hx, hz }: BossContext, i: number): void {
    if (this.stage === 0 || this.bodies.length > 1 || now < this.imagesAt) return;
    this.imagesAt = Infinity;
    hazards.cues?.emit("arenaSplit", s.x[i], s.z[i]);
    // (He is where he was; the others stand a third of the way round the hero from him and from each other.)
    this.angle = Math.atan2(s.z[i] - hz, s.x[i] - hx);
    for (let k = 1; k <= CHAMPION.images; k++) {
      const uid = this.floor.image(s.x[i], s.z[i]);
      if (uid > 0) this.bodies.push(newBody(uid));
    }
    this.next = Math.max(this.next, 1);
  }

  /** 萬鏡歸一: the floor breaks, but for one place across the middle from him. True while he stands and calls it. */
  private shatter(c: BossContext, i: number): boolean {
    const { swarm: s, now } = c;
    if (this.stage < 2) return false;
    if (this.shatterAt === 0) this.shatterAt = now + CHAMPION.first;
    if (now < this.shatterAt) return this.calling > now;
    this.shatterAt = now + CHAMPION.round;
    this.calling = now + ULTIMATE.warn;
    const { x, z, radius } = this.floor;
    // Across the middle from him; if he stands in it, a few steps up the ring.
    let dx = x - s.x[i];
    let dz = z - s.z[i];
    const off = Math.hypot(dx, dz);
    const far = Math.min(radius - CHAMPION.safe - 0.5, Math.max(4, off));
    [dx, dz] = off > 0.5 ? [dx / off, dz / off] : [0, -1];
    ultimate(c, i, "萬鏡歸一", {
      shape: "storm",
      x,
      z,
      radius: radius + 2,
      safe: [x + dx * far, z + dz * far],
      safeRadius: CHAMPION.safe,
      look: "shadow",
    });
    return true;
  }

  /** Each has a place on a ring round the hero, and walks to it. (A reflection bumps into nobody.) */
  private move({ swarm: s, dt, hx, hz }: BossContext, body: Body, k: number): void {
    const i = s.indexOf(body.uid);
    if (i < 0) return;
    const dx = s.x[i] - hx;
    const dz = s.z[i] - hz;
    s.yaw[i] = Math.atan2(-dx, -dz);
    if (body.arm) return;
    const n = this.bodies.length;
    // Alone he keeps the side he is on, and goes round slowly.
    const a = n > 1 ? this.angle + (k / n) * Math.PI * 2 : Math.atan2(dz, dx) + 0.45;
    const [x, z] = this.within(hx + Math.cos(a) * CHAMPION.keeps, hz + Math.sin(a) * CHAMPION.keeps);
    const off = Math.hypot(x - s.x[i], z - s.z[i]);
    if (off < THERE) return;
    const step = Math.min(off, CHAMPION.speed * (s.isChilled(i) ? CHAMPION.chilled : 1) * dt);
    s.moveTo(i, s.x[i] + ((x - s.x[i]) / off) * step, s.z[i] + ((z - s.z[i]) / off) * step);
  }

  /** A place on the floor. */
  private within(x: number, z: number): [number, number] {
    const { floor } = this;
    const d = Math.hypot(x - floor.x, z - floor.z);
    const k = Math.min(1, (floor.radius - 1) / (d || 1));
    return [floor.x + (x - floor.x) * k, floor.z + (z - floor.z) * k];
  }

  /** One of them after the other raises a weapon, the best one most often. */
  private fight(c: BossContext): void {
    const { swarm: s, hazards, now, hx, hz } = c;
    for (const body of this.bodies) {
      if (!body.arm || now < body.at) continue;
      const i = s.indexOf(body.uid);
      if (i >= 0) {
        this.aim(c, body, i);
        hazards.actor = body.uid;
        release(STOLEN_ARTS[body.arm], hazards, now, this.duel);
      }
      body.arm = null;
    }
    hazards.actor = this.uid;
    if (this.next > 0 || this.arts.length === 0) return;
    const body = this.bodies[this.turn % this.bodies.length];
    const i = s.indexOf(body.uid);
    if (i < 0 || body.arm) return;
    const d = Math.hypot(hx - s.x[i], hz - s.z[i]);
    for (let k = 0; k < this.arts.length; k++) {
      const arm = this.arts[(this.duel.turn + k) % this.arts.length];
      const art = STOLEN_ARTS[arm];
      if (art.reach < d) continue;
      body.arm = arm;
      body.since = now;
      body.at = now + art.stand;
      [body.hx, body.hz] = [hx, hz];
      this.duel.turn++;
      this.turn++;
      this.aim(c, body, i);
      hazards.actor = body.uid;
      begin(art, hazards, now, this.duel);
      hazards.actor = this.uid;
      // At his end two of them come one upon the other.
      const hurries = this.stage === 2 && this.turn % 2 === 1;
      this.next = hurries ? APART : art.stand + CHAMPION.every[this.stage];
      return;
    }
    this.next = 0.2;
  }

  private aim({ swarm: s }: BossContext, body: Body, i: number): void {
    const { duel } = this;
    [duel.x, duel.z] = [s.x[i], s.z[i]];
    [duel.hx, duel.hz] = [body.hx, body.hz];
    const dx = duel.hx - duel.x;
    const dz = duel.hz - duel.z;
    const d = Math.hypot(dx, dz) || 1;
    duel.dirX = dx / d;
    duel.dirZ = dz / d;
    duel.might = this.might * (body.uid === this.uid ? 1 : CHAMPION.imageMight);
  }
}
