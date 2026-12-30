import * as THREE from "three";
import { CLAW, dollDef, type DollId } from "../../content/claw";
import { TABLE_ICONS } from "../../content/denIcons";
import { FINGERS, type Claw, type ClawNews, type Doll } from "../../game/den/claw";
import { ball, box, DARK_WOOD, GOLD, painted, type Parts } from "../camp/solids";
import { Bits } from "./Bits";
import { artTexture, clamp01, eased, own, standing, type DenSet, type Shot } from "./kit";
import { PlushShop } from "./Plush";

/** Where the machine stands in the tent, and how high its floor is over the tent's (m). */
export const CASE = { x: -11, z: 0, foot: 0.86 } as const;
const { wide, deep, rail, chute, rim } = CLAW;
const HOLE = { x: -wide + chute, z: deep - chute } as const;
const TEAL = 0x1f7480;
const TEAL_DARK = 0x14505c;
const BRASS = 0xd8a848;
const NIGHT = 0x2c2054;
const VELVET = 0x7a5296;
const DARK = 0x140c18;
const CONFETTI = [0xffd23a, 0xe04a5a, 0x5ac8f0, 0x8ae06a, 0xf6f0e0, 0xc07af0];
const LAMP_ON = [0xffe27a, 0xff7a8a, 0x7ae0ff] as const;
/** How long a doll that has been won is held up (s). */
const SHOWS = 2.6;
/** The stick and the button on its front. */
const STICK = { x: 0.62, y: -0.22, z: deep + 0.36 } as const;
const BUTTON = { x: 1.16, y: -0.24, z: deep + 0.36 } as const;

function cabinet(): Parts {
  const parts: Parts = [
    // What it stands on: a chest of lacquer with a console, and the hatch the dolls come out of.
    box(wide * 2 + 0.36, 0.78, deep * 2 + 0.3, 0, -0.47, 0, TEAL),
    box(wide * 2 + 0.5, 0.1, deep * 2 + 0.44, 0, -0.81, 0, DARK_WOOD),
    box(wide * 2 + 0.42, 0.06, deep * 2 + 0.36, 0, -0.06, 0, BRASS),
    box(1.5, 0.2, 0.42, 0.9, -0.36, deep + 0.32, TEAL_DARK),
    box(1.56, 0.05, 0.46, 0.9, -0.25, deep + 0.32, BRASS),
    box(1.02, 0.56, 0.06, -1.16, -0.44, deep + 0.17, BRASS),
    box(0.88, 0.44, 0.07, -1.16, -0.44, deep + 0.18, DARK),
    // The floor of the case, with the hole in its corner, and the hole's rim.
    box(wide - HOLE.x, 0.05, deep * 2, (wide + HOLE.x) / 2, -0.025, 0, VELVET),
    box(chute, 0.05, deep + HOLE.z, -wide + chute / 2, -0.025, (HOLE.z - deep) / 2, VELVET),
    box(chute, 0.03, chute, -wide + chute / 2, -0.018, deep - chute / 2, DARK),
    box(0.05, rim, chute, HOLE.x, rim / 2, deep - chute / 2, TEAL),
    box(chute, rim, 0.05, -wide + chute / 2, rim / 2, HOLE.z, TEAL),
    box(0.09, 0.05, chute + 0.05, HOLE.x, rim, deep - chute / 2, GOLD),
    box(chute + 0.05, 0.05, 0.09, -wide + chute / 2, rim, HOLE.z, GOLD),
    // Its back: a night with stars.
    box(wide * 2 + 0.1, rail + 0.3, 0.08, 0, (rail + 0.3) / 2, -deep - 0.08, NIGHT),
    // The frame.
    ...[-1, 1].flatMap((side) => [
      box(0.1, rail + 0.36, 0.1, side * (wide + 0.08), (rail + 0.36) / 2, -deep - 0.04, BRASS),
      box(0.07, rail + 0.36, 0.07, side * (wide + 0.08), (rail + 0.36) / 2, deep + 0.06, BRASS),
      box(0.08, 0.08, deep * 2 + 0.2, side * (wide + 0.08), rail + 0.2, 0, BRASS),
    ]),
    // The sign over its back.
    box(2.7, 0.6, 0.16, 0, rail + 0.56, -deep - 0.02, TEAL),
    box(2.86, 0.08, 0.2, 0, rail + 0.89, -deep - 0.02, BRASS),
    box(2.86, 0.08, 0.2, 0, rail + 0.24, -deep - 0.02, BRASS),
    ball(0.13, -1.43, rail + 0.91, -deep, GOLD),
    ball(0.13, 1.43, rail + 0.91, -deep, GOLD),
  ];
  for (let k = 0; k < 26; k++) {
    const size = 0.03 + own(k, 3) * 0.04;
    const x = (own(k) * 2 - 1) * (wide - 0.1);
    const y = 0.5 + own(k, 1) * (rail - 0.6);
    parts.push(box(size, size, 0.02, x, y, -deep - 0.035, k % 4 ? 0xffe9a8 : 0x9ad8ff));
  }
  // (A moon among them.)
  parts.push(
    painted(new THREE.CircleGeometry(0.34, 16).translate(1.05, rail - 0.62, -deep - 0.03), 0xffe9a8),
    painted(new THREE.CircleGeometry(0.28, 16).translate(1.18, rail - 0.55, -deep - 0.028), NIGHT),
  );
  return parts;
}

