import { CLAW, DOLLS, dollDef, SHAPES, STOCK, TIERS, type DollId, type Tier } from "../../content/claw";
import { seededRng, type Rng } from "../../util/rng";

/** Steps a second, and how often each lets everything push everything else. */
/** So long after a round the heap still moves (s). */
const CALMS = 3;
const STEP = 1 / 100;
const TURNS = 3;
/** Whoever moves less than this in a step stays where they are (m): a heap comes to rest. */
const STILL = 0.0006;
/** How much things hold on to one another as they slide past: dolls, the case, the claw. */
const CLOTH = 0.5;
const FLOOR = 0.6;
const STEEL = 0.9;
/** How fast anything may fly (m/s). */
const FASTEST = 7;
const { wide, deep, chute, rim } = CLAW;
/** The chute's inner corner: whatever is left of x and in front of z is over it. */
const HOLE = { x: -wide + chute, z: deep - chute } as const;
/** The chute's two walls toward the pit, as boxes: from and to (x, z). */
const WALLS = [
  { x0: HOLE.x - 0.03, x1: HOLE.x + 0.03, z0: HOLE.z, z1: deep },
  { x0: -wide, x1: HOLE.x + 0.03, z0: HOLE.z - 0.03, z1: HOLE.z + 0.03 },
] as const;
/** The three fingers, seen from above (radians). */
export const FINGERS = [Math.PI / 2, Math.PI / 2 + (Math.PI * 2) / 3, Math.PI / 2 + (Math.PI * 4) / 3];

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, most: number) => Math.min(most, Math.max(-most, v));

/** A doll in the case: a handful of balls that keep their places to one another. */
export class Doll {
  readonly n: number;
  /** Where the balls belong around its middle, where they are, were, and how fast (x, y, z, …). */
  readonly rest: Float64Array;
  readonly p: Float64Array;
  readonly old: Float64Array;
  readonly v: Float64Array;
  readonly r: Float64Array;
  readonly m: Float64Array;
  readonly weight: number;
  /** How far any of it reaches from its middle, and how high that is above its feet. */
  readonly spans: number;
  readonly waist: number;
  /** Its middle, and how it lies (a quaternion). */
  x = 0;
  y = 0;
  z = 0;
  readonly q = [0, 0, 0, 1];

  constructor(
    readonly id: DollId,
    readonly key: number,
  ) {
    const { shape, tier } = dollDef(id);
    const { balls } = SHAPES[shape];
    const { size } = TIERS[tier];
    const n = (this.n = balls.length);
    this.weight = balls.reduce((sum, b) => sum + b[4], 0);
    this.waist = (balls.reduce((sum, b) => sum + b[1] * b[4], 0) / this.weight) * size;
    const middle = (balls.reduce((sum, b) => sum + b[2] * b[4], 0) / this.weight) * size;
    this.rest = new Float64Array(n * 3);
    this.p = new Float64Array(n * 3);
    this.old = new Float64Array(n * 3);
    this.v = new Float64Array(n * 3);
    this.r = Float64Array.from(balls, (b) => b[3] * size);
    this.m = Float64Array.from(balls, (b) => b[4]);
    balls.forEach(([x, y, z], k) =>
      this.rest.set([x * size, y * size - this.waist, z * size - middle], k * 3),
    );
    let spans = 0;
    for (let k = 0; k < n; k++)
      spans = Math.max(
        spans,
        Math.hypot(this.rest[k * 3], this.rest[k * 3 + 1], this.rest[k * 3 + 2]) + this.r[k],
      );
    this.spans = spans;
  }

  /** Put down with its middle there, turned so. */
  place(x: number, y: number, z: number, q: readonly number[]): void {
    this.x = x;
    this.y = y;
    this.z = z;
    for (let k = 0; k < 4; k++) this.q[k] = q[k];
    this.shape(1);
    this.old.set(this.p);
    this.v.fill(0);
  }

