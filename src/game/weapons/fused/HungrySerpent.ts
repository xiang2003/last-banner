import { FUSIONS } from "../../../content/fusions";
import type { Shot } from "../../../render/vfx/Shots";
import { biggest, densest, turnToward } from "../evolved/targeting";
import type { CombatContext, Weapon } from "../Weapon";

const S = FUSIONS.hungrySerpent.stats;
const COLOR = FUSIONS.hungrySerpent.color;
/** Room for its longest body, with every extra shot there is. */
const MOST = 40;
/** It looks round for a big one this often (s), this near the hero; beyond the leash it comes back (m). */
const LOOK_EVERY = 0.3;
const RANGE = 9;
const LEASH = 11;
/**
 * With no more than so many about, it snaps up one after the other. How much further (per metre) it goes for one
 * ahead than for one it has to turn round for, and who counts as in its mouth already (m).
 */
const FEW = 32;
const TURNS_FOR = 0.6;
const MOUTHFUL = 0.8;
/**
 * A crowd it takes in long passes: past the hero to the other side, this far off (m), each pass turned a little
 * (radians) against the last; it gives up a pass after so many seconds.
 */
const ACROSS = 4;
const VEER = 0.7;
const PASS = 1.6;
/** Near enough to its aim to look for the next (m). */
const THERE = 1;
/** Round a big one its coils climb (m), taking so long (s). */
const CLIMB = 1.7;
const CLIMBS_IN = 1.2;
/** How it winds as it goes: how far off its way (radians), how quickly (per second). */
const WINDS = 0.55;
const WIND_RATE = 7;
/** Seconds until it comes out of the ground. */
const HATCHES = 0.6;

/**
 * 貪食冥蛇 (毒霧瓶＋堅韌): the fumes gather into a serpent of bones that goes hunting by itself. Its bite and
 * the venom of its whole body kill; whatever it kills makes it a link longer. A big one it coils round. When it
 * has grown as long as it can, it sheds: from the tail to the neck one link after the other bursts, and it starts
 * over as a young one.
 */
export class HungrySerpent implements Weapon {
  readonly id = "poison" as const;
  readonly fusion = "hungrySerpent" as const;
  level = 5;
  /** Links now (the head is the first), and where they are. */
  length = 0;
  readonly x = new Float32Array(MOST);
  readonly z = new Float32Array(MOST);
  /** It is shedding its skin. */
  sheds = false;
  /** What it has swallowed toward the next link. */
  private fed = 0;
  private hatch = HATCHES;
  private heading = 0;
  private tx = 0;
  private tz = 0;
  /** The prey is a big one: it goes round it. */
  private coils = false;
  private look = 0;
  private pass = 0;
  /** How far its coils have climbed (0–1). */
  private climb = 0;
  private bite = 0;
  private tick = 0;
  private fuse = 0;
  private readonly stung = new Set<number>();
  private readonly links: (Shot | null)[] = [];

  update(dt: number, ctx: CombatContext): void {
    if (this.length === 0) {
      this.hatch -= dt;
      if (this.hatch <= 0) this.rise(ctx);
      return;
    }
    this.crawl(dt, ctx);
    this.bite -= dt;
    if (this.bite <= 0) this.bite += this.snap(ctx) ? S.biteEvery * ctx.cooldownMul : 0.05;
    this.tick -= dt;
    if (this.tick <= 0) {
      this.tick += S.tick;
      this.sting(ctx);
    }
    if (this.sheds) this.shed(dt, ctx);
    this.draw(ctx);
  }

  clear(ctx: Pick<CombatContext, "effects">): void {
    this.shorten(0, ctx);
    this.sheds = false;
    this.fed = 0;
    this.hatch = HATCHES;
  }

  /** The most links it can have now, and how many it starts with. */
  most(ctx: CombatContext): number {
    return Math.min(MOST, S.most + S.perShot * (ctx.extraShots ?? 0));
  }

  private rise(ctx: CombatContext): void {
    const { heroX, heroZ } = ctx;
    this.length = S.young;
    this.x.fill(heroX);
    this.z.fill(heroZ);
    this.look = this.pass = this.bite = this.climb = 0;
    this.tick = S.tick;
    ctx.cues?.emit("serpentRise", heroX, heroZ, 2);
  }

