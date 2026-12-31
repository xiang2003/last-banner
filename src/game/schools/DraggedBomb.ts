import { BOMB } from "../../content/schools";
import { armed, blow, Lately, type SchoolHost, type SchoolRule } from "./school";

/** The bomb on the rope. */
export interface Ball {
  x: number;
  z: number;
  /** How it moves (m/s), how far it has rolled (m), and how large it is by now. */
  vx: number;
  vz: number;
  rolled: number;
  r: number;
  /** Seconds until it goes off (Infinity: the fuse is not lit). */
  fuse: number;
  age: number;
}

/** It never flies faster than this, however sharp the turn (m/s). */
const FASTEST = 15;

/** 滾雷: she drags a bomb behind her that grows as it rolls, and goes off once it is large enough. */
export class DraggedBomb implements SchoolRule {
  ball: Ball | null = null;
  private due = 0.6;
  private readonly lately = new Lately(BOMB.again);

  constructor(private readonly host: SchoolHost) {}

  clear(): void {
    this.ball = null;
    this.due = BOMB.next;
  }

  update(dt: number): void {
    const { host } = this;
    host.meter.tick("trait", "sapper", dt);
    this.due -= dt;
    if (!this.ball && this.due <= 0) this.tie();
    const { ball } = this;
    if (!ball) return;
    ball.age += dt;
    ball.fuse -= dt;
    if (ball.fuse <= 0) return this.blast(ball);
    this.roll(ball, dt);
    this.crush(ball);
    if (ball.rolled < BOMB.rolls || ball.fuse !== Infinity) return;
    ball.fuse = BOMB.fuse;
    host.cues?.emit("bombLit", ball.x, ball.z, BOMB.blast.radius);
  }

  private tie(): void {
    const { hero, cues } = this.host;
    const yaw = hero.object.rotation.y;
    // (Behind her: the way she looks is −sin, −cos.)
    const [x, z] = [hero.position.x + Math.sin(yaw), hero.position.z + Math.cos(yaw)];
    this.ball = { x, z, vx: 0, vz: 0, rolled: 0, r: BOMB.from, fuse: Infinity, age: 0 };
    cues?.emit("bombTied", x, z);
  }

  /** It rolls on by itself, more and more slowly, and where the rope ends it is pulled round. */
  private roll(ball: Ball, dt: number): void {
    const { position } = this.host.hero;
    const { x, z } = ball;
    const keeps = BOMB.keeps ** dt;
    let nx = x + ball.vx * keeps * dt;
    let nz = z + ball.vz * keeps * dt;
    const [dx, dz] = [nx - position.x, nz - position.z];
    const d = Math.hypot(dx, dz);
    if (d > BOMB.rope) {
      nx = position.x + (dx / d) * BOMB.rope;
      nz = position.z + (dz / d) * BOMB.rope;
    }
    const gone = Math.hypot(nx - x, nz - z);
    const slowed = Math.min(1, (FASTEST * dt) / (gone || 1));
    ball.vx = ((nx - x) / dt) * slowed;
    ball.vz = ((nz - z) / dt) * slowed;
    ball.x = nx;
    ball.z = nz;
    // (Taken along to another place it has not rolled there.)
    ball.rolled += Math.min(gone, FASTEST * dt);
    ball.r = BOMB.from + (BOMB.to - BOMB.from) * Math.min(1, ball.rolled / BOMB.rolls);
  }

  private crush(ball: Ball): void {
    const { host, lately } = this;
    const { swarm } = host;
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed < BOMB.least) return;
    const [small, large] = BOMB.damage;
    const grown = (ball.r - BOMB.from) / (BOMB.to - BOMB.from);
    const each =
      (small + (large - small) * grown) *
      Math.min(1.8, Math.max(0.7, speed / 5)) *
      armed(BOMB.perWeaponLevel, host.arms());
    const now = host.now();
    swarm.forEachAliveInRadius(ball.x, ball.z, ball.r + 0.5, (i) => {
      if (!lately.hit(swarm.uid[i], now)) return;
      host.cues?.emit("bombCrushes", swarm.x[i], swarm.z[i], ball.r, Math.atan2(ball.vz, ball.vx));
      swarm.shove(i, ball.x - ball.vx * 0.05, ball.z - ball.vz * 0.05, BOMB.shove);
      blow(host, "sapper", i, each, BOMB.big);
    });
  }

  private blast({ x, z }: Ball): void {
    const { host } = this;
    const { radius, damage, shove } = BOMB.blast;
    const each = damage * armed(BOMB.perWeaponLevel, host.arms());
    this.ball = null;
    this.due = BOMB.next;
    host.swarm.forEachAliveInRadius(x, z, radius, (i) => {
      host.swarm.shove(i, x, z, shove);
      blow(host, "sapper", i, each, BOMB.big);
    });
    host.cues?.emit("bombBlast", x, z, radius);
  }
}
