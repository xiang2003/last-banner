import type { EnemyId } from "../content/enemies";
import { secretSites, type SecretDef } from "../content/secrets";
import { seededRng } from "../util/rng";

/** After a step the stones listen this long (s) before they cry again; after a wrong one, so long. */
const LISTEN = 7;
const HUSHED = 1.6;
/** A carried flame that has suffered in the cold is as strong as ever after so long by a fire, or in calm (s). */
const REKINDLES = 2.5;

/**
 * What happened to the stage's secret this frame, for the session to announce:
 * - step: a site lit (value = sites lit so far), or the channel woke (value = 0);
 * - fail: a sequence was lit out of order (value 1: lit sites went out; 0: nothing was lit), or a carried
 *   flame has gone out;
 * - keyDrop / key: the key fell where its keeper died / the hero picked it (or the thing to carry) up;
 * - sealed: the hero stands on a key site (or an empty home) without what it wants;
 * - cry: a stone cries like its animal (value = which site);
 * - solved: done (the session grants the boon).
 */
export type SecretEvent = "step" | "fail" | "keyDrop" | "key" | "sealed" | "cry" | "solved";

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
  /** A carried flame: how strong it still burns (1: as ever, 0: it goes out). */
  glow = 1;
  solved = false;
  /** Cries: the order they go in (sites), the one crying now (−1: none) and since when (s). */
  readonly order: number[] = [];
  crying = -1;
  cryAge = 0;
  /** How many cries there have been in this run. */
  cries = 0;
  private nextCry = 0;
  private hush = 0;
  /** Told of every step; set by the session. */
  onEvent?: (event: SecretEvent, x: number, z: number, value: number) => void;

  /** Switch to a stage's secret (none: this stage has none) and start it over; `seed` orders the cries. */
  use(def: SecretDef | undefined, seed = 0): void {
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
    this.glow = 1;
    this.solved = false;
    this.crying = -1;
    this.cries = this.cryAge = 0;
    this.keyX = this.keyZ = 0;
    this.nextCry = 0;
    this.hush = 0;
    this.order.length = 0;
    if (def?.puzzle.kind === "cries") this.shuffle(sites, seed);
    if (def?.puzzle.kind === "carry") {
      this.keyDropped = true;
      this.layDown(def.puzzle.from);
    }
  }

  /** What is to be carried lies where it belongs. */
  private layDown([x, z]: readonly [number, number]): void {
    this.hasKey = false;
    this.keyOnGround = true;
    this.keyX = x;
    this.keyZ = z;
    this.glow = 1;
  }

  /** The hero carries fire. */
  get torch(): boolean {
    const p = this.def?.puzzle;
    return this.hasKey && p?.kind === "carry" && p.flame !== undefined;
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

  /** `dt` seconds later, with the hero at (hx, hz); `cold`: out in a blizzard, with no fire near. */
  update(dt: number, hx: number, hz: number, cold = false): void {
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
      case "cries": {
        this.cry(p, dt, hx, hz);
        const k = p.sites.findIndex((site) => on(site, p.radius));
        const entered = k >= 0 && k !== this.inside;
        this.inside = k;
        if (!entered || this.lit[k]) break;
        const [x, z] = p.sites[k];
        const right = k === this.order[this.litCount];
        this.crying = -1;
        this.nextCry = 0;
        this.hush = right ? LISTEN : HUSHED;
        if (right) {
          this.lit[k] = true;
          this.emit("step", x, z, this.litCount);
          if (this.litCount === p.sites.length) this.solve(hx, hz);
        } else {
          const any = this.litCount > 0;
          this.lit.fill(false);
          this.emit("fail", x, z, any ? 1 : 0);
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
        } else if (this.hasKey && p.kind === "carry" && p.flame) {
          this.glow = Math.min(1, this.glow + (cold ? -dt / p.flame : dt / REKINDLES));
          if (this.glow <= 0) {
            this.layDown(p.from);
            this.emit("fail", hx, hz, 1);
          }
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

  /** The stones cry one after the other, as long as somebody is there to hear them. */
  private cry(p: Extract<SecretDef["puzzle"], { kind: "cries" }>, dt: number, hx: number, hz: number): void {
    const n = p.sites.length;
    const mx = p.sites.reduce((sum, [x]) => sum + x, 0) / n;
    const mz = p.sites.reduce((sum, [, z]) => sum + z, 0) / n;
    this.cryAge += dt;
    if (this.cryAge >= p.gap) this.crying = -1;
    if ((mx - hx) ** 2 + (mz - hz) ** 2 > p.hear * p.hear) {
      this.nextCry = 0;
      this.hush = Math.max(this.hush, 0.4);
      return;
    }
    this.hush -= dt;
    if (this.hush > 0) return;
    const k = this.order[this.nextCry];
    this.crying = k;
    this.cryAge = 0;
    this.nextCry = (this.nextCry + 1) % n;
    this.hush = this.nextCry === 0 ? p.gap + p.pause : p.gap;
    this.cries++;
    this.emit("cry", p.sites[k][0], p.sites[k][1], k);
  }

  private shuffle(n: number, seed: number): void {
    const rng = seededRng(seed);
    for (let k = 0; k < n; k++) {
      const at = Math.floor(rng() * (k + 1));
      this.order[k] = this.order[at];
      this.order[at] = k;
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
