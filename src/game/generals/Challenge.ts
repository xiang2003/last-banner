import { ENEMIES, type EnemyId } from "../../content/enemies";
import { DUEL, GENERAL_IDS, generalName, STORY_GENERALS, type GeneralId } from "../../content/generals";
import type { Rng } from "../../util/rng";
import type { Cues } from "../cues";
import { ANIM, type EnemySwarm } from "../EnemySwarm";
import type { Hero } from "../Hero";
import { standOff } from "./standOff";
import type { Orders } from "../replay/orders";

/** What a challenge needs of the run; the session hands it over. */
export interface ChallengeHost {
  orders?: Orders;
  hero: Hero;
  swarm: EnemySwarm;
  cues?: Cues;
  /** Something else has the field: he waits until it is over. */
  busy(): boolean;
  /** He steps into the ring at (x, z), with a boss's ways and bar. His uid, or -1: there is no room. */
  send(id: GeneralId, x: number, z: number, hp: number): number;
  /** Beaten, he is on his knee and waits for the hero's answer. */
  kneels(): boolean;
  announce(text: string): void;
  /** What enemy `uid` has announced does not come down any more. */
  withdraw(uid: number): void;
}

/** How a duel ended: he is beaten, the time is up, or the hero has walked away. */
export type DuelEnd = "won" | "drawn" | "fled";

/**
 * 叫陣: once a run a mini-boss of another battlefield calls the hero out. The crowd steps back into a
 * ring and watches; beaten inside it, in time, he goes down on his knee (./Generals has the rest), and
 * the ring holds until the hero has given an answer. Whoever does not want the fight walks out of it.
 * Simulation only: render/ChallengeView draws it.
 */
export class Challenge {
  /** Whether anybody comes at all (the balance sim can play without it). */
  enabled = true;
  /** False while his model is still on its way: he waits for it. */
  ready = true;
  phase: "none" | "coming" | "fight" | "yield" = "none";
  /** Who comes this run. */
  id: GeneralId = GENERAL_IDS[0];
  /** The middle of the ring. */
  x = 0;
  z = 0;
  /** Seconds until he is there, then until the time is up. */
  left = 0;
  /** Seconds the hero has been outside the ring. */
  outFor = 0;
  /** How it went, once it is over. */
  end: DuelEnd | null = null;

  private uid = -1;
  private over = false;
  private cheerAt = 0;
  private cap = Infinity;
  private rng: Rng = Math.random;

  constructor(private readonly host: ChallengeHost) {}

  /** They are at it. */
  get rages(): boolean {
    return this.phase === "fight";
  }

  /** The ring is closed: everybody else stands round it and watches. */
  get closed(): boolean {
    return this.phase === "fight" || this.phase === "yield";
  }

  /** Is `uid` the one who came? */
  is(uid: number): boolean {
    return this.rages && uid === this.uid;
  }

  /** (x, z), or if that is outside the closed ring, the nearest place inside it. */
  within(p: { x: number; z: number }): { x: number; z: number } {
    const dx = p.x - this.x;
    const dz = p.z - this.z;
    const d = Math.hypot(dx, dz);
    const most = DUEL.radius - 1;
    if (!this.closed || d <= most) return p;
    return { x: this.x + (dx / d) * most, z: this.z + (dz / d) * most };
  }

  /** A new run on a field whose own mini-boss is `own`: one of the others will come (nobody, if it is `calm`). */
  reset(rng: Rng, own: EnemyId | undefined, calm = false): void {
    this.stop();
    this.rng = rng;
    this.over = calm;
    this.ready = true;
    this.end = null;
    // (On the story's battlefields only their own: the same run brings whom it always has.)
    const story = own === undefined || STORY_GENERALS.some((id) => id === own);
    const others = (story ? STORY_GENERALS : GENERAL_IDS).filter((id) => id !== own);
    this.id = others[Math.floor(rng() * others.length)];
  }

  /** Whether he can come yet (his model has arrived). */
  heed(ready: boolean): void {
    if (ready === this.ready) return;
    this.host.orders?.note("here", ready ? 1 : 0);
    this.ready = ready;
  }

  /** A step of the field, `elapsed` seconds into the run; `baseHp` is a common enemy's HP now. */
  update(dt: number, now: number, elapsed: number, baseHp: number): void {
    const { host } = this;
    if (this.phase === "none") {
      if (!this.enabled || this.over || elapsed < DUEL.at) return;
      if (elapsed > DUEL.latest) this.over = true;
      else if (this.ready && !host.busy()) this.call();
      return;
    }
    this.left -= dt;
    if (this.phase === "coming") {
      if (this.left <= 0) this.begin(baseHp);
      return;
    }
    const { swarm, hero } = host;
    const i = this.rages ? swarm.indexOf(this.uid) : -1;
    if (this.rages && (i < 0 || !swarm.isAlive(i))) {
      // Gone, and not by the hero's hand.
      this.stop();
      return;
    }
    this.hold(i, dt, now);
    const far = Math.hypot(hero.position.x - this.x, hero.position.z - this.z);
    const out = far > DUEL.radius + DUEL.edge;
    if (this.rages && out && this.outFor === 0) host.announce("回到圈內！離開就算認輸");
    this.outFor = out ? this.outFor + dt : 0;
    if (!this.rages) {
      if (!host.kneels() || this.outFor >= DUEL.out) this.open(now);
    } else if (this.outFor >= DUEL.out) this.leave(i, "fled", now);
    else if (this.left <= 0) this.leave(i, "drawn", now);
  }

