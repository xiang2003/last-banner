import { DRUMS } from "../../content/rifts";
import { ANIM, type EnemySwarm, type Heading } from "../EnemySwarm";
import { chartOf, CORNERS, DRUM_SPOTS, waveTime, type Chart } from "./drumChart";
import { between, each, TAU, type RiftContext, type Spot, type World } from "./world";

/** What became of a note: still to come; the hero stands on it; struck; missed. */
export type Fate = "waits" | "holds" | "struck" | "missed";

/** One of the five: when it sounded last (seconds in there), and in how long a row (0: it played by itself). */
export interface Drum extends Spot {
  struckAt: number;
  row: number;
}

/** A boom on its way over the ground: from where, since when, how far it has come and will come (m). */
interface Wave extends Spot {
  since: number;
  far: number;
}

/** Legs that stand still move on at this share of their pace: at none at all they would lose their place. */
const STANDS = 0.02;

/**
 * 鼓陣: everything goes by the beat. The crowd stands still and hops a step on every one of them, all together;
 * five drums light up in turn, and whoever stands on the right one on the beat makes it boom, which throws the
 * crowd down. In a row the booms carry farther; a missed one ends the row, and the crowd takes two steps.
 */
export class Drums implements World {
  chart: Chart = { beats: [], notes: [], calls: [], strokes: 1 };
  /** What became of each note, in the chart's order, and which of them is to be played next (or is held now). */
  readonly fates: Fate[] = [];
  next = 0;
  readonly drums: Drum[] = [];
  readonly waves: Wave[] = [];
  /** The middle of the camp; seconds in there. */
  x = 0;
  z = 0;
  t = 0;
  /** All five drums stay in the picture, wherever the hero is. */
  readonly eye: Spot = { x: 0, z: 0 };
  /** Strokes in a row, the most of them, and how many in all. */
  row = 0;
  best = 0;
  struck = 0;
  /** Beats, half beats, bobs, hops and calls so far (the next one's place in the chart). */
  beat = 0;
  private half = 0;
  private bobs = 0;
  private hops = 0;
  private called = 0;
  private told = 0;
  private double = false;
  /** When the hero stood on each drum last (seconds in there). */
  private readonly stood = DRUM_SPOTS.map(() => -9);
  /** Notes the bot sleeps through. */
  private readonly dozes: boolean[] = [];
  /** How long two steps of each kind take as it is drawn (s), by its swarm kind. */
  private readonly strides = new Map<number, number>();

  start(c: RiftContext): void {
    this.x = c.hx;
    this.z = c.hz;
    this.t = c.t;
    Object.assign(this.eye, { x: this.x, z: this.z - DRUMS.north });
    this.chart = chartOf(Math.floor(c.rng() * 2 ** 32));
    for (const { x, z } of DRUM_SPOTS)
      this.drums.push({ x: this.x + x, z: this.z + z, struckAt: -9, row: 0 });
    for (const { blind } of this.chart.notes) {
      this.fates.push("waits");
      this.dozes.push(c.rng() > (blind ? DRUMS.recalls : DRUMS.sees));
    }
    for (const kind of c.crowd) this.strides.set(kind, c.swarm.lookOf(kind)?.walk.duration ?? 0);
    for (let k = 0; k < DRUMS.crowd; k++) this.put(c, between(c.rng, DRUMS.near, DRUMS.far));
  }

  update(c: RiftContext): void {
    const { t, cues } = c;
    this.t = t;
    for (let k = 0; k < this.drums.length; k++) {
      const { x, z } = this.drums[k];
      if (Math.hypot(c.hx - x, c.hz - z) <= DRUMS.wide) this.stood[k] = t;
    }
    this.judge(c);
    this.spread(c);
    const { beats, calls } = this.chart;
    // They bob, and from that they jump, to land on the beat. (In this order: the jump is the last word.)
    if (this.bobs < beats.length && t >= beats[this.bobs] - this.air(this.bobs) - DRUMS.bob)
      this.bob(c.swarm);
    if (this.hops < beats.length && t >= beats[this.hops] - this.air(this.hops)) this.hop(c, this.hops++);
    if (this.beat < beats.length && t >= beats[this.beat]) {
      if (this.rolling && this.beat < beats.length - 1) cues?.emit("drumRoll", this.x, this.z);
      cues?.emit("drumBeat", this.x, this.z, DRUMS.far, this.beat % 4);
      each(c.swarm, (i) => this.legs(c, i, this.beat % 2 ? 0 : 0.5, 0));
      this.beat++;
      // (Whom the last stroke of all has thrown down nobody replaces.)
      if (this.next < this.chart.notes.length) this.fill(c);
    }
    if (this.half < beats.length - 1 && t >= (beats[this.half] + beats[this.half + 1]) / 2) {
      cues?.emit("drumRim", this.x, this.z, 1, this.half % 4);
      this.half++;
    }
    if (this.called < calls.length && t >= calls[this.called].at) {
      const { drum } = calls[this.called++];
      const { x, z } = this.drums[drum];
      Object.assign(this.drums[drum], { struckAt: t, row: 0 });
      cues?.emit("drumTone", x, z, 1, drum);
      cues?.emit("drumCall", x, z, 1, this.called);
    }
  }

