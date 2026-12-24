import * as THREE from "three";
import { GEAR_SLOTS, gearDef, type GearSlot, type WornGear } from "../content/gear";
import { GEAR_ICONS } from "../content/gearIcons";
import type { Hero } from "../game/Hero";
import { groundRing } from "./groundLight";
import { bannerTexture } from "./bannerCloth";
import { BannerTrail } from "./BannerTrail";
import { drawPixelArt } from "./markers";

/** The light of each quality, as the camp shows it. */
const LIGHTS = [0xa59f90, 0x58a6ff, 0xc273ff, 0xffae3c] as const;
/** The banner: how high the top of its pole is, how far behind the hero it stands, how wide it is (m). */
const TOP = 2.5;
const BEHIND = -0.34;
const WIDE = 0.86;
/**
 * One sewn in the camp is larger and longer than the plain picture, and flies higher: over the head, or
 * lower where the hero stands under a title (m).
 */
const SEWN = { wide: 1.04, long: 1.4, up: 0.55, low: 0.2 } as const;
/** The charm is this large and goes round the hero this far off and this high (m), so fast (1/s). */
const CHARM = 0.5;
const ORBIT = 0.82;
const HANGS = 1.7;
const ROUND = 1.1;
/** The armour's light lies this far about the feet (m). */
const ABOUT = 0.72;

/** A piece at work shines: so much brighter and larger, up and down again so fast (shares; 1/s). */
const BRIGHTER = 0.9;
const LARGER = 0.35;
const SHINES = 9;

const PLAIN = new THREE.Color(0xffffff);
const PLAIN_TIP = 0xd8c890;

/** What was worn when, so that it is only put on when it changes. */
const keyOf = (worn: readonly WornGear[]) => worn.map(({ id, quality }) => `${id}${quality}`).join();

/**
 * 裝備 as others see it: the banner on a pole at the hero's back, its tip in the light of its quality, the
 * charm on its way round them, and the armour's light about their feet. It hangs on the hero, turns with
 * them and gets on a mount with them. A piece that is at work shines.
 */
export class GearView {
  readonly group = new THREE.Group();
  /** What comes loose of the sewn banner; it stays where it falls, so the scene has it, not the hero. */
  readonly trail = new BannerTrail();
  private readonly staff = new THREE.Group();
  private readonly cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly tip: THREE.Mesh<THREE.ConeGeometry, THREE.MeshBasicMaterial>;
  private readonly charm: THREE.Sprite;
  private readonly ring = groundRing(0.86, 0.5);
  private readonly pictures = new Map<string, THREE.Texture>();
  private readonly still: Float32Array;
  private key: string | null = null;
  /** What is worn in the banner's place, and the banner sewn in the camp (null: none). */
  private gear: WornGear | undefined;
  private sewn: string | null = null;
  private up: number = SEWN.up;
  private armored = false;
  private light = PLAIN;
  /** How brightly each piece shines (0-1), and when that was. */
  private readonly shine: Record<GearSlot, number> = { banner: 0, armor: 0, charm: 0 };
  private last = 0;

