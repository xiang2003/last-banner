import { BALANCE } from "../../content/balance";
import { countText, DREAM, RIFT, RIFT_IDS, RIFTS, type RiftDef, type RiftId } from "../../content/rifts";
import type { Effects } from "../../render/Effects";
import { defaultRng, seededRng, shuffled, type Rng } from "../../util/rng";
import type { Army, GiantBody } from "../army/Army";
import { putFieldAside, type Field } from "../aside";
import type { Cues } from "../cues";
import type { Heading } from "../EnemySwarm";
import type { Hazards } from "../Hazards";
import type { Hero } from "../Hero";
import type { Panorama, RiftContext, Spot, World } from "./world";
import { createWorld, Dream } from "./worlds";
import type { Orders } from "../replay/orders";

/** none: the air is whole; open: it stands on the field; inside: the hero is in the other world. */
export type RiftPhase = "none" | "open" | "inside";

/** What became of one visit. */
export interface RiftRecord {
  id: RiftId;
  score: number;
  stars: number;
}

export interface RiftHost extends Field {
  orders?: Orders;
  hazards: Hazards;
  hero: Hero;
  army: Army;
  effects?: Effects;
  cues?: Cues;
  time: { value: number };
  /** Drop whatever the hero's weapons have in flight. */
  stillWeapons(): void;
  announce(text: string): void;
  /** Nothing else is going on that a rift would tear apart. */
  quiet(): boolean;
  /** The hero is on its own feet: nobody rides in, and no giant fits through. */
  onFoot(): boolean;
  /** Seconds until the next boss comes (Infinity: none will). */
  bossIn(): number;
  /** The common enemies met so far and the battlefield's master, by their swarm kind. */
  crowd(): readonly number[];
  master(): number;
}

/**
 * 異界裂縫: once a run a rift stands open beside the hero for a while. Stepping in is an offer without a
 * menu, like 降將: the battlefield is put aside, the army waits, and for half a minute the hero is in
 * a world with rules of its own (./worlds). How well it does there decides what lies at the rift's
 * foot when it comes back. Simulation only; render/RiftView draws it.
 */
export class Rift {
  phase: RiftPhase = "none";
  /** Where it leads. */
  id: RiftId = "lilliput";
  /** Where on the field it stands, and until when (shared clock). */
  x = 0;
  z = 0;
  openedAt = 0;
  closesAt = 0;
  /** Inside: seconds since the hero stepped in, what it has done, and the stars for it. */
  clock = 0;
  score = 0;
  stars = 0;
  world: World | null = null;
  /** 心火 stolen from the battlefield's master in his dream. */
  private flames = 0;
  /** This run's visits. */
  readonly past: RiftRecord[] = [];
  /** Off: none opens (the simulations' baseline). */
  enabled = true;
  /** Set by main: whether what stands in that world can be drawn by now. */
  ready: (id: RiftId) => boolean = () => true;
  /** Called when the hero goes in or comes out (the views change the scene). */
  onMove?: () => void;

  /** When the next one opens (the run's time; Infinity: none does). */
  private nextAt: number = RIFT.at;
  private endless = false;
  private calm = false;
  private rng: Rng = defaultRng;
  private bag: RiftId[] = [];
  private told = false;
  /** Lays the battlefield out again. */
  private field: ((seconds: number) => void) | null = null;
  private leftAt = 0;
  private readonly c: RiftContext;
  /** Where the army waits: at the rift, out of sight. */
  private readonly camp: GiantBody & Spot = { x: 0, z: 0, radius: 0.1, lift: 0 };
  private readonly heading = (i: number, way: Heading) => this.world?.heading?.(i, way);

  constructor(private readonly host: RiftHost) {
    const { swarm, hazards, hero, cues } = host;
    this.c = {
      swarm,
      hazards,
      hero,
      cues,
      rng: () => this.rng(),
      dt: 0,
      now: 0,
      t: 0,
      hx: 0,
      hz: 0,
      crowd: [],
      master: 0,
      score: (n) => this.count(n),
      wake: () => (this.clock = RIFT.seconds),
    };
  }

  get inside(): boolean {
    return this.phase === "inside";
  }

  get def(): RiftDef {
    return RIFTS[this.id];
  }

  /** Where the picture's middle rests in there (null: it goes along with the hero). */
  get sight(): Spot | null {
    return (this.inside && this.world?.eye) || null;
  }

