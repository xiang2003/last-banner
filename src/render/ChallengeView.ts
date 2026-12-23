import * as THREE from "three";
import type { PixelArt } from "../content/icons";
import { DUEL, GENERAL } from "../content/generals";
import type { Challenge } from "../game/generals/Challenge";
import type { Generals } from "../game/generals/Generals";

import { GENERAL_LOOKS } from "./generalLooks";
import { drawArc, groundRing, lightMaterial } from "./groundLight";
import { artSize, markerSprite } from "./markers";
import { HOSTILE_FX } from "./teamColor";

/** The war flags round the ring, in the colour of whoever called the hero out. */
export const WAR_FLAG: PixelArt = {
  rows: [
    ".kk..........",
    "kggk.........",
    ".kkkkkkkkkkk.",
    ".kwwwwwwwwwk.",
    ".kwswwwwwwk..",
    ".kwwwwwwwk...",
    ".kwswwwwwwk..",
    ".kwwwwwwwwwk.",
    ".kkkkkkkkkkk.",
    ".kbk.........",
    ".kbk.........",
    ".kbk.........",
    ".kbk.........",
    ".kbk.........",
    ".kbk.........",
    ".kkk.........",
  ],
  palette: { k: 0x1a1420, g: 0xffffff, b: 0x8a8a94, w: 0xf0f0f0, s: 0xa8a8b4 },
};

const FLAGS = 8;
/** Seconds from one flag to the next, and how long one takes to come down. */
const FLAG_AFTER = 0.05;
const FLAG_FALLS = 0.22;
/** Seconds the ring takes to run out to its place, and to go. */
const OPENS = 0.35;
const GOES = 0.35;
/** How high the light at its edge stands (m). */
const HIGH = 1;
/** A beat of the drums (s). */
const BEAT = 0.5;

const WHITE = new THREE.Color(0xf4f6ff);
const RED = new THREE.Color(HOSTILE_FX);

/** A wall of light of radius and height 1, bright at the ground and gone at the top. */
function curtain(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const geometry = new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0);
  const at = geometry.getAttribute("position");
  const colors = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k++) colors.fill(at.getY(k) > 0.5 ? 0 : 1, k * 3, k * 3 + 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = lightMaterial(1);
  material.vertexColors = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

/**
 * 叫陣 on the field: the ring the crowd stands round, its flags, and how much of the time is left (the
 * bright part of its edge). Reads `Challenge` only; the two who fight in it are drawn by others.
 */
export class ChallengeView {
  readonly group = new THREE.Group();
  private readonly edge = groundRing(0.982, 0.45);
  private readonly time = groundRing(0.972, 1);
  private readonly wall = curtain();
  private readonly beats = [groundRing(0.975, 1), groundRing(0.975, 1)];
  private readonly flags = Array.from({ length: FLAGS }, () => markerSprite(WAR_FLAG, 1));
  private readonly cloth = this.flags[0].material;
  private readonly tint = new THREE.Color();
  private closedAt = -Infinity;
  private goneAt = -Infinity;
  private closed = false;
  private last = 0;

  constructor(
    private readonly challenge: Challenge,
    private readonly generals: Generals,
  ) {
    // The flags stand on the ground, behind whoever is in front of them.
    this.cloth.depthTest = true;
    this.cloth.alphaTest = 0.5;
    for (const flag of this.flags) flag.center.set(0.12, 0);
    this.group.add(this.edge, this.time, this.wall, ...this.beats, ...this.flags);
    for (const o of this.group.children) o.visible = false;
  }

  update(now: number): void {
    const { challenge } = this;
    if (now < this.last) {
      this.closed = false;
      this.closedAt = this.goneAt = -Infinity;
    }
    this.last = now;
    if (challenge.closed !== this.closed) {
      this.closed = challenge.closed;
      if (this.closed) this.closedAt = now;
      else this.goneAt = now;
    }
    this.tint.set(GENERAL_LOOKS[challenge.id].light);
    this.drums(now);
    this.ring(now);
  }

  /** Before he is there: his drums, ring after ring round the hero. */
  private drums(now: number): void {
    const { challenge, generals } = this;
    const { x, z } = generals.hero.position;
    this.beats.forEach((beat, k) => {
      beat.visible = challenge.phase === "coming";
      if (!beat.visible) return;
      const since = (((DUEL.lead - challenge.left) / BEAT + k) % 2) / 2;
      this.lay(beat, x, z, DUEL.radius * (0.25 + 0.75 * since), 0.04, this.tint, 0.9 * (1 - since));
    });
    void now;
  }

  private ring(now: number): void {
    const { challenge, tint } = this;
    const going = this.closed ? 0 : (now - this.goneAt) / GOES;
    const shown = going < 1;
    for (const o of [this.edge, this.time, this.wall, ...this.flags]) o.visible = shown;
    if (!shown) return;
    const { x, z } = challenge;
    const age = now - this.closedAt;
    const out = 1 - (1 - Math.min(1, age / OPENS)) ** 3;
    const radius = DUEL.radius * out * (1 + 0.5 * going);
    const level = 1 - going;
    // Outside of it the hero has to hurry back; with little time left it beats faster.
    const outside = challenge.outFor > 0;
    const share = this.left();
    const pulse = 0.5 + 0.5 * Math.sin(now * (outside ? 18 : share < 0.25 ? 12 : 3.5));
    const color = outside ? RED : challenge.rages ? tint : WHITE;
    this.lay(this.edge, x, z, radius, 0.03, color, level * (0.5 + 0.2 * pulse));
    this.lay(this.time, x, z, radius, 0.05, color, level * (0.8 + 0.2 * pulse));
    drawArc(this.time, share);
    this.wall.position.set(x, 0, z);
    this.wall.scale.set(radius, HIGH * (1 + 1.5 * going), radius);
    this.wall.material.color.copy(color).multiplyScalar(level * (0.2 + 0.1 * pulse));
    const { height } = artSize(WAR_FLAG);
    this.cloth.color.copy(tint).lerp(WHITE, 0.15);
    this.flags.forEach((flag, k) => {
      const a = ((k + 0.5) / FLAGS) * Math.PI * 2;
      const down = Math.min(1, Math.max(0, age - OPENS * 0.5 - k * FLAG_AFTER) / FLAG_FALLS);
      flag.visible = down > 0;
      flag.position.set(
        x + Math.cos(a) * DUEL.radius,
        5 * (1 - down) ** 2 - height * going,
        z + Math.sin(a) * DUEL.radius,
      );
    });
  }

  /** How much of the time is left: his, or the hero's to answer him. */
  private left(): number {
    const { challenge, generals } = this;
    if (challenge.rages) return challenge.left / DUEL.seconds;
    return generals.offer ? Math.min(1, generals.offer.left / GENERAL.waits) : 0;
  }

  private lay(
    ring: ReturnType<typeof groundRing>,
    x: number,
    z: number,
    radius: number,
    y: number,
    color: THREE.Color,
    level: number,
  ): void {
    ring.position.set(x, y, z);
    ring.scale.setScalar(radius);
    ring.material.color.copy(color).multiplyScalar(level);
  }
}
