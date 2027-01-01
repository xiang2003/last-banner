import { ENEMY_INDEX } from "../../../content/enemies";
import { DUELS } from "../../../content/tales";
import { turnToward, yawToward } from "../../angles";
import { ANIM, MODE } from "../../EnemySwarm";
import { mix, type Spot, type Story, type TaleContext } from "../story";

/** comes: on his way in; round: he goes round one; line: he has drawn his line; flash: he crosses it;
 * ring: he strikes all round himself; open: his guard is down; falls: it is decided; rest: the next comes. */
export type DuelPhase = "comes" | "round" | "line" | "flash" | "ring" | "open" | "falls" | "rest";

const { foes, field, far } = DUELS;
/** How fast they walk round one (m/s), and how long a fall takes (s). */
const WALKS = 4.2;
const FALL = 0.9;
/** A ring stands so long before it is struck (s). */
const RING_WARN = 0.62;

/** 一閃: seven masters, one blow each. Nobody is hurt by merely being touched: only the lines cut. */
export class Duels implements Story {
  readonly tame = true;
  phase: DuelPhase = "rest";
  /** Which of them it is, where he stands and which way he looks, and since when he does what he does. */
  foe = 0;
  x = 0;
  z = -field;
  yaw = 0;
  since = 0;
  /** The line he has drawn. */
  fromX = 0;
  fromZ = 0;
  toX = 0;
  toZ = 0;
  wounds = 0;
  score = 0;
  /** His number in the swarm (0: nobody stands there, or it is oneself). */
  uid = 0;
  private drawn = 0;
  private side = 1;
  private clock = 0;
  private grace = 0;

  /** Every wound costs a medal; whoever falls short of the seventh has none. */
  get medals(): number {
    return this.score >= foes.length ? Math.max(1, DUELS.wounds - this.wounds) : 0;
  }

  get tally(): string {
    return `第 ${Math.min(foes.length, this.foe + 1)} 人　${"♥".repeat(DUELS.wounds - this.wounds)}`;
  }

  /** How far this one is among the seven (0–1). */
  private get u(): number {
    return this.foe / (foes.length - 1);
  }

  /** Seconds he has been at it. */
  get age(): number {
    return this.clock - this.since;
  }

  /** The seventh looks like the hero. */
  get mirrored(): boolean {
    return foes[this.foe] === "reflection";
  }

  start(): void {
    this.turn("rest");
  }

  private turn(phase: DuelPhase): void {
    this.phase = phase;
    this.since = this.clock;
  }

  step(c: TaleContext): void {
    if (c.t < 0) return;
    this.clock += c.dt;
    const { age } = this;
    switch (this.phase) {
      case "rest":
        if (age >= DUELS.rest) this.call(c);
        break;
      case "comes":
      case "round":
        this.walk(c);
        if (this.phase === "round" && age >= mix(DUELS.circles, this.u)) this.draw(c);
        break;
      case "line":
        if (age >= mix(DUELS.warn, this.u) * (this.drawn > 1 ? 0.72 : 1)) this.cross(c);
        break;
      case "flash":
        this.rush(c);
        break;
      case "ring":
        if (age >= RING_WARN) {
          if (Math.hypot(c.hx - this.x, c.hz - this.z) < DUELS.ring) this.wound(c);
          c.cues?.emit("duelFlash", this.x, this.z, 1, 0);
          this.open(c);
        }
        break;
      case "open":
        if (Math.hypot(c.hx - this.x, c.hz - this.z) < DUELS.reach) this.cut(c);
        else if (age >= mix(DUELS.open, this.u)) this.turn("round");
        break;
      case "falls":
        if (age >= FALL) this.next(c);
        break;
    }
    this.place(c);
  }

  /** The next of them steps into the field, across from the hero. */
  private call(c: TaleContext): void {
    const a = Math.atan2(c.hz, c.hx) + Math.PI + (c.rng() - 0.5);
    this.x = Math.cos(a) * (field + 2);
    this.z = Math.sin(a) * (field + 2);
    this.yaw = yawToward(c.hx - this.x, c.hz - this.z);
    this.side = c.rng() < 0.5 ? 1 : -1;
    this.drawn = 0;
    this.uid = 0;
    if (!this.mirrored) {
      const i = c.swarm.spawnAt(this.x, this.z, 1e6, ENEMY_INDEX[foes[this.foe]], c.hx, c.hz);
      if (i >= 0) {
        this.uid = c.swarm.uid[i];
        c.swarm.invulnerable[i] = 1;
      }
    }
    this.turn("comes");
    c.say(this.mirrored ? "最後一個人，和你一模一樣" : `第 ${this.foe + 1} 人`);
  }

  /** To the distance at which they go round one, and round. */
  private walk(c: TaleContext): void {
    const dx = this.x - c.hx;
    const dz = this.z - c.hz;
    const d = Math.hypot(dx, dz) || 1;
    const out = Math.max(-1, Math.min(1, (far - d) / 1.5));
    const pace = WALKS * (1 + 0.5 * this.u) * c.dt;
    this.x += ((dx / d) * out - (dz / d) * this.side * (1 - Math.abs(out))) * pace;
    this.z += ((dz / d) * out + (dx / d) * this.side * (1 - Math.abs(out))) * pace;
    this.hold();
    this.look(c, 9);
    if (this.phase === "comes" && Math.abs(d - far) < 1.6) this.turn("round");
  }

  private hold(): void {
    const r = Math.hypot(this.x, this.z);
    if (r <= field + 2) return;
    this.x *= (field + 2) / r;
    this.z *= (field + 2) / r;
    this.side = -this.side;
  }

  private look(c: TaleContext, rate: number): void {
    const to = yawToward(c.hx - this.x, c.hz - this.z);
    this.yaw = turnToward(this.yaw, to, 1 - Math.exp(-c.dt * rate));
  }