/** Lamps all round the sign and along the front. */
const LAMPS: readonly (readonly [number, number, number])[] = [
  ...Array.from({ length: 12 }, (_, k) => [-1.32 + k * 0.24, rail + 0.89, -deep + 0.1] as const),
  ...Array.from({ length: 12 }, (_, k) => [1.32 - k * 0.24, rail + 0.24, -deep + 0.1] as const),
  // (Not over its front: they would hang before the claw.)
  ...Array.from({ length: 15 }, (_, k) => [-1.68 + k * 0.24, -0.04, deep + 0.24] as const),
];

interface Shown {
  mesh: THREE.Mesh;
  t: number;
}

/** 夾娃娃機: the case, everybody in it, and the claw. */
export class ClawMachine implements DenSet {
  readonly group = new THREE.Group();
  readonly shot: Shot = {
    x: CASE.x,
    y: CASE.foot + 1.02,
    z: 0,
    wide: 5.3,
    tall: 4.5,
    pitch: 41,
    must: 3.95,
  };
  game: Claw | null = null;
  /** Whether somebody aims just now, and at whom. */
  aiming = false;
  over: Doll | null = null;
  private readonly inside = new THREE.Group();
  private readonly dolls = new Map<Doll, THREE.Mesh>();
  private readonly lamps: THREE.InstancedMesh;
  private readonly hub = new THREE.Group();
  private readonly cable: THREE.Mesh;
  private readonly bones: THREE.InstancedMesh;
  private readonly bar: THREE.Mesh;
  private readonly trolley: THREE.Mesh;
  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly rays: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly stick: THREE.Mesh;
  private readonly button: THREE.Mesh;
  private readonly bits = new Bits();
  private readonly shows: Shown[] = [];
  private readonly o = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private pressed = 0;
  private party = 0;
  private leans = { x: 0, z: 0 };