  /** The head goes after its prey, winding; the rest follows, link by link. */
  private crawl(dt: number, ctx: CombatContext): void {
    const { x, z } = this;
    this.look -= dt;
    this.pass -= dt;
    if (this.look <= 0) {
      this.look += LOOK_EVERY;
      this.hunt(ctx);
    }
    const dx = this.tx - x[0];
    const dz = this.tz - z[0];
    const d = Math.hypot(dx, dz);
    let to = Math.atan2(dz, dx);
    // Round a big one: the nearer, the more along its side.
    if (this.coils) to += (Math.PI / 2) * Math.max(0, Math.min(1.15, (S.coil + 1.2 - d) / 1.2));
    this.heading = turnToward(this.heading, to, S.turn * dt);
    const way = this.heading + (this.coils ? 0 : WINDS * Math.sin(ctx.now * WIND_RATE));
    const up = this.coils && d < S.coil * 2;
    this.climb = Math.max(0, Math.min(1, this.climb + (up ? dt : -dt) / CLIMBS_IN));
    x[0] += Math.cos(way) * S.speed * dt;
    z[0] += Math.sin(way) * S.speed * dt;
    for (let k = 1; k < this.length; k++) {
      const gx = x[k] - x[k - 1];
      const gz = z[k] - z[k - 1];
      const g = Math.hypot(gx, gz);
      if (g <= S.gap) continue;
      x[k] = x[k - 1] + (gx / g) * S.gap;
      z[k] = z[k - 1] + (gz / g) * S.gap;
    }
  }

  /**
   * Where to: round a big one if there is any; after the next of a few; through the thickest of a crowd, past the
   * hero to the other side.
   */
  private hunt(ctx: CombatContext): void {
    const { swarm, heroX, heroZ } = ctx;
    const { x, z } = this;
    const strays = Math.hypot(x[0] - heroX, z[0] - heroZ) > LEASH;
    let t = strays ? -1 : biggest(swarm, heroX, heroZ, RANGE);
    this.coils = t >= 0;
    if (!this.coils) t = this.next(ctx);
    if (t >= 0) this.pass = 0;
    else {
      const there = Math.hypot(this.tx - x[0], this.tz - z[0]) < THERE;
      if (!there && !strays && this.pass > 0) return;
      const away = Math.atan2(heroZ - z[0], heroX - x[0]) + VEER;
      this.pass = PASS;
      t = densest(swarm, heroX + Math.cos(away) * ACROSS, heroZ + Math.sin(away) * ACROSS, ACROSS);
      if (t < 0) t = densest(swarm, heroX, heroZ, RANGE);
    }
    this.tx = t < 0 ? heroX : swarm.x[t];
    this.tz = t < 0 ? heroZ : swarm.z[t];
  }

  /** The nearest of the few about the hero, those ahead first; -1 when there is nobody, or a crowd. */
  private next({ swarm, heroX, heroZ }: CombatContext): number {
    const x = this.x[0];
    const z = this.z[0];
    const fx = Math.cos(this.heading);
    const fz = Math.sin(this.heading);
    let best = -1;
    let least = Infinity;
    let n = 0;
    swarm.forEachAliveInRadius(heroX, heroZ, RANGE, (i) => {
      n++;
      const dx = swarm.x[i] - x;
      const dz = swarm.z[i] - z;
      const d = Math.hypot(dx, dz);
      const cost = d + TURNS_FOR * (d - dx * fx - dz * fz) + (d < MOUTHFUL ? RANGE : 0);
      if (cost >= least) return;
      least = cost;
      best = i;
    });
    return n > FEW ? -1 : best;
  }