  constructor(private readonly hero: Pick<Hero, "object" | "seated">) {
    const wood = new THREE.MeshLambertMaterial({ color: 0x6a4a2c });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.5, 5), wood);
    pole.position.y = TOP - 0.75;
    this.tip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.16, 5), new THREE.MeshBasicMaterial());
    this.tip.position.y = TOP + 0.06;
    const sheet = new THREE.PlaneGeometry(WIDE, WIDE, 4, 4).translate(0, -WIDE / 2, 0);
    this.still = Float32Array.from(sheet.attributes.position.array);
    this.cloth = new THREE.Mesh(
      sheet,
      new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, alphaTest: 0.5 }),
    );
    this.cloth.position.set(0, TOP - 0.06, -0.05);
    this.staff.add(pole, this.tip, this.cloth);
    this.staff.position.z = BEHIND;
    // Leaning back a little, away from the hero's head.
    this.staff.rotation.x = -0.12;
    this.charm = new THREE.Sprite(new THREE.SpriteMaterial());
    this.ring.position.y = 0.035;
    this.group.add(this.staff, this.charm, this.ring);
    this.group.traverse((o) => (o.frustumCulled = false));
    hero.object.add(this.group);
    this.wear([]);
  }

  /** From now on the hero wears `worn` (at most one piece a slot). */
  wear(worn: readonly WornGear[]): void {
    const key = keyOf(worn);
    if (key === this.key) return;
    this.key = key;
    const inSlot = (slot: GearSlot) => worn.find(({ id }) => gearDef(id).slot === slot);
    this.gear = inSlot("banner");
    this.hoist();
    const charm = inSlot("charm");
    this.charm.visible = charm !== undefined;
    if (charm) this.show(this.charm.material, charm);
    const armor = inSlot("armor");
    this.armored = armor !== undefined;
    if (armor) this.light = new THREE.Color(LIGHTS[armor.quality]);
  }

  /** From now on the hero carries the banner `code` stands for (null: only what is worn, if anything). */
  fly(code: string | null): void {
    if (code === this.sewn) return;
    this.sewn = code;
    this.trail.fly(code);
    this.hoist();
  }

  /** The banner flies `low`, so that it stays under what is written over the hero. */
  bow(low: boolean): void {
    const up = low ? SEWN.low : SEWN.up;
    if (up === this.up) return;
    this.up = up;
    this.hoist();
  }

  private hoist(): void {
    const { gear, cloth, tip } = this;
    const own = bannerTexture(this.sewn);
    this.staff.visible = own !== null || gear !== undefined;
    if (gear) tip.material.color.setHex(LIGHTS[gear.quality]);
    else tip.material.color.setHex(PLAIN_TIP);
    this.staff.position.y = own ? this.up : 0;
    cloth.scale.set(own ? SEWN.wide / WIDE : 1, own ? SEWN.long / WIDE : 1, 1);
    if (own) {
      cloth.material.map = own;
      cloth.material.needsUpdate = true;
    } else if (gear) this.show(cloth.material, gear);
  }

  private show(material: THREE.MeshBasicMaterial | THREE.SpriteMaterial, { id }: WornGear): void {
    let picture = this.pictures.get(id);
    if (!picture) {
      picture = new THREE.CanvasTexture(drawPixelArt(GEAR_ICONS[id]));
      picture.magFilter = picture.minFilter = THREE.NearestFilter;
      picture.colorSpace = THREE.SRGBColorSpace;
      this.pictures.set(id, picture);
    }
    material.map = picture;
    material.needsUpdate = true;
  }

  update(now: number, atWork: (slot: GearSlot) => boolean): void {
    const step = Math.min(1, Math.max(0, now - this.last) * SHINES);
    this.last = now;
    for (const slot of GEAR_SLOTS) this.shine[slot] += (Number(atWork(slot)) - this.shine[slot]) * step;
    const { banner, armor, charm } = this.shine;
    this.cloth.material.color.copy(PLAIN).multiplyScalar(1 + BRIGHTER * banner);
    this.tip.scale.setScalar(1 + banner);
    this.charm.material.color.copy(PLAIN).multiplyScalar(1 + BRIGHTER * charm);
    this.charm.scale.setScalar(CHARM * (1 + LARGER * charm));
    this.ring.material.color.copy(this.light).multiplyScalar(1 + BRIGHTER * armor);
    this.ring.scale.setScalar(ABOUT * (1 + (LARGER / 2) * armor * (1 + 0.3 * Math.sin(now * 12))));
    const { seated } = this.hero;
    this.group.position.copy(seated);
    this.trail.update(now, this.hero.object.position, seated.y);
    // On a mount there is no ground about the hero's feet.
    this.ring.visible = this.armored && seated.y < 0.05;
    if (this.charm.visible) {
      const a = now * ROUND;
      this.charm.position.set(Math.cos(a) * ORBIT, HANGS + 0.09 * Math.sin(now * 2.6), Math.sin(a) * ORBIT);
    }
    if (!this.staff.visible) return;
    // It flaps the more, the farther down.
    const { position } = this.cloth.geometry.attributes;
    for (let v = 0; v < position.count; v++) {
      const x = this.still[v * 3];
      const y = this.still[v * 3 + 1];
      position.setZ(v, y * 0.16 + Math.sin(now * 4.4 + y * 4 + x * 2) * 0.09 * Math.abs(y));
    }
    position.needsUpdate = true;
  }
}