  /** The last five are being played. */
  get rolling(): boolean {
    const note = this.chart.notes[this.next];
    return note !== undefined && note.roll;
  }

  /** The drums are asking (1), or it is the hero's turn to answer (2); 0: neither. */
  get asks(): 0 | 1 | 2 {
    const { notes, calls } = this.chart;
    const note = notes[this.next];
    if (!note?.blind) return 0;
    return this.t < calls[0].at - 1 ? 0 : this.t < calls[3].at + 0.4 ? 1 : 2;
  }

  /** The next note: is it time, and does the hero stand there? (No two of them are ever open at once.) */
  private judge(c: RiftContext): void {
    const note = this.chart.notes[this.next];
    if (!note) return;
    const { t, cues } = c;
    const stood = this.stood[note.drum];
    if (this.fates[this.next] === "holds") {
      if (stood < t - DRUMS.late) this.miss(c);
      else if (t >= note.until) {
        this.settle("struck");
        this.boom(c, note.drum, false);
      }
    } else if (t < note.at) return;
    else if (stood >= note.at - DRUMS.early) {
      const holds = note.until > note.at;
      if (holds) this.fates[this.next] = "holds";
      else this.settle("struck");
      this.boom(c, note.drum, this.next === this.fates.length);
      const { x, z } = this.drums[note.drum];
      if (holds) cues?.emit("drumHold", x, z);
    } else if (t > note.at + DRUMS.late) this.miss(c);
  }

  /** So much for that note: on to the one after it. */
  private settle(fate: Fate): void {
    this.fates[this.next++] = fate;
  }

  /** Drum `k` sounds under the hero's feet; the last stroke of all is heard by everybody. */
  private boom(c: RiftContext, k: number, last: boolean): void {
    const { cues, score, t } = c;
    const drum = this.drums[k];
    this.row++;
    this.struck++;
    this.best = Math.max(this.best, this.row);
    drum.struckAt = t;
    drum.row = this.row;
    const far = last ? DRUMS.finale : DRUMS.booms[Math.min(DRUMS.booms.length, this.row) - 1];
    this.waves.push({ x: drum.x, z: drum.z, since: t, far });
    cues?.emit("drumTone", drum.x, drum.z, 1, k);
    cues?.emit("drumHit", drum.x, drum.z, far, this.row);
    if (this.row >= DRUMS.booms.length) cues?.emit("drumCheer", drum.x, drum.z, far, this.row);
    if (last) cues?.emit("drumEnd", drum.x, drum.z, far, this.row);
    // (In hundredths of all the strokes.)
    const share = Math.round((100 * this.struck) / this.chart.strokes);
    score(share - this.told);
    this.told = share;
  }

  private miss({ cues }: RiftContext): void {
    const { x, z } = this.drums[this.chart.notes[this.next].drum];
    this.settle("missed");
    this.row = 0;
    this.double = true;
    cues?.emit("drumMiss", x, z);
  }

  /** The booms run on over the ground, and whom they reach is thrown down. */
  private spread({ swarm, rng, t }: RiftContext): void {
    for (let w = this.waves.length - 1; w >= 0; w--) {
      const { x, z, since, far } = this.waves[w];
      // (As fast as the ring of light that is seen: quickly at first, then slower.)
      const reach = far * (1 - Math.max(0, 1 - (t - since) / waveTime(far)) ** 2.4);
      swarm.extraKnockback = DRUMS.throws;
      each(swarm, (i) => {
        if (Math.hypot(swarm.x[i] - x, swarm.z[i] - z) > reach) return;
        swarm.damage(i, 1e9, x, z);
        swarm.fling(i, between(rng, 0.3, 0.55));
      });
      swarm.extraKnockback = 0;
      if (reach >= far) this.waves.splice(w, 1);
    }
  }