  /** Its jaws close on whatever is before them. False: on nothing. */
  private snap(ctx: CombatContext): boolean {
    const { swarm } = ctx;
    const x = this.x[0] + Math.cos(this.heading) * 0.4;
    const z = this.z[0] + Math.sin(this.heading) * 0.4;
    let caught = 0;
    swarm.forEachAliveInRadius(x, z, S.jaws * ctx.areaMul, (i) => {
      caught++;
      const big = !swarm.common(i);
      if (swarm.damage(i, S.bite * (big ? S.eliteBite : 1), x, z)) this.feed(1, ctx);
      // From one too big to swallow it tears a piece.
      else if (big) this.feed(S.morsel, ctx);
    });
    if (caught > 0) ctx.cues?.emit("serpentBite", x, z, S.jaws * ctx.areaMul, this.heading);
    return caught > 0;
  }

  /** The venom on its body: once a tick for everyone who touches it, however many links they touch. */
  private sting(ctx: CombatContext): void {
    const { swarm } = ctx;
    const { stung } = this;
    stung.clear();
    for (let k = 1; k < this.length; k++)
      swarm.forEachAliveInRadius(this.x[k], this.z[k], S.reach * ctx.areaMul, (i) => {
        if (stung.has(swarm.uid[i])) return;
        stung.add(swarm.uid[i]);
        // (From where they stand: venom pushes nobody.)
        const share = swarm.common(i) ? 1 : S.eliteMul;
        if (swarm.damage(i, S.venom * share, swarm.x[i], swarm.z[i])) this.feed(1, ctx);
      });
  }

  private feed(share: number, ctx: CombatContext): void {
    if (this.sheds) return;
    this.fed += share;
    while (this.fed >= S.meals) {
      this.fed -= S.meals;
      if (this.length < this.most(ctx)) {
        const k = this.length++;
        this.x[k] = this.x[k - 1];
        this.z[k] = this.z[k - 1];
      }
    }
    if (this.length < this.most(ctx)) return;
    this.sheds = true;
    this.fed = 0;
    this.fuse = S.shedAfter;
    ctx.cues?.emit("serpentShed", this.x[0], this.z[0], 1, S.shedAfter);
  }

  /** From the tail on, one link after the other. */
  private shed(dt: number, ctx: CombatContext): void {
    const { swarm } = ctx;
    this.fuse -= dt;
    while (this.fuse <= 0 && this.length > S.young) {
      this.fuse += S.fuse;
      const k = this.length - 1;
      const x = this.x[k];
      const z = this.z[k];
      const radius = S.burstRadius * ctx.areaMul;
      swarm.forEachAliveInRadius(x, z, radius, (i) =>
        swarm.damage(i, S.burst * (swarm.common(i) ? 1 : S.eliteMul), x, z),
      );
      ctx.cues?.emit("serpentBurst", x, z, radius);
      this.shorten(k, ctx);
    }
    if (this.length <= S.young) this.sheds = false;
  }

  private shorten(to: number, { effects }: Pick<CombatContext, "effects">): void {
    for (let k = to; k < this.links.length; k++) {
      const link = this.links[k];
      if (link) effects?.releaseShot(link);
      this.links[k] = null;
    }
    this.length = Math.min(this.length, to);
  }

  /** Its bones: each turned toward the one before it, smaller toward the tail, arching out of the crowd. */
  private draw({ effects, now }: CombatContext): void {
    if (!effects) return;
    const { x, z, links, length } = this;
    for (let k = 0; k < length; k++) {
      links[k] ??= effects.acquireShot(k === 0 ? "serpentHead" : "serpentLink", COLOR);
      const link = links[k];
      if (!link) continue;
      const yaw =
        k === 0
          ? Math.atan2(-Math.cos(this.heading), -Math.sin(this.heading))
          : Math.atan2(x[k] - x[k - 1], z[k] - z[k - 1]);
      const along = k / S.most;
      // About to burst it swells.
      const swells = this.sheds ? 1 + 0.3 * Math.max(0, 1 - (length - 1 - k) / 4) : 1;
      const arch = (0.5 * Math.sin(now * 7 - k * 0.55) + 0.5) * 0.7 * (1 - this.climb);
      const coiled = this.climb * CLIMB * Math.max(0, 1 - k / S.young / 1.6);
      link.position.set(x[k], (k === 0 ? 0.95 : 0.6) + arch + coiled, z[k]);
      link.rotation.y = yaw;
      link.scale.setScalar((k === 0 ? 1.45 : 1.35 - 0.65 * along) * swells);
    }
  }
}