  /** Its balls back toward where they belong around its middle, all the way (1) or in part. */
  shape(k: number): void {
    const { q, rest, p, n } = this;
    const [x, y, z, w] = q;
    const [xx, yy, zz, xy, xz, yz, wx, wy, wz] = [
      x * x,
      y * y,
      z * z,
      x * y,
      x * z,
      y * z,
      w * x,
      w * y,
      w * z,
    ];
    for (let i = 0; i < n * 3; i += 3) {
      const [a, b, c] = [rest[i], rest[i + 1], rest[i + 2]];
      p[i] += (this.x + (1 - 2 * (yy + zz)) * a + 2 * (xy - wz) * b + 2 * (xz + wy) * c - p[i]) * k;
      p[i + 1] += (this.y + 2 * (xy + wz) * a + (1 - 2 * (xx + zz)) * b + 2 * (yz - wx) * c - p[i + 1]) * k;
      p[i + 2] += (this.z + 2 * (xz - wy) * a + 2 * (yz + wx) * b + (1 - 2 * (xx + yy)) * c - p[i + 2]) * k;
    }
  }

  /** Finds the middle of its balls, and the turn that fits them best (Müller et al. 2016). */
  gather(turns: number): void {
    const { p, m, rest, n, q } = this;
    let [cx, cy, cz] = [0, 0, 0];
    for (let k = 0; k < n; k++) {
      cx += p[k * 3] * m[k];
      cy += p[k * 3 + 1] * m[k];
      cz += p[k * 3 + 2] * m[k];
    }
    this.x = cx /= this.weight;
    this.y = cy /= this.weight;
    this.z = cz /= this.weight;
    // (Columns of the moment matrix: what each of its own axes has become.)
    const a = MOMENT.fill(0);
    for (let k = 0; k < n; k++) {
      const i = k * 3;
      const [px, py, pz] = [(p[i] - cx) * m[k], (p[i + 1] - cy) * m[k], (p[i + 2] - cz) * m[k]];
      for (let c = 0; c < 3; c++) {
        a[c * 3] += px * rest[i + c];
        a[c * 3 + 1] += py * rest[i + c];
        a[c * 3 + 2] += pz * rest[i + c];
      }
    }
    for (let turn = 0; turn < turns; turn++) {
      const [x, y, z, w] = q;
      const r = [
        [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
        [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
        [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
      ];
      let [ox, oy, oz, along] = [0, 0, 0, 0];
      for (let c = 0; c < 3; c++) {
        const [rx, ry, rz] = r[c];
        const [ax, ay, az] = [a[c * 3], a[c * 3 + 1], a[c * 3 + 2]];
        ox += ry * az - rz * ay;
        oy += rz * ax - rx * az;
        oz += rx * ay - ry * ax;
        along += rx * ax + ry * ay + rz * az;
      }
      const by = 1 / (Math.abs(along) + 1e-9);
      const angle = Math.hypot(ox, oy, oz) * by;
      if (angle < 1e-6) break;
      const s = (Math.sin(angle / 2) / angle) * by;
      const [dx, dy, dz, dw] = [ox * s, oy * s, oz * s, Math.cos(angle / 2)];
      const next = [
        dw * x + dx * w + dy * z - dz * y,
        dw * y - dx * z + dy * w + dz * x,
        dw * z + dx * y - dy * x + dz * w,
        dw * w - dx * x - dy * y - dz * z,
      ];
      const long = Math.hypot(...next);
      for (let k = 0; k < 4; k++) q[k] = next[k] / long;
    }
  }
}
const MOMENT = new Float64Array(9);

/** What one could see or hear of the machine since it was last asked. */
export type ClawNews =
  | { kind: "down" | "shut" | "jerk" | "empty" | "rain" | "over" }
  | { kind: "grab" | "drop" | "won"; doll: Doll };

export type Phase = "rest" | "aim" | "down" | "shut" | "up" | "home" | "open";

/** A doll in the claw: which balls it has, where they hang under it, how firm, and how far it has slid. */
export interface Grip {
  doll: Doll;
  balls: readonly { k: number; x: number; y: number; z: number }[];
  firm: number;
  slid: number;
}

export class Claw {
  readonly dolls: Doll[] = [];
  readonly news: ClawNews[] = [];
  phase: Phase = "rest";
  /** Seconds left to aim, and since the phase began. */
  left = 0;
  since = 0;
  /** The trolley on its rail, the hub on its cable, how it swings (radians), and how far open it is (1: wide). */
  x = -wide + chute / 2;
  z = deep - chute / 2;
  y: number = CLAW.rail - 0.35;
  tiltX = 0;
  tiltZ = 0;
  open = 1;
  readonly grips: Grip[] = [];
  /** Who has fallen down the chute in this round. */
  readonly won: Doll[] = [];
  private readonly speed = { x: 0, z: 0 };
  private readonly turning = { x: 0, z: 0 };
  private readonly wants = { x: 0, z: 0 };
  /** The claw's own balls: x, y, z, r, and where they were. */
  private readonly steel: Float64Array = new Float64Array((FINGERS.length * 3 + 1) * 7);
  private squeezed = 0;
  private owes = 0;
  private keys = 0;
  private readonly rng: Rng;

  constructor(
    seed: number,
    /** Which dolls there are to put in. */
    private readonly kinds: readonly DollId[],
  ) {
    this.rng = seededRng(seed);
    this.forge();
    this.pour(CLAW.holds);
    for (let t = 0; t < 3; t += STEP) this.step();
    this.news.length = 0;
  }

  get busy(): boolean {
    return this.phase !== "rest";
  }

  /** Where the hub hangs. */
  get hub(): { x: number; y: number; z: number } {
    const long = CLAW.rail - this.y;
    return { x: this.x + long * Math.sin(this.tiltX), y: this.y, z: this.z + long * Math.sin(this.tiltZ) };
  }

  /** One finger's three joints (x, y, z, …), into `to`. */
  finger(k: number, to: number[] = []): number[] {
    const { x, y, z } = this.hub;
    const [cx, cz] = [Math.cos(FINGERS[k]), Math.sin(FINGERS[k])];
    (["knee", "wrist", "tip"] as const).forEach((joint, j) => {
      const out = mix(CLAW.shut[joint], CLAW.open[joint], this.open);
      const under = CLAW.below[joint] + (joint === "tip" ? 0.05 * (1 - this.open) : 0);
      to[j * 3] = x + cx * out + under * Math.sin(this.tiltX);
      to[j * 3 + 1] = y - under;
      to[j * 3 + 2] = z + cz * out + under * Math.sin(this.tiltZ);
    });
    return to;
  }

  /** Somebody has paid: the claw wakes. */
  start(): void {
    if (this.busy) return;
    this.won.length = 0;
    this.go("aim");
    this.left = CLAW.aims;
  }

  /** Which way the claw is to run (−1 to 1 along x and z). */
  steer(x: number, z: number): void {
    const long = Math.max(1, Math.hypot(x, z));
    this.wants.x = x / long;
    this.wants.z = z / long;
  }

  drop(): void {
    if (this.phase !== "aim") return;
    this.go("down");
    this.news.push({ kind: "down" });
  }

  /** Whose middle the claw hangs over: the highest one within reach (nobody: null). */
  under(x = this.x, z = this.z): Doll | null {
    let best: Doll | null = null;
    let top = -1;
    for (const doll of this.dolls)
      for (let k = 0; k < doll.n; k++) {
        const near = Math.hypot(doll.p[k * 3] - x, doll.p[k * 3 + 2] - z);
        const high = doll.p[k * 3 + 1] + doll.r[k] - near * 0.6;
        if (near < doll.r[k] + 0.06 && high > top) {
          best = doll;
          top = high;
        }
      }
    return best;
  }

  /** How high whatever lies there is (m). */
  top(x: number, z: number): number {
    let top = 0;
    for (const doll of this.dolls)
      for (let k = 0; k < doll.n; k++) {
        const far = Math.hypot(doll.p[k * 3] - x, doll.p[k * 3 + 2] - z);
        const r = doll.r[k];
        if (far < r) top = Math.max(top, doll.p[k * 3 + 1] + Math.sqrt(r * r - far * far));
      }
    return top;
  }

  update(dt: number): void {
    this.owes = Math.min(this.owes + dt, 0.12);
    // (Once the heap has come to rest there is nothing to reckon.)
    for (; this.owes >= STEP; this.owes -= STEP) if (this.busy || this.since < CALMS) this.step();
  }

  /** Whatever is on is played out at once. */
  finish(): void {
    if (this.phase === "aim") this.drop();
    for (let t = 0; t < 20 && this.busy; t += STEP) this.step();
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.since = 0;
  }

  private step(): void {
    this.since += STEP;
    this.act();
    this.forge();
    this.push();
    this.leave();
  }

  /** What the claw does by itself, or is told to. */
  private act(): void {
    const { rail } = CLAW;
    const rests = rail - 0.35;
    const home = { x: -wide + chute / 2, z: deep - chute / 2 };
    let [ax, az] = [0, 0];
    if (this.phase === "aim") {
      [ax, az] = [this.wants.x, this.wants.z];
      this.left -= STEP;
      if (this.left <= 0) this.drop();
    } else if (this.phase === "home") {
      const [dx, dz] = [home.x - this.x, home.z - this.z];
      const far = Math.hypot(dx, dz);
      // (Slower as it gets there.)
      const k = Math.min(1, far * 3) / Math.max(far, 1e-6);
      [ax, az] = [dx * k, dz * k];
      if (far < 0.03 && Math.abs(this.tiltX) + Math.abs(this.tiltZ) < 0.12) {
        this.go("open");
        if (this.grips.length === 0) this.news.push({ kind: "empty" });
      }
    }
    this.run("x", ax * CLAW.runs, wide - 0.2);
    this.run("z", az * CLAW.runs, deep - 0.2);

    if (this.phase === "down") {
      this.y -= CLAW.falls * STEP;
      if (this.lands()) {
        this.go("shut");
        this.squeezed = 0;
        this.news.push({ kind: "shut" });
      }
    } else if (this.phase === "shut") {
      if (this.squeezed < 0.07) this.open = Math.max(0, this.open - STEP / CLAW.shuts);
      if (this.since > CLAW.shuts + 0.12) this.take();
    } else if (this.phase === "up") {
      this.y = Math.min(rests, this.y + CLAW.lifts * STEP);
      if (this.y >= rests) {
        // The stop is felt: whatever hangs in it loosens.
        for (const grip of this.grips) grip.firm *= mix(CLAW.jerk, 1, this.rng());
        this.turning.x += (this.rng() - 0.5) * 0.7;
        this.turning.z += (this.rng() - 0.5) * 0.7;
        this.news.push({ kind: "jerk" });
        this.go("home");
      }
    } else if (this.phase === "open") {
      this.open = Math.min(1, this.open + STEP / 0.3);
      if (this.since > 0.12) this.grips.length = 0;
      if (this.since > 0.9 && !this.falling && (this.since > 3.5 || !this.leaving)) this.rest();
    }
    this.slide();
  }

  /** The trolley along one of its two rails, and how the claw swings under it. */
  private run(axis: "x" | "z", to: number, most: number): void {
    const { speed, turning } = this;
    const by = clamp(to - speed[axis], CLAW.pulls * STEP);
    speed[axis] += by;
    this[axis] += speed[axis] * STEP;
    if (Math.abs(this[axis]) > most) {
      this[axis] = clamp(this[axis], most);
      speed[axis] = 0;
    }
    const tilt = axis === "x" ? "tiltX" : "tiltZ";
    const long = CLAW.rail - this.y + 0.35;
    turning[axis] += (-(CLAW.gravity * Math.sin(this[tilt]) + (by / STEP) * 0.55) / long) * STEP;
    turning[axis] *= 1 - 1.5 * STEP;
    this[tilt] = clamp(this[tilt] + turning[axis] * STEP, 0.5);
  }

  /** Whether the claw has come down onto something, or to the floor. */
  private lands(): boolean {
    const { x, y, z } = this.hub;
    if (y - CLAW.below.tip < 0.05) return true;
    for (const doll of this.dolls)
      for (let k = 0; k < doll.n; k++) {
        const near = Math.hypot(doll.p[k * 3] - x, doll.p[k * 3 + 2] - z);
        if (near < doll.r[k] + 0.07 && doll.p[k * 3 + 1] + doll.r[k] > y - 0.13) return true;
      }
    return false;
  }

  /** It is shut: what is between its fingers, and how firmly. */
  private take(): void {
    const { x, y, z } = this.hub;
    for (const doll of this.dolls) {
      const balls: Grip["balls"][number][] = [];
      let holds = 0;
      for (let k = 0; k < doll.n; k++) {
        const [dx, dy, dz] = [doll.p[k * 3] - x, doll.p[k * 3 + 1] - y, doll.p[k * 3 + 2] - z];
        const near = Math.hypot(dx, dz) / CLAW.reach;
        if (near >= 1 || dy < -CLAW.below.tip - 0.08 || dy > 0.05) continue;
        holds += (1 - near * near) * doll.m[k];
        balls.push({ k, x: dx, y: dy, z: dz });
      }
      const firm = holds / doll.weight / TIERS[dollDef(doll.id).tier].needs;
      // (Whoever is only touched stays behind.)
      if (firm > 0.3) {
        this.grips.push({ doll, balls, firm, slid: 0 });
        this.news.push({ kind: "grab", doll });
      }
    }
    this.go("up");
  }

  /** A grip that is not firm enough slides, and lets go in the end. */
  private slide(): void {
    if (this.phase !== "up" && this.phase !== "home") return;
    const { x, y, z } = this.hub;
    for (let g = this.grips.length - 1; g >= 0; g--) {
      const grip = this.grips[g];
      const { doll, balls } = grip;
      // Whatever lies on it pulls it back.
      let pulled = 0;
      for (const b of balls)
        pulled += Math.hypot(
          doll.p[b.k * 3] - x - b.x,
          doll.p[b.k * 3 + 1] - y - b.y + grip.slid,
          doll.p[b.k * 3 + 2] - z - b.z,
        );
      pulled /= balls.length;
      const loose = Math.max(0, 1 - grip.firm) + Math.max(0, pulled - 0.05) * 3;
      grip.slid += CLAW.slides * Math.min(1, loose) * STEP;
      if (grip.slid > CLAW.lets) {
        this.grips.splice(g, 1);
        this.news.push({ kind: "drop", doll });
      }
    }
    if (this.phase === "up" && this.grips.length === 0)
      this.open = Math.max(0, this.open - STEP / CLAW.shuts);
  }

  /** Whether somebody is over the chute who has not come to rest yet, or is on the way down in it. */
  private get leaving(): boolean {
    return this.dolls.some(
      ({ x, y, z, v }) =>
        x < HOLE.x + 0.1 && z > HOLE.z - 0.1 && (y < 0 || v.some((s) => Math.abs(s) > 0.02)),
    );
  }

  /** Whether somebody is beyond the rim, and will be gone in a moment. */
  private get falling(): boolean {
    return this.dolls.some(({ x, y, z }) => y < 0.05 && x < HOLE.x && z > HOLE.z);
  }

  private rest(): void {
    this.go("rest");
    this.news.push({ kind: "over" });
    if (this.dolls.length <= CLAW.least) this.pour(CLAW.holds - this.dolls.length);
  }

  /** So many new dolls fall in from above, one after another. */
  private pour(n: number): void {
    const { rng } = this;
    for (let k = 0; k < n; k++) {
      const doll = new Doll(this.pick(), this.keys++);
      // Anywhere but over the chute.
      let [x, z] = [0, 0];
      do {
        x = (rng() * 2 - 1) * (wide - 0.45);
        z = (rng() * 2 - 1) * (deep - 0.4);
      } while (x < HOLE.x + 0.45 && z > HOLE.z - 0.45);
      // Any way round, but lying rather than standing.
      const [yaw, over] = [rng() * Math.PI * 2, Math.PI / 2 + (rng() - 0.5) * 0.7];
      const [s, c] = [Math.sin(over / 2), Math.cos(over / 2)];
      const [sy, cy] = [Math.sin(yaw / 2), Math.cos(yaw / 2)];
      doll.place(x, 1 + k * 0.42, z, [s * cy, c * sy, -s * sy, c * cy]);
      this.dolls.push(doll);
    }
    this.news.push({ kind: "rain" });
  }

  /** The next doll: gold is rare, and never twice in the case. */
  private pick(): DollId {
    const { rng, kinds } = this;
    const inside = (tier: Tier) => this.dolls.filter(({ id }) => dollDef(id).tier === tier).length;
    const tiers = ([0, 1, 2, 3] as const).filter(
      (tier) => kinds.some((id) => dollDef(id).tier === tier) && (tier < 3 || inside(3) === 0),
    );
    let draw = rng() * tiers.reduce<number>((sum, tier) => sum + STOCK[tier].share, 0);
    const tier = tiers.find((t) => (draw -= STOCK[t].share) < 0) ?? tiers[0];
    const all = kinds.filter((id) => dollDef(id).tier === tier);
    return all[Math.floor(rng() * all.length)];
  }

  /** The claw's balls where they are now, and where they were. */
  private forge(): void {
    const { steel } = this;
    const { x, y, z } = this.hub;
    const put = (i: number, px: number, py: number, pz: number, r: number) => {
      const o = i * 7;
      steel[o + 4] = steel[o];
      steel[o + 5] = steel[o + 1];
      steel[o + 6] = steel[o + 2];
      steel[o] = px;
      steel[o + 1] = py;
      steel[o + 2] = pz;
      steel[o + 3] = r;
    };
    put(0, x, y, z, 0.13);
    for (let k = 0; k < FINGERS.length; k++) {
      const at = this.finger(k, JOINTS);
      for (let j = 0; j < 3; j++) put(1 + k * 3 + j, at[j * 3], at[j * 3 + 1], at[j * 3 + 2], CLAW.finger);
    }
  }

  /** Everybody falls, and is pushed out of whatever they would fall into. */
  private push(): void {
    const { dolls } = this;
    for (const { p, old, v, n } of dolls) {
      old.set(p);
      for (let i = 0; i < n * 3; i += 3) {
        v[i + 1] -= CLAW.gravity * STEP;
        for (let k = 0; k < 3; k++) p[i + k] += clamp(v[i + k], FASTEST) * STEP;
      }
    }
    for (let turn = 0; turn < TURNS; turn++) {
      for (let a = 0; a < dolls.length; a++)
        for (let b = a + 1; b < dolls.length; b++) this.meet(dolls[a], dolls[b]);
      this.squeezed = 0;
      for (const doll of dolls) {
        this.touch(doll);
        this.contain(doll);
      }
      this.hang();
      for (const doll of dolls) {
        doll.gather(turn === 0 ? 3 : 1);
        doll.shape(0.92);
      }
    }
    for (const { p, old, v, n } of dolls) {
      let most = 0;
      for (let i = 0; i < n * 3; i++) most = Math.max(most, Math.abs(p[i] - old[i]));
      if (most < STILL) {
        p.set(old);
        v.fill(0);
      } else for (let i = 0; i < n * 3; i++) v[i] = ((p[i] - old[i]) / STEP) * 0.995;
    }
  }

  /** Two dolls push each other apart, and hold on to each other as they slide past. */
  private meet(a: Doll, b: Doll): void {
    const [cx, cy, cz] = [a.x - b.x, a.y - b.y, a.z - b.z];
    const far = a.spans + b.spans;
    if (cx * cx + cy * cy + cz * cz > far * far) return;
    for (let i = 0; i < a.n; i++) {
      const o = i * 3;
      for (let j = 0; j < b.n; j++) {
        const w = j * 3;
        const [dx, dy, dz] = [a.p[o] - b.p[w], a.p[o + 1] - b.p[w + 1], a.p[o + 2] - b.p[w + 2]];
        const r = a.r[i] + b.r[j];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= r * r || d2 < 1e-12) continue;
        const d = Math.sqrt(d2);
        const [nx, ny, nz] = [dx / d, dy / d, dz / d];
        const deepness = r - d;
        const share = b.m[j] / (a.m[i] + b.m[j]);
        const [pa, pb] = [deepness * share, deepness * (1 - share)];
        a.p[o] += nx * pa;
        a.p[o + 1] += ny * pa;
        a.p[o + 2] += nz * pa;
        b.p[w] -= nx * pb;
        b.p[w + 1] -= ny * pb;
        b.p[w + 2] -= nz * pb;
        let tx = a.p[o] - a.old[o] - b.p[w] + b.old[w];
        let ty = a.p[o + 1] - a.old[o + 1] - b.p[w + 1] + b.old[w + 1];
        let tz = a.p[o + 2] - a.old[o + 2] - b.p[w + 2] + b.old[w + 2];
        const along = tx * nx + ty * ny + tz * nz;
        [tx, ty, tz] = [tx - nx * along, ty - ny * along, tz - nz * along];
        const slip = Math.hypot(tx, ty, tz);
        if (slip < 1e-9) continue;
        const holds = Math.min(1, (CLOTH * deepness) / slip);
        for (const [q, at, s] of [
          [a.p, o, -share],
          [b.p, w, 1 - share],
        ] as const) {
          q[at] += tx * holds * s;
          q[at + 1] += ty * holds * s;
          q[at + 2] += tz * holds * s;
        }
      }
    }
  }

  /** The claw pushes a doll out of its way. */
  private touch(doll: Doll): void {
    const { steel } = this;
    const { p, old, r, n } = doll;
    const held = this.grips.some((grip) => grip.doll === doll);
    if (held || this.phase === "rest") return;
    for (let s = 0; s < steel.length; s += 7) {
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        const [dx, dy, dz] = [p[o] - steel[s], p[o + 1] - steel[s + 1], p[o + 2] - steel[s + 2]];
        const far = r[i] + steel[s + 3];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= far * far || d2 < 1e-12) continue;
        const d = Math.sqrt(d2);
        const deepness = far - d;
        this.squeezed += deepness;
        push(p, old, o, dx / d, dy / d, dz / d, Math.min(deepness, 0.03), STEEL, [
          steel[s] - steel[s + 4],
          steel[s + 1] - steel[s + 5],
          steel[s + 2] - steel[s + 6],
        ]);
      }
    }
  }

