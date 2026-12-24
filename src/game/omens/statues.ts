import { STATUES } from "../../content/omens";
import { blow, common, type Omen, type OmenContext } from "./Omen";

/**
 * 木頭人, the children's game with the heavens as "it": an eye counts to three, now fast, now slow,
 * while the enemies rush; then it opens. The whole field stands as if carved. Those of the crowd who
 * cannot hold still are struck by lightning, and so is a hero who takes a step. Whoever stands still
 * is under its protection: nobody and nothing harms the hero then.
 */
export class Statues implements Omen {
  readonly id = "statues";
  pace = 1;
  /** Beats counted so far (0–3); at three the eye opens. */
  count = 0;
  /** Seconds the eye has been open (below 0: it is shut). */
  seen = -1;
  /** Seconds since the last beat or, the eye open, since it opened. */
  since = 0;
  private wait = 0.6;
  private beat = 0;
  private next = 0;
  private caught = false;
  private readonly near = new Int32Array(STATUES.among);

  /** The eye is open: nobody may move. */
  get looks(): boolean {
    return this.seen >= 0;
  }

  update(c: OmenContext): void {
    const { swarm, dt } = c;
    this.since += dt;
    if (this.looks) this.look(c);
    else {
      this.wait -= dt;
      if (this.wait <= 0) this.tell(c);
    }
    // Under the eye they stop at once; when it shuts they take a moment to believe it.
    this.pace = this.looks ? STATUES.still : Math.min(this.count > 0 ? STATUES.rush : 1, this.pace + dt * 4);
    swarm.meek = this.looks;
    const lag = dt * (1 - this.pace);
    for (let i = 0; i < swarm.count; i++) if (common(c, i) && swarm.isAlive(i)) swarm.animT0[i] += lag;
  }

  lift(c: OmenContext): void {
    c.swarm.meek = false;
  }

  /** One, two, three; and then the eye opens. */
  private tell(c: OmenContext): void {
    const [quick, slow] = STATUES.beat;
    // Each count has a beat of its own: nobody knows how long it will be.
    if (this.count === 0) this.beat = quick + (slow - quick) * c.rng();
    this.since = 0;
    if (this.count < 3) {
      c.cues?.emit("omenCount", c.hx, c.hz, 0, this.count);
      this.count++;
      this.wait = this.beat;
      return;
    }
    this.seen = 0;
    this.next = STATUES.grace;
    this.caught = false;
    c.cues?.emit("omenLook", c.hx, c.hz);
  }

  private look(c: OmenContext): void {
    const { hero } = c;
    this.seen += c.dt;
    if (c.moving && !this.caught && this.seen >= STATUES.grace) {
      this.caught = true;
      hero.bare();
      hero.takeDamage(STATUES.hurt, c.now);
      c.cues?.emit("omenCaught", c.hx, c.hz, 1);
    } else if (!this.caught) hero.spare(c.now + 0.05);
    while (this.seen >= this.next && this.next < STATUES.open - 0.1) {
      this.next += STATUES.every;
      this.judge(c);
    }
    if (this.seen < STATUES.open) return;
    this.seen = -1;
    this.count = 0;
    this.since = 0;
    this.wait = STATUES.shut;
  }

  /** Somebody near by could not hold still. */
  private judge(c: OmenContext): void {
    const { swarm } = c;
    const { near } = this;
    const n = swarm.nearestAlive(c.hx, c.hz, STATUES.among, STATUES.sight, near);
    if (n === 0) return;
    const i = near[Math.floor(c.rng() * n)];
    const [x, z] = [swarm.x[i], swarm.z[i]];
    if (blow(c, this.id, i, STATUES.damage * c.baseHp, x, z + 0.1))
      c.gems.drop(x, z, STATUES.worth + STATUES.worthPerMinute * c.minutes);
    c.cues?.emit("omenJudged", x, z, 0.9);
  }
}
