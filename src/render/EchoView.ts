import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { OMEN_ICONS } from "../content/omenIcons";
import { ECHO } from "../content/omens";
import type { Echo } from "../game/omens/echo";
import { groundRing, lightMaterial } from "./groundLight";
import { HeroDouble } from "./HeroDouble";
import { markerSprite } from "./markers";

/** The way it still has to go, in dots: one for so much of it (s). */
const EVERY = 0.2;
const DOTS = Math.floor(ECHO.lag / EVERY);
/** Rings where somebody is about to rise, at most. */
const RINGS = 48;
const FADE = 0.4;

const LIGHT = 0x7ff0d2;
const GLOW = new THREE.Color(0.16, 0.62, 0.52);
const OPACITY = 0.8;
const TINT = new THREE.Color(0.5, 0.95, 0.85);

/**
 * 時光殘影 on the field: the hero of some seconds ago, see-through, the way it is about to go in dots of
 * light, and a ring that closes wherever one of the fallen is about to stand up. Reads the rules only.
 */
export class EchoView {
  readonly group = new THREE.Group();
  private readonly double = new HeroDouble({
    dress: (m) => {
      m.color.multiply(TINT);
      m.emissive.copy(GLOW);
      m.transparent = true;
      m.opacity = OPACITY;
    },
  });
  /** An hourglass over its head: in a crowd one could lose it. */
  private readonly glass = markerSprite(OMEN_ICONS.echo, 1.5);
  private readonly feet = groundRing(0.86, 0.6);
  private readonly dots: THREE.InstancedMesh;
  private readonly rings: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();
  private k = 0;
  private last = 0;
  private seen: Echo | null = null;

  constructor() {
    const lit = lightMaterial(1);
    this.dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17, 0.17).rotateX(-Math.PI / 2), lit, DOTS);
    this.rings = new THREE.InstancedMesh(
      new THREE.RingGeometry(0.82, 1, 24).rotateX(-Math.PI / 2),
      lightMaterial(0.85),
      RINGS,
    );
    (this.rings.material as THREE.MeshBasicMaterial).color.setHex(LIGHT);
    for (const mesh of [this.dots, this.rings]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
    }
    this.feet.material.color.setHex(LIGHT);
    this.group.add(this.dots, this.rings, this.feet, this.double.object, this.glass);
    this.group.visible = false;
  }

  wear(source: UnitSource): void {
    this.double.wear(source);
  }

  update(rule: Echo | null, now: number, hx: number, hz: number): void {
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    if (rule && rule !== this.seen) {
      this.seen = rule;
      this.k = 0;
      this.double.appear(rule.x, rule.z, hx, hz);
    }
    this.k = Math.min(1, Math.max(0, this.k + (rule ? dt : -dt) / FADE));
    this.group.visible = this.k > 0;
    if (!this.group.visible) {
      this.seen = rule;
      return;
    }
    const echo = this.seen!;
    const { double, feet } = this;
    double.moveTo(echo.x, echo.z, dt);
    for (const m of double.materials) m.opacity = OPACITY * this.k;
    this.glass.position.set(echo.x, 2.35 + Math.sin(now * 2.4) * 0.1, echo.z);
    this.glass.visible = rule !== null;
    feet.position.set(echo.x, 0.04, echo.z);
    feet.scale.setScalar(0.8);
    feet.material.opacity = 0.6 * this.k;
    this.drawWay(echo, now, rule !== null);
    this.drawRings(echo, rule !== null);
  }

  /** The hero's way since then, lit in the order the echo will walk it. */
  private drawWay(echo: Echo, now: number, rules: boolean): void {
    const { dots, m, c } = this;
    let n = 0;
    const lit = rules ? DOTS : 0;
    for (let k = 1; k < lit; k++) {
      const t = echo.clock - ECHO.lag + k * EVERY;
      if (t <= 0) continue;
      // They stay where they are while the echo comes up to them.
      const { x, z } = echo.at(Math.floor(t / EVERY) * EVERY);
      const run = 0.35 + 0.65 * Math.max(0, Math.sin((k / DOTS) * 9 - now * 7)) ** 4;
      dots.setMatrixAt(n, m.makeTranslation(x, 0.05, z));
      dots.setColorAt(n++, c.setHex(LIGHT).multiplyScalar(run * this.k));
    }
    dots.count = n;
    dots.instanceMatrix.needsUpdate = true;
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true;
  }

  private drawRings(echo: Echo, rules: boolean): void {
    const { rings, m } = this;
    let n = 0;
    for (const f of rules ? echo.fallen : []) {
      const left = f.at - echo.clock;
      // (They are in the order in which they rise.)
      if (left > ECHO.warn || n >= RINGS) break;
      const r = 0.28 + 0.75 * (left / ECHO.warn);
      m.makeScale(r, 1, r).setPosition(f.x, 0.05, f.z);
      rings.setMatrixAt(n++, m);
    }
    rings.count = n;
    rings.instanceMatrix.needsUpdate = true;
  }
}