  /** The case: its glass, its floor, and the chute's rim. */
  private contain(doll: Doll): void {
    const { p, old, r, n } = doll;
    for (let i = 0; i < n; i++) {
      const o = i * 3;
      const from = r[i];
      if (p[o] < from - wide) push(p, old, o, 1, 0, 0, from - wide - p[o], FLOOR);
      if (p[o] > wide - from) push(p, old, o, -1, 0, 0, p[o] - wide + from, FLOOR);
      if (p[o + 2] < from - deep) push(p, old, o, 0, 0, 1, from - deep - p[o + 2], FLOOR);
      if (p[o + 2] > deep - from) push(p, old, o, 0, 0, -1, p[o + 2] - deep + from, FLOOR);
      const over = p[o] < HOLE.x && p[o + 2] > HOLE.z;
      if (!over && p[o + 1] < from) push(p, old, o, 0, 1, 0, from - p[o + 1], FLOOR);
      if (p[o + 1] - from > rim) continue;
      for (const w of WALLS) {
        const nx = Math.min(w.x1, Math.max(w.x0, p[o]));
        const ny = Math.min(rim, p[o + 1]);
        const nz = Math.min(w.z1, Math.max(w.z0, p[o + 2]));
        const [dx, dy, dz] = [p[o] - nx, p[o + 1] - ny, p[o + 2] - nz];
        const d = Math.hypot(dx, dy, dz);
        if (d >= from || d < 1e-9) continue;
        push(p, old, o, dx / d, dy / d, dz / d, from - d, 0.05);
      }
    }
  }

