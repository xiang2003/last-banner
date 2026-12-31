import { DRAW } from "../../content/schools";
import type { MoveVector } from "../Input";
import { armed, blow, type SchoolHost, type SchoolRule } from "./school";

/** The rush under way: from where, which way, how far, and how long already. */
export interface Rush {
  x: number;
  z: number;
  dx: number;
  dz: number;
  far: number;
  since: number;
  notches: number;
}

/** 居合: strength gathers while he walks; when he stops with somebody before him, he is through them. */
export class DrawnSword implements SchoolRule {
  notches = 0;
  /** How far the next notch is (0–1). */
  charge = 0;
  rush: Rush | null = null;
  private wayX = 1;
  private wayZ = 0;
  /** How long ago he let go of the stick (s); Infinity: he has had his chance. */
  private let = Infinity;
  /** Whom this rush has cut, by their own number. */
  private readonly cut = new Set<number>();

  constructor(private readonly host: SchoolHost) {}

  /** Which way he would set out. */
  get way(): { x: number; z: number } {
    return { x: this.wayX, z: this.wayZ };
  }

  clear(): void {
    this.rush = null;
    this.let = Infinity;
  }

  fell(): void {
    this.charge += DRAW.kill / DRAW.every;
  }

  update(dt: number, move: MoveVector): void {
    const { host } = this;
    const { hero, cues } = host;
    host.meter.tick("trait", "blademaster", dt);
    if (this.rush) return this.run(this.rush, dt);
    if (this.notches < DRAW.most) {
      this.charge += dt / DRAW.every;
      if (this.charge >= 1) {
        this.charge = 0;
        this.notches++;
        cues?.emit("swordReady", hero.position.x, hero.position.z, 0, this.notches);
      }
    } else this.charge = 0;
    const length = Math.hypot(move.x, move.z);
    if (length > 0) {
      this.wayX = move.x / length;
      this.wayZ = move.z / length;
      this.let = 0;
      return;
    }
    this.let += dt;
    if (this.notches > 0 && this.let <= DRAW.waits && this.ahead()) this.draw();
  }

  /** Whether the rush would meet anybody. */
  private ahead(): boolean {
    const { swarm, hero } = this.host;
    const far = DRAW.far[this.notches - 1];
    for (let i = 0; i < swarm.count; i++)
      if (swarm.isAlive(i) && this.meets(i, hero.position.x, hero.position.z, far)) return true;
    return false;
  }

  /** Whether enemy `i` stands in the lane of this length that begins at (x, z). */
  private meets(i: number, x: number, z: number, far: number): boolean {
    const { swarm } = this.host;
    const [dx, dz] = [swarm.x[i] - x, swarm.z[i] - z];
    const along = dx * this.wayX + dz * this.wayZ;
    return along > -0.4 && along < far + 0.6 && Math.abs(dx * this.wayZ - dz * this.wayX) <= DRAW.half;
  }

  private draw(): void {
    const { hero, cues, now } = this.host;
    const { x, z } = hero.position;
    const { notches } = this;
    const far = DRAW.far[notches - 1];
    this.rush = { x, z, dx: this.wayX, dz: this.wayZ, far, since: 0, notches };
    this.notches = this.charge = 0;
    this.let = Infinity;
    this.cut.clear();
    hero.spare(now() + DRAW.seconds + DRAW.spares);
    cues?.emit("swordDrawn", x, z, far, Math.atan2(this.wayZ, this.wayX));
  }

  /** On through them: whoever he comes past is cut once. */
  private run(rush: Rush, dt: number): void {
    const { host, cut } = this;
    const { hero, swarm } = host;
    const step = Math.min(dt, DRAW.seconds - rush.since);
    const gone = (rush.far * step) / DRAW.seconds;
    const { x, z } = hero.position;
    const damage = DRAW.damage[rush.notches - 1] * armed(DRAW.perWeaponLevel, host.arms());
    for (let i = 0; i < swarm.count; i++) {
      if (!swarm.isAlive(i) || cut.has(swarm.uid[i]) || !this.meets(i, x, z, gone)) continue;
      cut.add(swarm.uid[i]);
      blow(host, "blademaster", i, damage, DRAW.big);
    }
    hero.position.x += rush.dx * gone;
    hero.position.z += rush.dz * gone;
    rush.since += step;
    if (rush.since < DRAW.seconds - 1e-6) return;
    this.rush = null;
    host.cues?.emit("swordSheathed", hero.position.x, hero.position.z, rush.notches, cut.size);
  }
}