  constructor(private readonly shop: PlushShop) {
    const { group, inside, hub } = this;
    group.position.set(CASE.x, CASE.foot, CASE.z);
    group.add(standing(cabinet()), inside, this.bits.mesh);

    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.56, 0.56).translate(0, rail + 0.565, -deep + 0.07),
      new THREE.MeshBasicMaterial({ map: artTexture(TABLE_ICONS.claw), transparent: true }),
    );
    this.lamps = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.05, 1),
      new THREE.MeshBasicMaterial(),
      LAMPS.length,
    );
    LAMPS.forEach(([x, y, z], k) => {
      this.o.position.set(x, y, z);
      this.o.updateMatrix();
      this.lamps.setMatrixAt(k, this.o.matrix);
      this.lamps.setColorAt(k, this.tint.setHex(LAMP_ON[0]));
    });

    const steel = new THREE.MeshLambertMaterial({ color: 0xd8dce8, flatShading: true });
    const brass = new THREE.MeshLambertMaterial({ color: BRASS, flatShading: true });
    hub.add(
      new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.11, 0.16, 8), brass),
      new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 1).translate(0, 0.12, 0), steel),
      new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 1).translate(0, -0.1, 0), steel),
    );
    this.cable = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1, 0.035), steel);
    this.bones = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, FINGERS.length * 3);
    this.bones.frustumCulled = false;
    this.bar = new THREE.Mesh(new THREE.BoxGeometry(wide * 2 + 0.16, 0.07, 0.09), brass);
    this.trolley = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.26), brass);

    const seen = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide };
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.26, 20).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ ...seen, color: 0xff5a5a, opacity: 0.9 }),
    );
    this.beam = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 1, 0.02),
      new THREE.MeshBasicMaterial({ ...seen, color: 0xff8a8a, opacity: 0.35 }),
    );
    this.ring.renderOrder = this.beam.renderOrder = 8;
    this.rays = new THREE.Mesh(
      star(16, 1.05, 0.5),
      // (Behind whoever is held up, but before the case.)
      new THREE.MeshBasicMaterial({ ...seen, depthTest: true, color: 0xffd860, opacity: 0 }),
    );
    this.rays.renderOrder = 7;
    // A glint on the glass, which one would not see otherwise.
    const glint = new THREE.Mesh(
      streaks(),
      new THREE.MeshBasicMaterial({ ...seen, depthTest: true, color: 0xcfe8ff, opacity: 0.07 }),
    );
    glint.position.set(0, 0, deep + 0.05);

    this.stick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.03, 0.26, 6).translate(0, 0.13, 0),
      steel,
    );
    const knob = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.075, 1).translate(0, 0.28, 0),
      new THREE.MeshLambertMaterial({ color: 0xe04a5a, flatShading: true }),
    );
    this.stick.add(knob);
    this.stick.position.set(STICK.x, STICK.y, STICK.z);
    this.button = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.15, 0.09, 12),
      new THREE.MeshLambertMaterial({ color: 0xffb03a, emissive: 0x7a3a00, flatShading: true }),
    );
    this.button.position.set(BUTTON.x, BUTTON.y, BUTTON.z);
    group.add(face, this.lamps, hub, this.cable, this.bones, this.bar, this.trolley);
    group.add(this.ring, this.beam, this.rays, this.stick, this.button, glint);
  }

  /** Which way the stick is pushed (−1 to 1). */
  lean(x: number, z: number): void {
    this.leans = { x, z };
  }

  hear(news: ClawNews): void {
    const { bits } = this;
    if (news.kind === "down") this.pressed = 1;
    else if (news.kind === "won") {
      this.party = 1;
      const old = this.dolls.get(news.doll);
      if (old) inGroup(this.inside, old, false);
      this.dolls.delete(news.doll);
      const mesh = this.shop.doll(news.doll.id);
      PlushShop.light(mesh, true);
      this.group.add(mesh);
      this.shows.push({ mesh, t: 0 });
      bits.burst(26, -1.16, -0.2, deep + 0.5, CONFETTI, { speed: 1.9, up: 2.6, size: 0.075, life: 1.3 });
    } else if (news.kind === "grab") {
      const { doll } = news;
      bits.burst(6, doll.x, doll.y + 0.2, doll.z, [0xffffff, 0xffe9a8], {
        speed: 0.9,
        size: 0.04,
        life: 0.4,
        gravity: 1,
      });
    }
  }

  /** Nobody holds up anything any more. */
  clear(): void {
    for (const { mesh } of this.shows.splice(0)) mesh.removeFromParent();
  }

  update(dt: number, now: number): void {
    const { game, o, group } = this;
    this.bits.update(dt);
    this.party = Math.max(0, this.party - dt / SHOWS);
    this.pressed = Math.max(0, this.pressed - dt * 2.5);
    this.shine(now);
    this.present(dt, now);
    const { stick, button, leans } = this;
    stick.rotation.z += (-leans.x * 0.42 - stick.rotation.z) * Math.min(1, dt * 14);
    stick.rotation.x += (leans.z * 0.42 - stick.rotation.x) * Math.min(1, dt * 14);
    button.position.y = BUTTON.y - 0.05 * this.pressed;
    if (!game) return;

    for (const [doll, mesh] of this.dolls)
      if (!game.dolls.includes(doll)) {
        inGroup(this.inside, mesh, false);
        this.dolls.delete(doll);
      }
    for (const doll of game.dolls) {
      let mesh = this.dolls.get(doll);
      if (!mesh) {
        mesh = this.shop.doll(doll.id);
        inGroup(this.inside, mesh, true);
        this.dolls.set(doll, mesh);
      }
      this.shop.dress(mesh);
      PlushShop.light(mesh, this.aiming && doll === this.over);
      mesh.position.set(doll.x, doll.y, doll.z);
      mesh.quaternion.set(doll.q[0], doll.q[1], doll.q[2], doll.q[3]);
    }

    const { x, y, z } = game.hub;
    this.hub.position.set(x, y, z);
    this.hub.rotation.set(-game.tiltZ, 0, game.tiltX);
    this.bar.position.set(0, rail + 0.2, game.z);
    this.trolley.position.set(game.x, rail + 0.12, game.z);
    between(this.cable, game.x, rail + 0.08, game.z, x, y + 0.14, z);
    for (let k = 0; k < FINGERS.length; k++) {
      const at = game.finger(k, JOINTS);
      let [ax, ay, az] = [x, y - 0.04, z];
      for (let j = 0; j < 3; j++) {
        const [bx, by, bz] = [at[j * 3], at[j * 3 + 1], at[j * 3 + 2]];
        const thick = 0.075 - j * 0.012;
        between(o, ax, ay, az, bx, by, bz, thick);
        o.updateMatrix();
        this.bones.setMatrixAt(k * 3 + j, o.matrix);
        [ax, ay, az] = [bx, by, bz];
      }
    }
    this.bones.instanceMatrix.needsUpdate = true;

    // Where it would come down, if it were let down now.
    const { ring, beam } = this;
    ring.visible = beam.visible = this.aiming;
    if (this.aiming) {
      const top = game.top(x, z);
      const found = this.over !== null;
      ring.position.set(x, top + 0.03, z);
      ring.scale.setScalar(1 + 0.08 * Math.sin(now * 7));
      ring.material.color.setHex(found ? 0x7af07a : 0xff6a5a);
      beam.position.set(x, (top + y - CLAW.below.tip) / 2, z);
      beam.scale.y = Math.max(0.01, y - CLAW.below.tip - top);
      beam.material.color.setHex(found ? 0xb0ffb0 : 0xffa090);
    }
    group.updateMatrixWorld();
  }

  /** Dolls that have been won are held up in front of the machine, one beside the other. */
  private present(dt: number, now: number): void {
    const { shows, rays } = this;
    for (let k = shows.length - 1; k >= 0; k--) {
      const show = shows[k];
      show.t += dt;
      if (show.t < SHOWS) continue;
      show.mesh.removeFromParent();
      shows.splice(k, 1);
    }
    rays.material.opacity = 0;
    shows.forEach(({ mesh, t }, k) => {
      this.shop.dress(mesh);
      const up = eased(t / 0.55);
      const away = clamp01((SHOWS - t) / 0.25);
      const x = -1.16 + (0.55 + (k - (shows.length - 1) / 2) * 1.2 + 0.6) * up;
      mesh.position.set(x, -0.3 + 1.95 * up + 0.06 * Math.sin(now * 3), deep + 0.75);
      mesh.rotation.set(0, (1 - up) * 7 + Math.sin(now * 1.7) * 0.5, 0);
      mesh.scale.setScalar((0.5 + 1.2 * up) * away);
      if (k > 0) return;
      const gold = dollDef(mesh.userData.doll as DollId).tier === 3;
      rays.position.set((shows.length > 1 ? 0.6 : 0) + mesh.position.x, mesh.position.y, deep + 0.2);
      rays.rotation.z = now * 0.6;
      rays.scale.setScalar(up * away * (1 + 0.35 * (shows.length - 1)));
      rays.material.color.setHex(gold ? 0xffd840 : 0xfff0b8);
      rays.material.opacity = (gold ? 0.75 : 0.45) * up * away;
    });
  }

  /** The lamps run round slowly, and wildly when somebody has won. */
  private shine(now: number): void {
    const { lamps, tint } = this;
    const speed = this.party > 0 ? 9 : 2.2;
    for (let k = 0; k < LAMPS.length; k++) {
      const on = (Math.floor(now * speed) + k) % 3;
      tint.setHex(LAMP_ON[on]);
      if (on !== 0 && this.party <= 0) tint.multiplyScalar(0.38);
      lamps.setColorAt(k, tint);
    }
    lamps.instanceColor!.needsUpdate = true;
  }
}

