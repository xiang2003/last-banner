import type { EnemyId } from "../content/enemies";
import { secretSites, type SecretDef } from "../content/secrets";

/**
 * What happened to the stage's secret this frame, for the session to announce:
 * - step: a site lit (value = sites lit so far), or the channel woke (value = 0);
 * - fail: a sequence was lit out of order (value 1: lit sites went out; 0: nothing was lit);
 * - keyDrop / key: the key fell where its keeper died / the hero picked it (or the thing to carry) up;
 * - sealed: the hero stands on a key site (or an empty home) without what it wants;
 * - solved: done (the session grants the boon).
 */
export type SecretEvent = "step" | "fail" | "keyDrop" | "key" | "sealed" | "solved";

/**
 * The stage's secret puzzle (content/secrets.ts) during a run: which sites are lit, how far the
 * channel has filled, where the key lies. Simulation only (render/SecretView draws it); it draws no
 * random numbers, so a run that never goes near it plays out exactly the same.
 */
export class Secrets {
  def: SecretDef | null = null;
  /** Per site: lit (altars and sequences). */
  readonly lit: boolean[] = [];
  /** Altars: seconds the hero has stood on each site. */
  private readonly hold: number[] = [];
  /** Sequences: the site the hero stood on last frame (−1: none), so a site lights on entering. */
  private inside = -1;
  /** Channel: 0..1. */
  progress = 0;
  /**
   * Key: whether its keeper has dropped it yet, whether it lies on the ground, where. A thing to
   * carry uses the same fields: it lies there from the start.
   */
  keyDropped = false;
  keyOnGround = false;
  keyX = 0;
  keyZ = 0;
  hasKey = false;
  solved = false;
  /** Told of every step; set by the session. */
  onEvent?: (event: SecretEvent, x: number, z: number, value: number) => void;

  /** Switch to a stage's secret (none: this stage has none) and start it over. */
  use(def: SecretDef | undefined): void {
    this.def = def ?? null;
    const sites = def ? secretSites(def).length : 0;
    this.lit.length = sites;
    this.lit.fill(false);
    this.hold.length = sites;
    this.hold.fill(0);
    this.inside = -1;
    this.progress = 0;
    this.keyDropped = false;
    this.keyOnGround = false;
    this.hasKey = false;
    this.solved = false;
    if (def?.puzzle.kind === "carry") {
      this.keyDropped = true;
      this.keyOnGround = true;
      [this.keyX, this.keyZ] = def.puzzle.from;
    }
  }

  /** Sites lit so far. */
  get litCount(): number {
    let n = 0;
    for (const on of this.lit) if (on) n++;
    return n;
  }

  /** An enemy fell at (x, z): the first of a key's keeper drops it there. */
  enemyDied(enemy: EnemyId, x: number, z: number): void {
    const p = this.def?.puzzle;
    if (!p || p.kind !== "key" || this.keyDropped || this.solved || enemy !== p.dropFrom) return;
    this.keyDropped = true;
    this.keyOnGround = true;
    this.keyX = x;
    this.keyZ = z;
    this.emit("keyDrop", x, z, 0);
  }

  update(dt: number, hx: number, hz: number): void {
    const def = this.def;
    if (!def || this.solved) return;
    const p = def.puzzle;
    const on = (s: readonly [number, number], r: number) => (s[0] - hx) ** 2 + (s[1] - hz) ** 2 <= r * r;
    switch (p.kind) {
      case "altars": {
        p.sites.forEach((site, k) => {
          if (this.lit[k]) return;
          this.hold[k] = on(site, p.radius) ? this.hold[k] + dt : 0;
          if (this.hold[k] < p.hold) return;
          this.lit[k] = true;
          this.emit("step", site[0], site[1], this.litCount);
        });
        if (this.litCount === p.sites.length) this.solve(hx, hz);
        break;
      }
      case "sequence": {
        const k = p.sites.findIndex((site) => on(site, p.radius));
        const entered = k >= 0 && k !== this.inside;
        this.inside = k;
        if (!entered || this.lit[k]) break;
        const [x, z] = p.sites[k];
        if (k === this.litCount) {
          this.lit[k] = true;
          this.emit("step", x, z, this.litCount);
          if (this.litCount === p.sites.length) this.solve(hx, hz);
        } else if (this.litCount > 0) {
          this.lit.fill(false);
          this.emit("fail", x, z, 1);
        } else {
          // Nothing lit yet: the wrong first step only sputters.
          this.emit("fail", x, z, 0);
        }
        break;
      }
      case "channel": {
        const step = dt / p.seconds;
        if (on(p.site, p.radius)) {
          if (this.progress === 0) this.emit("step", p.site[0], p.site[1], 0);
          this.progress = Math.min(1, this.progress + step);
          if (this.progress >= 1) this.solve(hx, hz);
        } else {
          this.progress = Math.max(0, this.progress - step * p.drain);
        }
        break;
      }
      case "key":
      case "carry": {
        if (this.keyOnGround && (this.keyX - hx) ** 2 + (this.keyZ - hz) ** 2 <= p.pickup * p.pickup) {
          this.keyOnGround = false;
          this.hasKey = true;
          this.emit("key", hx, hz, 0);
        }
        const goal = p.kind === "key" ? p.site : p.home;
        const here = on(goal, p.radius) ? 0 : -1;
        const entered = here === 0 && this.inside !== 0;
        this.inside = here;
        if (here !== 0) break;
        if (this.hasKey) this.solve(hx, hz);
        else if (entered) this.emit("sealed", goal[0], goal[1], 0);
        break;
      }
    }
  }

  private solve(hx: number, hz: number): void {
    this.solved = true;
    this.hasKey = false;
    this.lit.fill(true);
    this.progress = 1;
    this.emit("solved", hx, hz, 0);
  }

  private emit(event: SecretEvent, x: number, z: number, value: number): void {
    this.onEvent?.(event, x, z, value);
  }
}