  /** Whoever is in the claw's grip hangs where it took hold of them. */
  private hang(): void {
    const { x, y, z } = this.hub;
    for (const { doll, balls, slid } of this.grips)
      for (const b of balls) {
        const o = b.k * 3;
        doll.p[o] += (x + b.x - doll.p[o]) * 0.5;
        doll.p[o + 1] += (y + b.y - slid - doll.p[o + 1]) * 0.5;
        doll.p[o + 2] += (z + b.z - doll.p[o + 2]) * 0.5;
      }
  }

  /** Whoever has fallen down the chute is out of the case: won, if somebody has paid. */
  private leave(): void {
    for (let k = this.dolls.length - 1; k >= 0; k--) {
      const doll = this.dolls[k];
      if (doll.y > -0.7) continue;
      this.dolls.splice(k, 1);
      if (!this.busy) continue;
      this.won.push(doll);
      this.news.push({ kind: "won", doll });
    }
  }
}
const JOINTS: number[] = [];
const NOWHERE = [0, 0, 0] as const;

/** Out along a direction, and less far along the thing pushed against (which may be moving itself). */
function push(
  p: Float64Array,
  old: Float64Array,
  o: number,
  nx: number,
  ny: number,
  nz: number,
  by: number,
  rough: number,
  moves: readonly number[] = NOWHERE,
): void {
  p[o] += nx * by;
  p[o + 1] += ny * by;
  p[o + 2] += nz * by;
  let tx = p[o] - old[o] - moves[0];
  let ty = p[o + 1] - old[o + 1] - moves[1];
  let tz = p[o + 2] - old[o + 2] - moves[2];
  const along = tx * nx + ty * ny + tz * nz;
  tx -= nx * along;
  ty -= ny * along;
  tz -= nz * along;
  const slip = Math.hypot(tx, ty, tz);
  if (slip < 1e-9) return;
  const holds = Math.min(1, (rough * by) / slip);
  p[o] -= tx * holds;
  p[o + 1] -= ty * holds;
  p[o + 2] -= tz * holds;
}

/** The kinds in the case on one day: some of every tier, drawn from whoever may be in it. */
export function stockOf(seed: number, may: readonly DollId[]): DollId[] {
  const rng = seededRng(seed);
  const out: DollId[] = [];
  for (const tier of [0, 1, 2, 3] as const) {
    const all = DOLLS.filter((doll) => doll.tier === tier && may.includes(doll.id)).map(({ id }) => id);
    for (let k = 0; k < STOCK[tier].kinds && all.length > 0; k++)
      out.push(...all.splice(Math.floor(rng() * all.length), 1));
  }
  return out;
}