  /** How long before beat `k` they leave the ground (s). */
  private air(k: number): number {
    const { beats } = this.chart;
    return k === 0 ? DRUMS.hop : Math.min(DRUMS.hop, 0.48 * (beats[k] - beats[k - 1]));
  }

  /**
   * A step, all of them the same: in, to the right, in, to the left; two at once after a miss. At the end of
   * every other round they stay where they are and shake their weapons instead.
   */
  private hop(c: RiftContext, beat: number): void {
    const { swarm } = c;
    const air = this.air(beat);
    const twice = this.double;
    const inward = twice || beat % 2 === 0;
    const step = DRUMS.step * (twice ? 2 : 1);
    const round = inward ? 0 : beat % 4 === 1 ? step : -step;
    const shakes = !twice && beat % 8 === 7;
    this.double = false;
    each(swarm, (i) => {
      const dx = this.x - swarm.x[i];
      const dz = this.z - swarm.z[i];
      const d = Math.hypot(dx, dz) || 1;
      const late = d > DRUMS.far;
      if (shakes && !late) {
        swarm.act(i, ANIM.attack, 2 * air);
        return;
      }
      // Whoever comes out of the dark hurries to the others.
      const go = late ? DRUMS.comes : inward ? step : 0;
      const x = swarm.x[i] + (dx * go - dz * round) / d;
      const z = swarm.z[i] + (dz * go + dx * round) / d;
      const free = this.free(x, z, c);
      swarm.toss(i, free ? x : swarm.x[i], free ? z : swarm.z[i], air, 0);
      this.legs(c, i, beat % 2 ? 0.5 : 0, air);
    });
  }

  /** The legs of `i` are `from` of the way through their two steps, and make one of them in `seconds` (0: none). */
  private legs({ swarm, now }: RiftContext, i: number, from: number, seconds: number): void {
    const stride = this.strides.get(swarm.kind[i]) ?? 0;
    if (stride === 0 || (seconds === 0 && swarm.anim[i] !== ANIM.walk)) return;
    swarm.walk(i);
    const pace = seconds > 0 ? stride / 2 / seconds : STANDS;
    swarm.animSpeed[i] = pace;
    swarm.animT0[i] = now - (from * stride) / pace;
  }

  /** Before they jump they rise and dip a little, on the spot. */
  private bob(swarm: EnemySwarm): void {
    this.bobs++;
    each(swarm, (i) => swarm.toss(i, swarm.x[i], swarm.z[i], DRUMS.bob, 0));
  }

  /** Whoever has fallen is replaced from the dark. */
  private fill(c: RiftContext): void {
    for (let k = Math.min(DRUMS.most, DRUMS.crowd - c.swarm.alive); k > 0; k--)
      this.put(c, between(c.rng, DRUMS.dark, DRUMS.dark + 1.5));
  }

  /** Nobody hops onto a drum or onto the hero, nor into a torch and whoever stands beside it. */
  private free(x: number, z: number, { hx, hz }: RiftContext): boolean {
    if (Math.hypot(x - hx, z - hz) < DRUMS.room) return false;
    for (const drum of this.drums) if (Math.hypot(x - drum.x, z - drum.z) < DRUMS.wide + 0.45) return false;
    for (const corner of CORNERS)
      if (Math.hypot(x - this.x - corner.x, z - this.z - corner.z) < DRUMS.corner) return false;
    return true;
  }

  private put({ swarm, rng, crowd }: RiftContext, r: number): void {
    const a = rng() * TAU;
    const kind = crowd[Math.floor(rng() * crowd.length)];
    swarm.spawnAt(this.x + Math.cos(a) * r, this.z + Math.sin(a) * r, 1, kind, this.x, this.z);
  }

  /** They stand and look at the hero: only the beat moves them. */
  heading(_: number, way: Heading): void {
    way.x *= 1e-3;
    way.z *= 1e-3;
  }

  tally(): string {
    return `連擊 ${this.row}`;
  }

  lure({ hx, hz }: RiftContext): Spot {
    const k = this.next;
    const note = this.chart.notes[k];
    if (!note) return { x: hx, z: hz };
    const drum = this.drums[note.drum];
    // (Now and then it dozes, and only wakes when the drum should have sounded.)
    return this.dozes[k] || Math.hypot(drum.x - hx, drum.z - hz) < 0.3 ? { x: hx, z: hz } : drum;
  }
}