  /** Whether the camera has drawn back there to show more than usual. */
  get panorama(): Panorama | null {
    return (this.inside && this.world?.panorama) || null;
  }

  /** Seconds left in there. */
  get left(): number {
    return Math.max(0, RIFT.seconds - (this.world?.epilogue ?? 0) - this.clock);
  }

  /** What the battlefield's master has left of his life when he comes: 王的夢境 takes some of it. */
  get weakened(): number {
    return 1 - Math.min(DREAM.most, this.flames * DREAM.weakens);
  }

  /** How much longer it stands open, 0–1. */
  get waits(): number {
    return Math.max(0, (this.closesAt - this.host.time.value) / RIFT.waits);
  }

  /** A new run: the air is whole (and stays so in a `calm` one). */
  reset(seed: number, endless: boolean, calm = false): void {
    this.rng = seededRng(seed);
    this.endless = endless;
    this.calm = calm;
    this.lift();
    this.phase = "none";
    this.world = null;
    this.field = null;
    this.flames = 0;
    this.past.length = 0;
    this.bag = [];
    this.nextAt = RIFT.at + (this.rng() * 2 - 1) * RIFT.jitter;
    this.onMove?.();
  }

  /** How wide the hero is in there (m). */
  get body(): number {
    return this.world?.body ?? RIFT.body;
  }

  /** The hero's button is pressed in there. */
  press(): void {
    if (!this.inside) return;
    this.host.orders?.note("press");
    this.world?.press?.();
  }

  /** Where a player in there would run now (null: to where they stand thickest). */
  lure(): Spot | null {
    return this.world?.lure(this.c) ?? null;
  }

  /** A step, before anybody asks where the hero is: it may be somewhere else afterwards. */
  step(dt: number, now: number, elapsed: number): void {
    const { x, z } = this.host.hero.position;
    if (this.inside) this.live(dt, now, x, z);
    else this.watch(now, elapsed, x, z);
  }

  /** On the field: is it time, has it waited long enough, has the hero walked into it? */
  private watch(now: number, elapsed: number, hx: number, hz: number): void {
    const { host } = this;
    if (this.phase === "open") {
      const near = Math.hypot(hx - this.x, hz - this.z) < RIFT.mouth;
      if (near && host.onFoot()) this.enter(now);
      else if (now >= this.closesAt) this.close();
      else if (near && !this.told) {
        this.told = true;
        host.announce("裂縫只容得下你一個人走進去");
      }
      return;
    }
    if (!this.enabled || this.calm || elapsed < this.nextAt) return;
    const late = elapsed > this.nextAt + RIFT.patience || host.bossIn() < RIFT.clear + RIFT.waits;
    if (!late && !host.quiet()) return;
    this.nextAt = this.endless ? elapsed + RIFT.every : Infinity;
    if (!late) this.open(now, hx, hz);
  }

  /** In the other world, in place of everything that goes on on the field. */
  private live(dt: number, now: number, hx: number, hz: number): void {
    const { c, world, host } = this;
    host.swarm.heading = world?.heading && this.heading;
    this.clock += dt;
    c.dt = dt;
    c.now = now;
    c.t = this.clock - RIFT.overture;
    c.hx = hx;
    c.hz = hz;
    world?.update(c);
    if (this.clock >= RIFT.seconds) this.leave();
  }

  /** Back at once with what there is: the run is being given up in there. */
  quit(): void {
    if (this.inside) this.leave(false);
  }

  /** Tear it open now, leading to `id` (tests, the gallery, the console). */
  summon(id: RiftId): void {
    const { hero, time } = this.host;
    if (this.phase !== "none") return;
    this.bag.unshift(id);
    this.open(time.value, hero.position.x, hero.position.z);
  }

  /** Every world once before one comes again, and none that cannot be drawn yet. */
  private draw(): RiftId {
    if (this.bag.length === 0) this.bag = shuffled(RIFT_IDS, this.rng);
    const k = this.bag.findIndex((id) => this.ready(id));
    return this.bag.splice(Math.max(0, k), 1)[0];
  }

  private open(now: number, hx: number, hz: number): void {
    const { host } = this;
    this.id = this.draw();
    this.phase = "open";
    this.told = false;
    // Up the screen, to one side: in sight, and not on top of the fight.
    const a = -Math.PI / 2 + (this.rng() < 0.5 ? -1 : 1) * (0.5 + this.rng() * 0.4);
    this.x = hx + Math.cos(a) * RIFT.away;
    this.z = hz + Math.sin(a) * RIFT.away;
    this.openedAt = now;
    this.closesAt = now + RIFT.waits;
    host.cues?.emit("riftOpen", this.x, this.z, 1, RIFT_IDS.indexOf(this.id));
    host.announce("異界裂縫！那一頭是另一個世界，走進去看看");
  }

