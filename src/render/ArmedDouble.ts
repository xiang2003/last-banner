import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { WEAPON_ICONS } from "../content/loadoutIcons";
import type { WeaponId } from "../content/upgrades";
import { drawArc, groundRing } from "./groundLight";
import { HeroDouble } from "./HeroDouble";
import { ELITE_ARROW, markerSprite } from "./markers";
import { HOSTILE_FX, TEAM_HUES } from "./teamColor";

const ICON_Y = 2.95;
const HURT = new THREE.Color(0.75, 0.16, 0.12);
/** Cold light on it from everywhere: it stands out of any ground, and never looks like the hero. */
const SHEEN = new THREE.Color(0.06, 0.11, 0.2);
const TINT = new THREE.Color(0.62, 0.74, 1);

/** How it stands there this frame. */
export interface Stance {
  x: number;
  z: number;
  /** 0–1: how far it has come out of the mirror. */
  there: number;
  /** What it is about to use (null: nothing), and in how many seconds. */
  arm: WeaponId | null;
  left: number;
  hurt: boolean;
  /** How solid it is (1 unless said). */
  solid?: number;
}

/** A hero's reflection as an enemy: a ring in the enemy's colour at its feet, and the weapon it raises over its head. */
export class ArmedDouble {
  readonly group = new THREE.Group();
  private readonly double = new HeroDouble({
    teamHue: TEAM_HUES.hostile,
    mirrored: true,
    dress: (m) => {
      m.color.multiply(TINT);
      m.emissive.copy(SHEEN);
    },
  });
  private readonly feet = groundRing(0.9, 0.7);
  /** How far it has raised its weapon. */
  private readonly charge = groundRing(0.8, 0.9);
  private readonly arrow = markerSprite(ELITE_ARROW, 1);
  private readonly icon = new THREE.Group();
  private readonly icons = new Map<string, THREE.Sprite>();
  private armedAt = 0;
  private light = SHEEN;

  constructor() {
    this.feet.material.color.setHex(HOSTILE_FX);
    this.charge.material.color.setHex(0xe8f4ff);
    this.group.add(this.double.object, this.feet, this.charge, this.arrow, this.icon);
  }

  wear(source: UnitSource): void {
    this.double.wear(source);
  }

  appear(x: number, z: number, toX: number, toZ: number): void {
    this.double.appear(x, z, toX, toZ);
    this.armedAt = 0;
  }

  /** Lit by `light` from within, or as it was (null). */
  burn(light: THREE.Color | null): void {
    for (const m of this.double.materials) m.emissive.copy(light ?? this.light);
  }

  /** `to`: where it looks (where it goes, unless said). */
  update(now: number, dt: number, stance: Stance, to?: Readonly<{ x: number; z: number }>): void {
    const { double, feet, charge, arrow, icon } = this;
    const { x, z, there, arm, left, hurt, solid = 1 } = stance;
    const shown = there > 0;
    double.object.visible = shown && double.materials.length > 0;
    feet.visible = arrow.visible = shown;
    double.moveTo(x, z, dt, to);
    // Up out of the ground, thin as a line at first.
    double.object.scale.set(0.2 + 0.8 * there, there, 1);
    this.light = hurt ? HURT : SHEEN;
    for (const m of double.materials) {
      m.emissive.copy(this.light);
      m.opacity = solid;
      if (m.transparent !== solid < 1) {
        m.transparent = solid < 1;
        m.needsUpdate = true;
      }
    }
    feet.position.set(x, 0.04, z);
    feet.scale.setScalar(0.85);
    arrow.position.set(x, 2.45 + Math.sin(now * 3) * 0.12, z);

    // What it is about to use: over its head, while the ring at its feet fills.
    if (arm && this.armedAt === 0) this.armedAt = now;
    else if (!arm) this.armedAt = 0;
    icon.visible = charge.visible = shown && arm !== null;
    if (!arm || !shown) return;
    for (const [id, sprite] of this.icons) sprite.visible = id === arm;
    if (!this.icons.has(arm)) {
      const sprite = markerSprite(WEAPON_ICONS[arm], 1);
      this.icons.set(arm, sprite);
      icon.add(sprite);
    }
    const since = now - this.armedAt;
    icon.position.set(x, ICON_Y + 0.35 * Math.min(1, since * 6), z);
    arrow.visible = false;
    charge.position.set(x, 0.05, z);
    charge.scale.setScalar(1.05);
    drawArc(charge, Math.min(1, since / Math.max(0.1, since + left)));
  }
}
