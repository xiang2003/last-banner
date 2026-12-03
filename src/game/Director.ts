import { BALANCE, enemyHpAt, spawnRateAt } from "../content/balance";

/**
 * Decides when enemies appear. The spawn rate grows with time survived; fractional spawns carry
 * over between frames so the rate is exact at any frame rate. The swarm decides where.
 */
export class Director {
  private carry = 0;

  /**
   * Advance by `dt` at `elapsed` seconds into the run and call `spawn(hp)` for each enemy due,
   * never letting the living population exceed the cap.
   */
  update(dt: number, elapsed: number, alive: number, spawn: (hp: number) => void): void {
    this.carry += spawnRateAt(elapsed) * dt;
    const hp = enemyHpAt(elapsed);
    let room = BALANCE.spawn.maxAlive - alive;
    while (this.carry >= 1 && room > 0) {
      spawn(hp);
      this.carry -= 1;
      room--;
    }
    // At the cap, do not bank spawns for a burst later.
    if (room <= 0) this.carry = Math.min(this.carry, 1);
  }

  reset(): void {
    this.carry = 0;
  }
}