  /** Whether it was gone through or not: it closes now. */
  shut(): void {
    if (this.phase === "open") this.close();
  }

  private close(): void {
    this.phase = "none";
    this.host.cues?.emit("riftClose", this.x, this.z);
  }

  /** Step through: the field stands still, and nobody comes along. */
  private enter(now: number): void {
    const { host, c } = this;
    const { hero, army, hazards, effects, cues } = host;
    this.phase = "inside";
    this.clock = this.score = this.stars = 0;
    this.leftAt = now;
    this.field = putFieldAside(host, () => this.rng());
    hazards.clear();
    host.stillWeapons();
    hero.extinguish();
    this.camp.x = this.x;
    this.camp.z = this.z;
    army.gather(this.camp, false);
    effects?.clear();
    hero.position.x = RIFT.place.x;
    hero.position.z = RIFT.place.z;
    c.crowd = host.crowd();
    c.master = host.master();
    c.now = now;
    c.t = -RIFT.overture;
    c.hx = hero.position.x;
    c.hz = hero.position.z;
    this.world = createWorld(this.id);
    this.world.start(c);
    this.onMove?.();
    cues?.emit("riftEnter", hero.position.x, hero.position.z, 1, RIFT_IDS.indexOf(this.id));
  }

  private count(n: number): void {
    if (n <= 0 || this.clock < RIFT.overture) return;
    this.score += n;
    const { marks } = this.def;
    while (this.stars < marks.length && this.score >= marks[this.stars]) {
      this.stars++;
      const { x, z } = this.host.hero.position;
      this.host.cues?.emit("riftStar", x, z, 1, this.stars);
    }
  }

  /** What it changed in the crowd is as before. */
  private lift(): void {
    const { swarm } = this.host;
    swarm.girth = 1;
    swarm.inked = false;
    if (this.phase === "inside") swarm.heading = undefined;
  }

  /** Thrown out at the rift's foot; the field goes on where it was, and what was won lies there. */
  private leave(aloud = true): void {
    const { host, id, score, stars, world } = this;
    const { hero, swarm, army, hazards, effects, time, cues } = host;
    this.lift();
    this.phase = "none";
    hazards.clear();
    host.stillWeapons();
    this.field?.(time.value - this.leftAt);
    this.field = null;
    if (world instanceof Dream) this.flames += world.stolen;
    this.world = null;
    this.past.push({ id, score, stars });
    hero.position.x = this.x;
    hero.position.z = this.z + 1;
    hero.extinguish();
    const { x, z } = hero.position;
    army.release(x, z, false);
    effects?.clear();
    for (let i = 0; i < swarm.count; i++)
      if (Math.hypot(swarm.x[i] - x, swarm.z[i] - z) < RIFT.room) swarm.shove(i, x, z, RIFT.push);
    this.reward();
    this.onMove?.();
    cues?.emit("riftLeave", x, z, 1, stars);
    // (Whoever gives up the run reads it in the record.)
    if (!aloud) return;
    const won = stars > 0 ? "★".repeat(stars) : "沒有星";
    const weak = this.weakened < 1 ? `　他少了 ${Math.round(100 * (1 - this.weakened))}% 生命` : "";
    host.announce(`${RIFTS[id].name}：${countText(id, score)}　${won}${id === "dream" ? weak : ""}`);
  }

  /** ★ a chest, ★★ and a general's star, ★★★ and another chest; gems for whoever tried. */
  private reward(): void {
    const { x, z, stars } = this;
    const { gems, chests, relics } = this.host;
    const n = RIFT.gems + RIFT.gemsPerStar * stars;
    for (let k = 0; k < n; k++) {
      const a = k * 2.4;
      const r = 0.7 + 0.5 * Math.sqrt(k);
      gems.drop(x + Math.cos(a) * r, z + Math.sin(a) * r, RIFT.gemWorth * BALANCE.xp.gemValue);
    }
    if (stars > 0) chests.drop(x - 1.6, z - 0.4);
    if (stars > 1) relics.drop("generalStar", x, z - 1.8);
    if (stars > 2) chests.drop(x + 1.6, z - 0.4);
  }
}
