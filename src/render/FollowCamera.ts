import * as THREE from "three";

/**
 * Fixed-angle orthographic camera that eases toward a target. The camera itself is snapped to the
 * pixel grid so the static world does not shimmer as it scrolls; moving units stay sub-pixel.
 */
export class FollowCamera {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  private readonly focus = new THREE.Vector3();
  private readonly snapped = new THREE.Vector3();
  private readonly offset: THREE.Vector3;
  private readonly sinPitch: number;
  private unitsPerPixel = 0.05;
  private shakeX = 0;
  private shakeY = 0;

  constructor(
    private readonly viewHeight: number,
    pitchDeg: number,
    distance: number,
    private readonly followRate: number,
  ) {
    const pitch = THREE.MathUtils.degToRad(pitchDeg);
    this.sinPitch = Math.sin(pitch);
    this.offset = new THREE.Vector3(0, Math.sin(pitch) * distance, Math.cos(pitch) * distance);
  }

  setViewport(width: number, height: number): void {
    const halfH = this.viewHeight / 2;
    const halfW = (halfH * width) / height;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
    this.unitsPerPixel = this.viewHeight / height;
  }

  /** Jump straight to the target (on spawn or teleport). */
  snapTo(target: THREE.Vector3): void {
    this.focus.copy(target);
    this.apply();
  }

  /** Throw the picture by whole game pixels (right, down) on the next update. */
  setShake(pixelsX: number, pixelsY: number): void {
    this.shakeX = pixelsX;
    this.shakeY = pixelsY;
  }

  /** Game pixels per metre along the ground's screen-right axis. */
  get pixelsPerMeter(): number {
    return 1 / this.unitsPerPixel;
  }

  update(target: THREE.Vector3, dt: number): void {
    this.focus.lerp(target, 1 - Math.exp(-dt * this.followRate));
    this.apply();
  }

  private apply(): void {
    const upp = this.unitsPerPixel;
    // Screen-right is world +X; screen-up on the ground plane is world -Z scaled by sin(pitch).
    // Shake moves the camera by whole pixels, so the shaken picture stays on the pixel grid.
    const x = (Math.round(this.focus.x / upp) - this.shakeX) * upp;
    const screenUp = (Math.round((-this.focus.z * this.sinPitch) / upp) + this.shakeY) * upp;
    this.snapped.set(x, 0, -screenUp / this.sinPitch);
    this.camera.position.copy(this.snapped).add(this.offset);
    this.camera.lookAt(this.snapped);
  }
}
