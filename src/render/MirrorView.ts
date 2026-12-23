import * as THREE from "three";
import type { UnitSource } from "../assets/unitLoader";
import { WEAPON_ICONS } from "../content/loadoutIcons";
import type { EnemySwarm } from "../game/EnemySwarm";
import type { Mirror } from "../game/omens/mirror";
import { drawArc, groundRing } from "./groundLight";
import { HeroDouble } from "./HeroDouble";
import { ELITE_ARROW, markerSprite } from "./markers";
import { HOSTILE_FX, TEAM_HUES } from "./teamColor";
import { COMMON } from "./vfx/shaders";

/** Half the length of the mirror, how far the other side of it shimmers, and this side's edge (m). */
const HALF = 26;
const DEEP = 9;
const EDGE = 0.7;
/** Seconds to step out of the mirror and back into it. */
const STEPS = 0.45;
const ICON_Y = 2.95;

const HURT = new THREE.Color(0.75, 0.16, 0.12);
/** Cold light on it from everywhere: it stands out of any ground, and never looks like the hero. */
const SHEEN = new THREE.Color(0.06, 0.11, 0.2);
const TINT = new THREE.Color(0.62, 0.74, 1);

/**
 * 鏡中之我 on the field: a line of light across it, the glassy other side, and the hero's reflection with
 * the weapon it raises over its head. Reads the omen's rules only.
 */
export class MirrorView {
  readonly group = new THREE.Group();
  private readonly glass: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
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
  /** 0–1: how far the mirror, and the one out of it, are there. */
  private k = 0;
  private there = 0;
  private armedAt = 0;
  private last = 0;
  private seen: Mirror | null = null;

  constructor(private readonly swarm: EnemySwarm) {
    this.glass = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2, DEEP + EDGE).rotateX(-Math.PI / 2),
      glassMaterial(),
    );
    this.glass.frustumCulled = false;
    this.glass.renderOrder = -0.5;
    this.feet.material.color.setHex(HOSTILE_FX);
    this.charge.material.color.setHex(0xe8f4ff);
    this.group.add(this.glass, this.double.object, this.feet, this.charge, this.arrow, this.icon);
    this.group.visible = false;
  }

  wear(source: UnitSource): void {
    this.double.wear(source);
  }

  /** `rule`: the omen, while it rules. `now`: the shared clock. */
  update(rule: Mirror | null, now: number, hx: number, hz: number): void {
    const dt = Math.min(0.1, Math.max(0, now - this.last));
    this.last = now;
    if (rule && rule !== this.seen) {
      this.seen = rule;
      this.k = this.there = 0;
      this.double.appear(rule.x, rule.z, hx, hz);
    }
    const whole = rule !== null && rule.brokenAt === 0;
    this.k = Math.min(1, Math.max(0, this.k + (whole ? dt : -dt) / STEPS));
    this.there = rule && rule.brokenAt > 0 ? 0 : this.k;
    this.group.visible = this.k > 0;
    if (!this.group.visible) {
      this.seen = rule;
      return;
    }
    const mirror = this.seen!;
    this.drawGlass(mirror, now, hx);
    this.drawDouble(mirror, now, dt, hx, hz);
  }

  private drawGlass({ line, side }: Mirror, now: number, hx: number): void {
    const { glass } = this;
    // Its middle: a little of this side, the rest beyond the line.
    glass.position.set(hx, 0.03, line - (side * (DEEP - EDGE)) / 2);
    const u = glass.material.uniforms;
    u.uTime.value = now;
    u.uAt.value.set(hx, line);
    u.uSide.value = side;
    u.uShown.value = this.k;
  }

  private drawDouble(mirror: Mirror, now: number, dt: number, hx: number, hz: number): void {
    const { double, feet, charge, arrow, icon, there, swarm } = this;
    const shown = there > 0 && double.object !== null;
    double.object.visible = shown && double.materials.length > 0;
    feet.visible = arrow.visible = shown;
    const { x, z, arm } = mirror;
    double.moveTo(x, z, dt, arm ? { x: hx, z: hz } : undefined);
    // Up out of the ground, thin as a line at first.
    double.object.scale.set(0.2 + 0.8 * there, there, 1);
    const i = mirror.uid > 0 ? swarm.indexOf(mirror.uid) : -1;
    const hurt = i >= 0 && swarm.flashUntil[i] > now;
    for (const m of double.materials) m.emissive.copy(hurt ? HURT : SHEEN);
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
    drawArc(charge, Math.min(1, since / Math.max(0.1, since + mirror.letsGoAt - mirror.clock)));
  }
}

function glassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    uniforms: {
      uTime: { value: 0 },
      uPixel: { value: 0 },
      uHero: { value: new THREE.Vector2() },
      uAt: { value: new THREE.Vector2() },
      uSide: { value: 1 },
      uShown: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vP = p.xz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `${COMMON}
      uniform vec2 uAt;
      uniform float uSide, uShown;
      varying vec2 vP;
      void main() {
        // Metres beyond the mirror (below 0: this side of it).
        float beyond = (uAt.y - vP.y) * uSide;
        float along = vP.x;
        // The line itself, with glints running along it.
        float core = 1.0 - smoothstep(0.04, 0.1, abs(beyond));
        float halo = 1.0 - smoothstep(0.0, 0.62, abs(beyond));
        float glint = smoothstep(0.9, 1.0, sin(along * 0.9 - uTime * 2.6) * 0.5 + 0.5)
          + smoothstep(0.94, 1.0, sin(along * 1.7 + uTime * 1.9 + 2.0) * 0.5 + 0.5);
        // The other side: panes of light leaning across the ground, fainter the farther in.
        float lean = along * 0.55 + beyond * 0.8;
        float pane = smoothstep(0.62, 0.7, sin(lean * 1.1 + uTime * 0.25)) * 0.6
          + smoothstep(0.86, 0.92, sin(lean * 2.3 - uTime * 0.18 + 1.0)) * 0.6;
        float deep = step(0.0, beyond) * (1.0 - smoothstep(1.0, 8.5, beyond));
        float a = max(core * 0.95, halo * halo * 0.4 * (0.7 + 0.6 * glint));
        a = max(a, deep * (0.1 + 0.16 * pane));
        // It opens from the hero outward.
        float open = step(abs(along - uAt.x), uShown * 27.0);
        vec3 col = mix(vec3(0.62, 0.78, 1.0), vec3(1.0), clamp(core + glint * halo, 0.0, 1.0));
        gl_FragColor = vec4(col, dithered(a, 12.0) * open * uShown);
        if (gl_FragColor.a < 0.02) discard;
      }`,
  });
}
