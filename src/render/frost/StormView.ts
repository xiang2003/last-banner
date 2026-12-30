import * as THREE from "three";
import type { Blizzard } from "../../game/frost/Blizzard";
import { seededRng } from "../../util/rng";
import { MoteCloud, type Motes } from "../motes";
import { flat, joined } from "./shapes";
import { DRIFT_SIDE, paintDrift } from "./stormPaint";

/** How far the snow over the ground is drawn round the hero (m): past every screen's corners. */
const REACH = 25;
/**
 * How thickly it lies at so many metres from the hero: little where the fight is, so that nobody and no
 * mark on the ground is ever lost in it.
 */
const THICK: readonly (readonly [metres: number, alpha: number])[] = [
  [0, 0.16],
  [3, 0.2],
  [6.5, 0.5],
  [10, 1],
  [REACH, 1],
];
/** The sheets of snow that run over the ground: side of a tile (m), speed (m/s), how much each covers. */
const SHEETS = [
  { metres: 8, speed: 9, cover: 0.62 },
  { metres: 13, speed: 15, cover: 0.42 },
] as const;
/** How strongly it blows as the wind rises, and while it is here; how fast that changes (per second). */
const RISING = 0.4;
const TURNS = 1.1;

/** Snow in the air, only at the edges of the picture. */
const FLYING = 130;
const FLIES = { speed: 15, falls: -1.6 } as const;

/** A flat disc round the hero, ever thicker outward; its texture in metres. */
function disc(): THREE.BufferGeometry {
  const rings: THREE.BufferGeometry[] = [];
  for (let k = 0; k + 1 < THICK.length; k++) {
    const [[from, thin], [to, thick]] = [THICK[k], THICK[k + 1]];
    const ring = flat(new THREE.RingGeometry(from, to, 36)).toNonIndexed();
    const at = ring.getAttribute("position");
    const uv = ring.getAttribute("uv");
    const rgba = new Float32Array(at.count * 4).fill(1);
    for (let j = 0; j < at.count; j++) {
      uv.setXY(j, at.getX(j), at.getZ(j));
      const share = (Math.hypot(at.getX(j), at.getZ(j)) - from) / (to - from);
      rgba[j * 4 + 3] = thin + (thick - thin) * Math.max(0, Math.min(1, share));
    }
    rings.push(ring.setAttribute("color", new THREE.BufferAttribute(rgba, 4)));
  }
  return joined(rings);
}

/**
 * A blizzard: sheets of snow that race over the ground along the wind, and flakes flying past at the edges
 * of the picture. Reads `Blizzard` only.
 */
export class StormView {
  readonly group = new THREE.Group();
  /** How hard it blows now (0–1), with how much of a gust on top (0–1). */
  blows = 0;
  gust = 0;
  private readonly sheets: { mesh: THREE.Mesh; material: THREE.MeshBasicMaterial; ran: number }[] = [];
  private readonly air = new MoteCloud(FLYING, 5.1);
  private readonly flakes: Motes & { deep: number } = {
    color: 0xf4faff,
    size: 2,
    streak: 8,
    share: 1,
    rise: FLIES.falls,
    drift: 0,
    deep: 0,
    cover: 0.55,
    clear: 5.5,
  };

  constructor(private readonly blizzard: Blizzard) {
    const data = paintDrift(seededRng(4711));
    const shape = disc();
    for (const [k, { metres }] of SHEETS.entries()) {
      const map = new THREE.DataTexture(new Uint8Array(data.buffer), DRIFT_SIDE, DRIFT_SIDE);
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.magFilter = map.minFilter = THREE.NearestFilter;
      map.repeat.setScalar(1 / metres);
      map.needsUpdate = true;
      const material = new THREE.MeshBasicMaterial({
        map,
        vertexColors: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(shape, material);
      mesh.frustumCulled = false;
      mesh.position.y = 0.02 + k * 0.004;
      // Over the marks our own side leaves, under every warning of the enemy's.
      mesh.renderOrder = 0.7 + k * 0.05;
      this.sheets.push({ mesh, material, ran: 0 });
      this.group.add(mesh);
    }
    this.group.add(this.air.points);
  }

  /** `dt` seconds later, with the hero at (hx, hz). */
  update(dt: number, hx: number, hz: number): void {
    const { blizzard } = this;
    const { phase, wind } = blizzard;
    const aim = phase === "blowing" ? 1 : phase === "coming" ? RISING : 0;
    this.blows += Math.max(-TURNS * dt, Math.min(TURNS * dt, aim - this.blows));
    this.group.visible = this.blows > 0;
    if (this.blows <= 0) return;
    this.gust = phase === "blowing" ? Math.max(0, 1 - blizzard.sinceGust / 0.6) : 0;
    const dx = Math.cos(wind);
    const dz = Math.sin(wind);
    const pace = 0.45 + 0.55 * this.blows + 0.5 * this.gust;
    for (let k = 0; k < SHEETS.length; k++) {
      const sheet = this.sheets[k];
      const { metres, speed, cover } = SHEETS[k];
      sheet.ran += speed * pace * dt;
      sheet.mesh.position.x = hx;
      sheet.mesh.position.z = hz;
      sheet.mesh.rotation.y = -wind;
      sheet.material.opacity = cover * this.blows * (0.8 + 0.2 * this.gust);
      // The pattern runs over the ground, whoever walks on it.
      const { offset } = sheet.material.map!;
      offset.x = ((hx * dx + hz * dz - sheet.ran) / metres) % 1;
      offset.y = ((hz * dx - hx * dz) / metres) % 1;
    }
    this.flakes.drift = FLIES.speed * dx * pace;
    this.flakes.deep = FLIES.speed * dz * pace;
    this.air.draw(this.flakes, this.blows, dt, hx, hz);
  }
}
