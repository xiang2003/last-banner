import { WAGER } from "../../../content/tales";
import { around, each, gap, mix, Tide, type Spot, type Story, type TaleContext } from "../story";

/** A round is on; or he may take what lies there, or leave it. */
export type WagerPhase = "round" | "plates";

/** How long one stands on a plate before it counts (s). */
const STANDS = 0.55;
const LINE = { warn: 0.85, width: 1.7, length: 30, damage: 9 } as const;

/** 再一把: what lies on the table doubles with every round one stands, and so does what comes. */
export class Wager implements Story {
  phase: WagerPhase = "round";
  /** Rounds won, what lies on the table, and what he has taken home. */
  rounds = 0;
  pot = 0;
  score = 0;
  /** The two plates, and how long he has stood on each: take it, or once more. */
  readonly plates: { x: number; z: number; stood: number }[] = [
    { x: 0, z: 0, stood: 0 },
    { x: 0, z: 0, stood: 0 },
  ];
  private clock = 0;
  private life = Infinity;
  private lineAt = 1.5;
  private tide = new Tide([WAGER.rate[0], WAGER.rate[0]], WAGER.most, []);

  get bar(): number {
    return Math.max(0, 1 - this.clock / (this.phase === "round" ? WAGER.round : WAGER.plates));
  }

  /** What it will be worth once this round is stood. */
  get next(): number {
    return this.rounds === 0 ? WAGER.first : this.pot * 2;
  }

  get tally(): string {
    return this.phase === "round" ? `第 ${this.rounds + 1} 把　${this.pot} 金` : `桌上 ${this.pot} 金`;
  }

  start(c: TaleContext): void {
    this.life = c.hero.maxHp;
  }

  step(c: TaleContext): void {
    if (c.t < 0) return;
    this.clock += c.dt;
    if (this.phase === "round") this.play(c);
    else this.choose(c);
    this.life = c.hero.hp;
  }

  private play(c: TaleContext): void {
    const { rounds } = this;
    this.tide.flow(
      c,
      () => around(c.rng, c.hx, c.hz, WAGER.from),
      1 + (WAGER.rate[1] * rounds) / WAGER.rate[0],
    );
    if (this.clock >= this.lineAt) this.breathe(c);
    // A wound is paid from the table.
    if (c.hero.hp < this.life - 0.5 && this.pot > 0) {
      const lost = Math.ceil(this.pot * WAGER.loses);
      this.pot -= lost;
      c.cues?.emit("wagerLoss", c.hx, c.hz, 0, lost);
    }
    if (this.clock < WAGER.round) return;
    this.pot = this.next;
    this.rounds++;
    c.hazards.clear();
    c.swarm.crumble(true);
    c.cues?.emit("wagerWon", c.hx, c.hz, 0, this.rounds);
    if (this.rounds >= WAGER.rounds) {
      c.say("莊家沒錢了！");
      this.take(c);
      return;
    }
    this.phase = "plates";
    this.clock = 0;
    c.hero.heal(c.hero.maxHp * 0.12);
    this.plates.forEach((plate, k) =>
      Object.assign(plate, { x: c.hx + (k ? 1 : -1) * WAGER.away, z: c.hz, stood: 0 }),
    );
    if (this.rounds === 1) c.say("站左邊收手，站右邊再一把");
    c.cues?.emit("wagerPlates", c.hx, c.hz);
  }

  /** The house breathes across the table, through where he stands; later on twice. */
  private breathe(c: TaleContext): void {
    const u = this.rounds / (WAGER.rounds - 1);
    this.lineAt = this.clock + mix(WAGER.lines, u);
    const first = c.rng() * Math.PI;
    for (let k = 0; k < (this.rounds >= 4 ? 2 : 1); k++) {
      const a = first + (k * Math.PI) / 2;
      const [dirX, dirZ] = [Math.cos(a), Math.sin(a)];
      c.hazards.strike(c.now, LINE.warn, LINE.damage, {
        shape: "line",
        x: c.hx - (dirX * LINE.length) / 2,
        z: c.hz - (dirZ * LINE.length) / 2,
        dirX,
        dirZ,
        length: LINE.length,
        width: LINE.width,
      });
    }
  }

  private choose(c: TaleContext): void {
    for (const plate of this.plates) {
      const on = gap(c.hx, c.hz, plate) < WAGER.near;
      plate.stood = on ? plate.stood + c.dt : 0;
    }
    if (this.plates[0].stood >= STANDS) {
      this.take(c);
      return;
    }
    if (this.plates[1].stood < STANDS && this.clock < WAGER.plates) return;
    this.phase = "round";
    this.clock = 0;
    this.lineAt = 1.2;
    this.tide = new Tide([WAGER.rate[0], WAGER.rate[0]], WAGER.most, this.rounds >= 3 ? [0] : []);
  }

  private take(c: TaleContext): void {
    this.score = this.pot;
    c.cues?.emit("wagerTaken", c.hx, c.hz, 0, this.pot);
    c.end(true);
  }

  /** What has not been taken by the end stays with the house, but for what lies there. */
  late(c: TaleContext): void {
    this.take(c);
  }

  lure(c: TaleContext): Spot | null {
    if (this.phase === "plates")
      return this.plates[this.rounds >= 6 || c.hero.hp < c.hero.maxHp * 0.3 ? 0 : 1];
    let [x, z, n] = [0, 0, 0];
    each(c.swarm, (i) => {
      const d = gap(c.swarm.x[i], c.swarm.z[i], { x: c.hx, z: c.hz });
      if (d > 7) return;
      x += (c.hx - c.swarm.x[i]) / (d * d + 0.1);
      z += (c.hz - c.swarm.z[i]) / (d * d + 0.1);
      n++;
    });
    return n > 0 ? { x: c.hx + x * 6, z: c.hz + z * 6 } : null;
  }
}