const JOINTS: number[] = [];
const A = new THREE.Vector3();
const B = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Lays a bar of one metre (along y) from a to b. */
function between(
  o: THREE.Object3D,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  thick = 1,
): void {
  A.set(ax, ay, az);
  B.set(bx, by, bz);
  o.position.copy(A).add(B).multiplyScalar(0.5);
  B.sub(A);
  const long = B.length();
  o.quaternion.setFromUnitVectors(UP, B.divideScalar(Math.max(long, 1e-6)));
  o.scale.set(thick, long + (thick < 1 ? thick * 0.7 : 0), thick);
}

const inGroup = (group: THREE.Group, mesh: THREE.Object3D, on: boolean): void => {
  if (on) group.add(mesh);
  else mesh.removeFromParent();
};

const stripe = (x: number, broad: number): THREE.Shape =>
  new THREE.Shape([
    new THREE.Vector2(x, 0.02),
    new THREE.Vector2(x + broad, 0.02),
    new THREE.Vector2(x + broad + 0.8, rail + 0.2),
    new THREE.Vector2(x + 0.8, rail + 0.2),
  ]);

/** Two stripes of light across the front of the case. */
const streaks = (): THREE.BufferGeometry => new THREE.ShapeGeometry([stripe(-0.5, 0.42), stripe(0.08, 0.12)]);

/** Rays all round a middle. */
function star(points: number, far: number, near: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let k = 0; k < points * 2; k++) {
    const r = k % 2 ? near : far;
    const turn = (k / (points * 2)) * Math.PI * 2;
    if (k === 0) shape.moveTo(r, 0);
    else shape.lineTo(Math.cos(turn) * r, Math.sin(turn) * r);
  }
  return new THREE.ShapeGeometry(shape);
}
