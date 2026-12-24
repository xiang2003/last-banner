import * as THREE from "three";
import { ENEMIES } from "../content/enemies";
import type { HeroId } from "../content/heroes";
import { BANNER_CLOTH } from "../content/legacy";
import { RIVAL, RIVAL_ICON, type Rival } from "../content/rivals";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Vendetta } from "../game/rival/Vendetta";
import { bannerTexture } from "./bannerCloth";
import { clothTexture } from "./LegacyView";
import { drawPixelArt } from "./markers";

const CLOTH_W = 0.66;
const CLOTH_H = 0.86;
const RED = 0xff3a2a;

/** How tall a model of his kind stands at its own size (m). */
function heightOf({ enemy }: Rival): number {
  const def = ENEMIES[enemy];
  if ("elite" in def && def.elite) return def.radius > 0.8 ? 3 : 2.1;
  return def.radius >= 0.55 ? 2.4 : 1.9;
}

const flat = (inner: number, parts: number, opacity: number) =>
  new THREE.Mesh(
    new THREE.RingGeometry(inner, 1, parts).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: RED,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

/**
 * What marks 宿敵 among the crowd: a strip of the fallen hero's banner on a pole at his back, a skull over
 * his head and a red ring about his feet; while he waits, the ring within which he takes up the fight.
 * He himself is one of the swarm and drawn with it. Reads `Vendetta` only (or the gallery's show of him).
 */
export class RivalView {
  readonly group = new THREE.Group();
  private readonly back = new THREE.Group();
  private readonly staff = new THREE.Group();
  private readonly cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly skull: THREE.Sprite;
  private readonly feet = flat(0.8, 28, 0.75);
  private readonly reach = flat(0.985, 72, 0.4);
  private readonly still: Float32Array;
  private readonly cloths = new Map<HeroId, THREE.Texture>();

  constructor(
    private readonly vendetta: Pick<Vendetta, "rival" | "phase" | "index">,
    private readonly swarm: EnemySwarm,
    /** What the one he struck down carries, if that was sewn in the camp. */
    private readonly sewn: (hero: HeroId) => string | null = () => null,
  ) {
    const wood = new THREE.MeshLambertMaterial({ color: 0x5a4028 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.5, 5), wood);
    pole.position.y = -0.7;
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, CLOTH_W + 0.12, 5), wood);
    bar.rotation.z = Math.PI / 2;
    const sheet = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 3, 5).translate(0, -CLOTH_H / 2, 0);
    this.still = Float32Array.from(sheet.attributes.position.array);
    this.cloth = new THREE.Mesh(
      sheet,
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 }),
    );
    this.cloth.position.z = -0.05;
    this.staff.add(pole, bar, this.cloth);
    this.staff.rotation.x = -0.14;
    this.back.add(this.staff);

    const icon = new THREE.CanvasTexture(drawPixelArt(RIVAL_ICON));
    icon.magFilter = icon.minFilter = THREE.NearestFilter;
    icon.colorSpace = THREE.SRGBColorSpace;
    this.skull = new THREE.Sprite(new THREE.SpriteMaterial({ map: icon, depthTest: false }));
    this.skull.scale.setScalar(0.95);
    this.skull.renderOrder = 3;
    this.feet.position.y = 0.04;
    this.reach.position.y = 0.03;
    this.reach.scale.setScalar(RIVAL.reach);
    this.group.add(this.back, this.skull, this.feet, this.reach);
    this.group.traverse((o) => (o.frustumCulled = false));
  }

  update(now: number): void {
    const { rival, phase, index: i } = this.vendetta;
    const seen = rival !== null && i >= 0 && this.swarm.isAlive(i);
    this.group.visible = seen;
    if (!seen) return;
    const { swarm } = this;
    const s = swarm.scale[i];
    const top = heightOf(rival) * s;
    const [x, z] = [swarm.x[i], swarm.z[i]];
    this.back.position.set(x, 0, z);
    this.back.rotation.y = swarm.yaw[i];
    this.staff.position.set(0, top + 0.35, -0.3 * s);
    this.skull.position.set(x, top + 1.1 + Math.sin(now * 3) * 0.08, z);
    this.feet.position.x = this.reach.position.x = x;
    this.feet.position.z = this.reach.position.z = z;
    this.feet.scale.setScalar(0.62 * s * (1 + 0.06 * Math.sin(now * 5)));
    this.reach.visible = phase === "waits";
    this.reach.material.opacity = 0.32 + 0.14 * Math.sin(now * 2.4);
    this.cloth.material.map = this.clothOf(rival.hero);
    this.wave(now);
  }

  private clothOf(hero: HeroId): THREE.Texture {
    const own = bannerTexture(this.sewn(hero), true);
    if (own) return own;
    let cloth = this.cloths.get(hero);
    if (!cloth) this.cloths.set(hero, (cloth = clothTexture(BANNER_CLOTH[hero], true)));
    return cloth;
  }

  /** It flaps the more, the farther down. */
  private wave(now: number): void {
    const { position } = this.cloth.geometry.attributes;
    for (let v = 0; v < position.count; v++) {
      const y = this.still[v * 3 + 1];
      const x = this.still[v * 3];
      position.setZ(v, -Math.abs(y) * 0.22 + Math.sin(now * 5 + y * 5 + x * 2) * 0.12 * Math.abs(y));
    }
    position.needsUpdate = true;
  }
}