  /** `id` has been waiting here (遠征): he calls the hero out now. */
  summon(id: GeneralId): void {
    if (!this.enabled) return;
    this.stop();
    this.id = id;
    this.end = null;
    this.call();
  }

  /** Whoever has `uid` has fallen. True when it was he: the duel is won. */
  fell(uid: number): boolean {
    if (!this.is(uid)) return false;
    this.phase = "yield";
    this.end = "won";
    this.uid = -1;
    this.outFor = 0;
    const { hero, cues } = this.host;
    hero.heal(hero.maxHp * DUEL.heal);
    cues?.emit("duelWon", hero.position.x, hero.position.z);
    return true;
  }

  /** It is off, at once. */
  stop(): void {
    if (this.closed) this.host.swarm.summonCap = this.cap;
    this.phase = "none";
    this.uid = -1;
    this.left = this.outFor = 0;
  }

  private call(): void {
    const { hero, cues, announce } = this.host;
    this.phase = "coming";
    this.left = DUEL.lead;
    announce(`${generalName(this.id)}前來叫陣！圈內單挑，${DUEL.seconds} 秒分勝負`);
    cues?.emit("duelCall", hero.position.x, hero.position.z, DUEL.radius, GENERAL_IDS.indexOf(this.id));
  }

  private begin(baseHp: number): void {
    const { hero, swarm, cues } = this.host;
    const { x, z } = hero.position;
    this.over = true;
    const hp = baseHp * ENEMIES[this.id].hpMul * DUEL.hp;
    this.uid = this.host.send(this.id, x, z - DUEL.from, hp);
    this.phase = "none";
    if (this.uid < 0) return;
    this.phase = "fight";
    this.x = x;
    this.z = z;
    this.left = DUEL.seconds;
    this.outFor = 0;
    // Nobody is called to his side: it is between the two of them.
    this.cap = swarm.summonCap;
    swarm.summonCap = 0;
    cues?.emit("duelBegin", x, z, DUEL.radius, GENERAL_IDS.indexOf(this.id));
  }

  /** Everybody but him stays out of the ring, stands at its edge and watches; he stays in it. */
  private hold(him: number, dt: number, now: number): void {
    const { swarm } = this.host;
    const { x, z } = this;
    let watcher = -1;
    let seen = 0;
    standOff(swarm, x, z, DUEL.radius, DUEL.drives * dt, (i, d, line) => {
      if (i === him) return false;
      if (d < line + 0.4) {
        swarm.root(i, now + 0.2);
        // (One of them, each as likely as the next.)
        if (this.rng() * ++seen < 1) watcher = i;
      }
      return true;
    });
    if (watcher >= 0 && now >= this.cheerAt) {
      this.cheerAt = now + DUEL.cheers;
      swarm.act(watcher, ANIM.attack);
    }
    if (him < 0) return;
    const most = DUEL.radius - swarm.kinds[swarm.kind[him]].radius;
    const dx = swarm.x[him] - x;
    const dz = swarm.z[him] - z;
    const d = Math.hypot(dx, dz);
    if (d <= most) return;
    swarm.x[him] = x + (dx / d) * most;
    swarm.z[him] = z + (dz / d) * most;
  }

  /** Unbeaten, he goes his way. */
  private leave(i: number, end: DuelEnd, now: number): void {
    const { swarm, announce, cues } = this.host;
    cues?.emit("duelLeave", swarm.x[i], swarm.z[i], 0, GENERAL_IDS.indexOf(this.id));
    this.host.withdraw(this.uid);
    swarm.dismiss(i);
    announce(
      end === "drawn"
        ? `時間到，${generalName(this.id)}收起兵器離去`
        : `你離開了圈子，${generalName(this.id)}揚長而去`,
    );
    this.end = end;
    this.open(now);
  }

  /** The ring opens; whoever pressed round it is thrown back once more. */
  private open(now: number): void {
    const { swarm, cues } = this.host;
    const { x, z } = this;
    const { reach, shove, root } = DUEL.opens;
    swarm.forEachAliveInRadius(x, z, DUEL.radius + reach, (i) => {
      swarm.shove(i, x, z, shove);
      swarm.root(i, now + root);
    });
    cues?.emit("duelEnd", x, z, DUEL.radius, this.end === "won" ? 1 : 0);
    this.stop();
  }
}
