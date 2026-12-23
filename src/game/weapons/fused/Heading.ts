/** Which way the hero has been walking, from where it stands each frame (weapons are not told). */
export class Heading {
  /** Radians. */
  angle = 0;
  private x = NaN;
  private z = NaN;

  update(dt: number, x: number, z: number): void {
    const dx = x - this.x;
    const dz = z - this.z;
    this.x = x;
    this.z = z;
    // A metre a second at least: a hero shoved about by the crowd is not walking.
    if (Math.hypot(dx, dz) > dt) this.angle = Math.atan2(dz, dx);
  }

  clear(): void {
    this.x = this.z = NaN;
    this.angle = 0;
  }
}