  /** His line, through where the hero is now. */
  private draw(c: TaleContext): void {
    const dx = c.hx - this.x;
    const dz = c.hz - this.z;
    const d = Math.hypot(dx, dz) || 1;
    this.fromX = this.x;
    this.fromZ = this.z;
    // (Not out of the field: he wants to stand on it afterwards.)
    let long: number = DUELS.length;
    while (long > 4 && Math.hypot(this.x + (dx / d) * long, this.z + (dz / d) * long) > field + 1.5)
      long -= 0.5;
    this.toX = this.x + (dx / d) * long;
    this.toZ = this.z + (dz / d) * long;
    this.yaw = yawToward(dx, dz);
    this.drawn++;
    const warn = mix(DUELS.warn, this.u) * (this.drawn > 1 ? 0.72 : 1);
    c.hazards.warning(c.now, warn, {
      shape: "line",
      x: this.x,
      z: this.z,
      dirX: dx / d,
      dirZ: dz / d,
      length: long,
      width: DUELS.width / 2,
    });
    c.cues?.emit("duelLine", this.x, this.z, this.yaw, warn);
    this.turn("line");
  }

  /** Whoever stands on it when he comes is cut. */
  private cross(c: TaleContext): void {
    const dx = this.toX - this.fromX;
    const dz = this.toZ - this.fromZ;
    const long = Math.hypot(dx, dz) || 1;
    const along = ((c.hx - this.fromX) * dx + (c.hz - this.fromZ) * dz) / long;
    const beside = Math.abs((c.hx - this.fromX) * dz - (c.hz - this.fromZ) * dx) / long;
    if (along > -0.3 && along < long + 0.3 && beside < DUELS.width / 2 + 0.25) this.wound(c);
    c.cues?.emit("duelFlash", (this.fromX + this.toX) / 2, (this.fromZ + this.toZ) / 2, this.yaw, long);
    this.turn("flash");
  }

  private rush(c: TaleContext): void {
    const k = Math.min(1, this.age / DUELS.flash);
    this.x = this.fromX + (this.toX - this.fromX) * k;
    this.z = this.fromZ + (this.toZ - this.fromZ) * k;
    if (k < 1) return;
    if (this.drawn < DUELS.lines[this.foe]) this.draw(c);
    else if (DUELS.rings[this.foe]) {
      c.hazards.warning(c.now, RING_WARN, { shape: "circle", x: this.x, z: this.z, radius: DUELS.ring });
      this.turn("ring");
    } else this.open(c);
  }

  private open(c: TaleContext): void {
    this.drawn = 0;
    this.turn("open");
    c.cues?.emit("duelOpen", this.x, this.z, 0, mix(DUELS.open, this.u));
  }

  private cut(c: TaleContext): void {
    const { swarm } = c;
    c.cues?.emit("duelCut", this.x, this.z, yawToward(this.x - c.hx, this.z - c.hz), this.foe);
    const i = this.uid ? swarm.indexOf(this.uid) : -1;
    if (i >= 0) {
      swarm.invulnerable[i] = 0;
      swarm.damage(i, 1e9, c.hx, c.hz);
    }
    this.score++;
    this.turn("falls");
  }

  private next(c: TaleContext): void {
    this.uid = 0;
    if (this.score >= foes.length) {
      c.end(true);
      return;
    }
    this.foe++;
    this.turn("rest");
  }

  private wound(c: TaleContext): void {
    if (this.clock < this.grace) return;
    this.grace = this.clock + 0.8;
    this.wounds++;
    c.cues?.emit("duelWound", c.hx, c.hz, 0, this.wounds);
    c.hero.takeDamage(c.hero.maxHp * 0.01, c.now);
    if (this.wounds >= DUELS.wounds) c.end(false);
  }

  /** His body follows. */
  private place({ swarm }: TaleContext): void {
    const i = this.uid ? swarm.indexOf(this.uid) : -1;
    if (i < 0 || !swarm.isAlive(i)) return;
    swarm.mode[i] = MODE.hold;
    swarm.moveTo(i, this.x, this.z);
    swarm.yaw[i] = this.yaw;
    const acts = this.phase === "line" || this.phase === "flash" || this.phase === "ring";
    if (acts && swarm.anim[i] !== ANIM.attack) swarm.act(i, ANIM.attack, mix(DUELS.warn, this.u));
    else if (!acts && swarm.anim[i] === ANIM.attack) swarm.walk(i);
  }

  confine({ hero }: TaleContext): void {
    const { position } = hero;
    const r = Math.hypot(position.x, position.z);
    if (r <= field) return;
    position.x *= field / r;
    position.z *= field / r;
  }

  late(c: TaleContext): void {
    c.end(false);
  }

  /** Off his line, and then at him. */
  lure(c: TaleContext): Spot | null {
    if (this.phase === "open") return this;
    if (this.phase === "ring") {
      const d = Math.hypot(c.hx - this.x, c.hz - this.z) || 1;
      const k = (DUELS.ring + 0.5) / d;
      return d > DUELS.ring + 0.3
        ? null
        : { x: this.x + (c.hx - this.x) * k, z: this.z + (c.hz - this.z) * k };
    }
    if (this.phase !== "line") return { x: 0, z: 0 };
    const dx = this.toX - this.fromX;
    const dz = this.toZ - this.fromZ;
    const long = Math.hypot(dx, dz) || 1;
    const side = Math.sign((c.hx - this.fromX) * dz - (c.hz - this.fromZ) * dx) || 1;
    const inward = { x: c.hx + (dz / long) * side * 3, z: c.hz - (dx / long) * side * 3 };
    return inward;
  }
}
