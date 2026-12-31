import * as THREE from "three";
import { PINBALL } from "../content/rifts";
import type { Hero } from "../game/Hero";
import { Pinball } from "../game/rift/Pinball";
import { TABLES, type Table } from "../game/rift/pinTable";
import type { Spot, World } from "../game/rift/world";
import { groundRing, lightMaterial, type GroundRing } from "./groundLight";
import { BOARD, boardOf, canvasTexture, drumSkin, lionFace, OUTLINE } from "./pinballFloor";
import {
  BOW_TIP,
  cageHoops,
  chevron,
  crossbow,
  DRUM_HIGH,
  drumBody,
  gateBody,
  goldBall,
  halberd,
  LION_HIGH,
  lionBody,
  shieldRow,
  tableBody,
} from "./pinballParts";

const { wide: W, round: ROUND, arch: ARCH, flipper: FLIP, gate, bow, shield, gold } = PINBALL;
/** The cage as it is drawn (m, its radius: it leans over the rim), and how high the hero's waist is in it. */
const CAGE = 1.02;
const WAIST = 0.92;
/** Thrown off something the hero goes head over heels, once in so long (s). */
const TUMBLES = 0.5;
/** How long a flipper goes up, stays there and comes down again (s). */
const SWING = [0.06, 0.12, 0.2] as const;
/** The cage leaves a light behind it: so many places, one every so often (s). */
const TRAIL = { long: 16, every: 0.022, wide: 0.5 };
/** Lamps: one every so many metres along the rim, so far in; so many round a drum; so many before the crossbow. */
const LAMPS = { apart: 1.02, inset: 0.4, round: 8, aim: 7 };
/** The lamps' colours: at rest, for the gate, for whoever was just hit, on the way the crossbow points. */
const AMBER = new THREE.Color(0xffa838);
const GILT = new THREE.Color(0xffe070);
const HIT = new THREE.Color(0xffd070);
const CYAN = new THREE.Color(0x6af0ff);
/** The trail: cold at first, golden in a long row of hits. */
const COLD = new THREE.Color(0x3a9ad8);
const HOT = new THREE.Color(0xffa030);

const { min, max, sin, cos, exp, hypot, PI } = Math;
const clamp = (u: number) => min(1, max(0, u));
const easeOut = (u: number) => 1 - (1 - clamp(u)) ** 3;

/** How wide the table is there, from its middle line (m). */
const widthAt = (z: number) =>
  z < ROUND ? W * Math.sqrt(max(0, 1 - ((z - ROUND) / ARCH) ** 2)) : z > PINBALL.sides ? W * 0.75 : W;

/** What a lamp belongs to. */
type Lamp = Spot & { of: "rim" | "drum" | "lion" | "gate" | "aim"; k: number };

/** The places along the rim, evenly apart. */
function rimLamps(): Lamp[] {
  const lamps: Lamp[] = [];
  let since = 0;
  // (Not along the pit.)
  for (let k = 0; k < 16; k++) {
    const [a, b] = [
      OUTLINE[k === 15 ? OUTLINE.length - 2 : k],
      OUTLINE[k === 15 ? OUTLINE.length - 1 : k + 1],
    ];
    const long = hypot(b.x - a.x, b.z - a.z);
    for (let u = since === 0 ? 0 : LAMPS.apart - since; u < long; u += LAMPS.apart) {
      const [x, z] = [a.x + ((b.x - a.x) * u) / long, a.z + ((b.z - a.z) * u) / long];
      const d = hypot(x, z + 1) || 1;
      lamps.push({
        x: x - (x / d) * LAMPS.inset,
        z: z - ((z + 1) / d) * LAMPS.inset,
        of: "rim",
        k: lamps.length,
      });
    }
    since = (since + long) % LAMPS.apart;
  }
  return lamps;
}

function lampsOf({ drums, lions, gate: door }: Table): Lamp[] {
  const round = (of: "drum" | "lion", { x, z, r }: Spot & { r: number }, k: number): Lamp[] =>
    Array.from({ length: LAMPS.round }, (_, n) => {
      const a = ((n + 0.5) / LAMPS.round) * 2 * PI;
      return { x: x + cos(a) * (r + 0.24), z: z + sin(a) * (r + 0.24), of, k };
    });
  return [
    ...rimLamps(),
    ...drums.flatMap((d, k) => round("drum", d, k)),
    ...lions.flatMap((d, k) => round("lion", d, k)),
    // One for every drum that has woken the gate.
    ...Array.from({ length: gate.bumps }, (_, k) => ({
      x: door.x + (k - (gate.bumps - 1) / 2) * 0.46,
      z: door.z + 1.25,
      of: "gate" as const,
      k,
    })),
    ...Array.from({ length: LAMPS.aim }, (_, k) => ({ x: 0, z: 0, of: "aim" as const, k })),
  ];
}

type Lit = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

/** One of the two tables with all that moves on it. */
interface Hall {
  group: THREE.Group;
  drums: { body: THREE.Group; glow: Lit; ring: GroundRing }[];
  lions: { body: THREE.Group; glow: Lit; ring: GroundRing }[];
  shields: THREE.Mesh[];
  chevrons: Lit[][];
  curtain: Lit;
  lanterns: Lit[];
  lamps: Lamp[];
}

/**
 * 彈珠台: the table with its rim of bronze, what stands on it and lights up when it is hit, and the cage the hero
 * runs in. Reads `Pinball` only; built when it is first seen.
 */
export class PinballView {
  readonly group = new THREE.Group();
  /** The ball of gold's shadow (size 0: there is none). */
  readonly shadow = { x: 0, z: 0, size: 0 };
  /** Everything that is measured from the table's middle. */
  private readonly table = new THREE.Group();
  private readonly halls: Hall[] = [];
  private flippers: THREE.Mesh[] = [];
  private bow!: THREE.Group;
  private string!: THREE.Line;
  private cage!: THREE.Mesh;
  private gold!: THREE.Mesh;
  private halo!: GroundRing;
  private wave!: Lit;
  private bulbs!: THREE.InstancedMesh;
  private glows!: THREE.InstancedMesh;
  private trail!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  /** Where the cage was, the latest first, and when the next place is taken down. */
  private readonly path: (Spot & { heat: number })[] = [];
  private pathAt = 0;
  private last: Spot = { x: 0, z: 0 };
  private lastGold: Spot = { x: 0, z: 0 };
  /** When the hero was thrown off something last (the shared clock). */
  private thrownAt = -9;
  private bumped = 0;
  private readonly spin = new THREE.Quaternion();
  private readonly axis = new THREE.Vector3();
  private readonly m = new THREE.Matrix4();
  private readonly tint = new THREE.Color();

  constructor(private readonly hero: Hero) {
    this.group.add(this.table);
    this.group.visible = false;
  }

  /** Make it, if it is not there yet. Whether there is something new to compile. */
  prepare(): boolean {
    if (this.halls.length > 0) return false;
    const { table } = this;
    const solid = new THREE.MeshLambertMaterial({ vertexColors: true });
    table.add(new THREE.Mesh(tableBody(), solid));
    const [skin, face] = [drumSkin(), lionFace()].map((map) => new THREE.MeshLambertMaterial({ map }));
    const disc = new THREE.CircleGeometry(1, 20).rotateX(-PI / 2);
    this.halls.push(...TABLES.map((it) => hallOf(it, solid, skin, face, disc)));
    table.add(...this.halls.map((hall) => hall.group));

    const spear = halberd();
    this.flippers = [-1, 1].map((side) => {
      const mesh = new THREE.Mesh(spear, solid);
      mesh.position.set(side * PINBALL.joint.x, 0, PINBALL.joint.z);
      // (The right one is the left one seen in a mirror.)
      mesh.scale.x = -side;
      return mesh;
    });
    // (Turned inside out by that: both sides of its faces are drawn.)
    this.flippers[1].material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    table.add(...this.flippers);

    this.bow = new THREE.Group();
    this.bow.position.set(0, 0, bow.z);
    const line = new THREE.BufferGeometry();
    line.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
    this.string = new THREE.Line(line, new THREE.LineBasicMaterial({ color: 0xfff4d8 }));
    this.string.frustumCulled = false;
    this.bow.add(new THREE.Mesh(crossbow(), solid), this.string);
    table.add(this.bow);

    this.cage = new THREE.Mesh(cageHoops(), solid);
    this.gold = new THREE.Mesh(
      goldBall(gold.r),
      new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2c1a00 }),
    );
    this.halo = groundRing(0.55, 0.7);
    this.halo.material.color.setHex(0xffc040);
    this.wave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), waveLight());
    this.wave.position.y = 0.75;
    table.add(this.cage, this.gold, this.halo, this.wave);

    const most = max(...this.halls.map((hall) => hall.lamps.length));
    this.bulbs = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial(), most);
    this.glows = new THREE.InstancedMesh(disc, lightMaterial(0.55), most);
    for (const mesh of [this.bulbs, this.glows]) mesh.frustumCulled = false;
    table.add(this.bulbs, this.glows);
    this.trail = trailMesh();
    table.add(this.trail);
    return true;
  }

  update(world: World | null, now: number): void {
    if (!(world instanceof Pinball)) {
      if (!this.group.visible) return;
      this.group.visible = false;
      this.shadow.size = 0;
      this.path.length = 0;
      this.bumped = 0;
      this.thrownAt = -9;
      this.hero.tumble(0);
      this.hero.seat(0, 0, 0);
      return;
    }
    this.prepare();
    this.group.visible = true;
    this.table.position.set(world.x, 0, world.z);
    const hall = this.halls[TABLES.indexOf(world.table)];
    for (const other of this.halls) other.group.visible = other === hall;
    this.struck(world, hall, now);
    this.lay(world, hall);
    this.swing(world);
    this.draw(world);
    this.roll(world, now);
    this.lamps(world, hall, now);
    this.follow(world, now);
  }

  /** Drums and lions give and shine when they are hit; the gate burns. */
  private struck(world: Pinball, hall: Hall, now: number): void {
    const { t, lit } = world;
    const give = ({ body, glow, ring }: Hall["drums"][number], at: number, r: number, high: number) => {
      const since = t - at;
      const shiver = since < 0.6 ? 0.2 * exp(-since * 8) * cos(since * 38) : 0;
      body.scale.set(1 + shiver * 0.6, 1 - shiver, 1 + shiver * 0.6);
      glow.material.opacity = since < 0.5 ? 0.6 * (1 - since / 0.5) ** 2 : 0;
      glow.position.y = high * (1 - shiver) + 0.03;
      ring.visible = since < 0.34;
      ring.scale.setScalar(r + 0.3 + 1.1 * easeOut(since / 0.34));
      ring.material.opacity = 0.8 * (1 - since / 0.34);
    };
    hall.drums.forEach((drum, k) => give(drum, world.drumAt[k], world.table.drums[k].r, DRUM_HIGH));
    hall.lions.forEach((lion, k) => give(lion, world.lionAt[k], world.table.lions[k].r, LION_HIGH));
    const flash = clamp(1 - (t - world.gateAt) / 0.7);
    hall.curtain.visible = lit || flash > 0;
    // (It goes out in a hurry.)
    const left = world.litUntil - t;
    const beat = left < 2 ? 0.5 + 0.5 * sin(now * 22) : 1;
    hall.curtain.material.opacity = max(flash, lit ? beat * (0.42 + 0.14 * sin(now * 9)) : 0);
    hall.curtain.scale.y = 1 + flash * 0.8;
    for (const lantern of hall.lanterns)
      lantern.material.color.setHex(lit || flash > 0 ? 0xffe070 : 0x7a3020);
  }

  /** The shields fall over and rise again; the arrows run. */
  private lay(world: Pinball, hall: Hall): void {
    const { t, waveAt } = world;
    hall.shields.forEach((mesh, k) => {
      const down = world.fell[k] < 0 ? 0 : easeOut((t - world.fell[k]) / 0.18);
      // (They are up again a moment before the wave is told to be over.)
      const up = waveAt < 0 ? 0 : clamp((t - waveAt - shield.again + 0.25) / 0.25);
      mesh.rotation.x = -1.42 * down * (1 - up);
      mesh.position.y = 0.05 * down * (1 - up);
    });
    hall.chevrons.forEach((row, k) => {
      const since = t - world.arrowAt[k];
      row.forEach(({ material }, n) => {
        const runs = (((t * 1.6 - n / 3) % 1) + 1) % 1;
        material.opacity = since < 0.5 ? 1 - since : 0.28 + 0.5 * (1 - runs) ** 2;
      });
    });
    const { wave } = this;
    const u = (t - waveAt) / shield.sweeps;
    wave.visible = waveAt >= 0 && u < 1.15;
    if (!wave.visible) return;
    const z = 8 - 16 * u;
    wave.position.z = z;
    wave.scale.set(2 * max(1, widthAt(z)), 1, 2.6);
    wave.material.opacity = 0.95 * clamp((1.15 - u) / 0.2);
  }

  private swing(world: Pinball): void {
    const [goes, stays, comes] = SWING;
    this.flippers.forEach((mesh, k) => {
      const since = world.t - world.flipAt[k];
      const up = since < goes ? since / goes : 1 - clamp((since - goes - stays) / comes);
      const a = FLIP.rests + (FLIP.swings - FLIP.rests) * clamp(up);
      mesh.rotation.y = k === 0 ? -a : a;
    });
  }

  /** The crossbow, drawn as far as it is, and the way it points. */
  private draw(world: Pinball): void {
    const { bow: stand, string } = this;
    stand.rotation.y = -world.aim;
    const { position } = string.geometry.attributes;
    const nock = BOW_TIP.z + 0.15 + 0.95 * easeOut(world.drawn);
    position.setXYZ(0, -BOW_TIP.x, 0.3, BOW_TIP.z);
    position.setXYZ(1, 0, 0.3, nock);
    position.setXYZ(2, BOW_TIP.x, 0.3, BOW_TIP.z);
    position.needsUpdate = true;
  }

  /** The cage turns as it rolls, with the hero upright in it, or head over heels. */
  private roll(world: Pinball, now: number): void {
    const { cage, gold: ballOf, halo, hero, shadow } = this;
    const { x, z } = world.cage;
    this.turn(cage, x - this.last.x, z - this.last.z, CAGE);
    this.last = { x, z };
    cage.position.set(x, CAGE, z);
    cage.scale.setScalar(CAGE);
    const hits = max(...world.drumAt, ...world.lionAt, ...world.flipAt);
    if (hits > this.bumped) {
      this.bumped = hits;
      this.thrownAt = now;
    }
    const u = clamp((now - this.thrownAt) / TUMBLES);
    const a = u < 1 ? 2 * PI * easeOut(u) : 0;
    hero.tumble(a);
    hero.seat(0, CAGE - WAIST + WAIST * (1 - cos(a)), WAIST * sin(a));

    const { gold: other } = world;
    ballOf.visible = halo.visible = other !== null;
    shadow.size = other ? 1.1 : 0;
    if (!other) return;
    this.turn(ballOf, other.x - this.lastGold.x, other.z - this.lastGold.z, gold.r);
    this.lastGold = { x: other.x, z: other.z };
    ballOf.position.set(other.x, gold.r, other.z);
    shadow.x = world.x + other.x;
    shadow.z = world.z + other.z;
    halo.position.set(other.x, 0.05, other.z);
    halo.scale.setScalar(0.95 + 0.1 * sin(now * 12));
    // (It has not long to go.)
    const left = world.goldUntil - world.t;
    halo.material.opacity = left < 1.5 ? 0.4 + 0.4 * sin(now * 26) : 0.7;
  }

  private turn(mesh: THREE.Object3D, dx: number, dz: number, r: number): void {
    const d = hypot(dx, dz);
    if (d < 1e-5 || d > 3) return;
    mesh.quaternion
      .premultiply(this.spin.setFromAxisAngle(this.axis.set(dz / d, 0, -dx / d), d / r))
      .normalize();
  }

  private lamps(world: Pinball, hall: Hall, now: number): void {
    const { bulbs, glows, m, tint } = this;
    const { t, lit, waveAt } = world;
    const woken = world.woken;
    const feast = t - world.gateAt < 1.6 || waveAt >= 0;
    const rim = hall.lamps.filter(({ of }) => of === "rim").length;
    hall.lamps.forEach((lamp, k) => {
      let { x, z } = lamp;
      let bright = 0.22;
      let color = AMBER;
      if (lamp.of === "rim") {
        // Lights that run round the table, faster the more there is to see.
        const pace = feast ? 3.2 : lit ? 1.7 : 0.55;
        const run = (((lamp.k * 5) / rim - now * pace) % 1) + 1;
        bright = 0.2 + 0.8 * (run % 1) ** 4;
        if (feast || lit) color = GILT;
      } else if (lamp.of === "drum" || lamp.of === "lion") {
        const since = t - (lamp.of === "drum" ? world.drumAt : world.lionAt)[lamp.k];
        bright = max(0.2, exp(-since * 4));
        if (since < 0.3) color = HIT;
      } else if (lamp.of === "gate") {
        if (lit || lamp.k < woken) {
          color = GILT;
          bright = lit ? 0.6 + 0.4 * sin(now * 14 + lamp.k * 1.3) : 0.95;
        }
      } else {
        // The way the crossbow points.
        const far = 1.5 + lamp.k * 0.62;
        x = sin(world.aim) * far;
        z = bow.z - cos(world.aim) * far;
        color = CYAN;
        bright = world.lies ? 0.35 + 0.65 * ((((now * 2.2 - lamp.k / LAMPS.aim) % 1) + 1) % 1) ** 2 : 0;
      }
      const shown = lamp.of === "aim" && !world.lies ? 0 : 1;
      m.makeScale(0.1 * shown, 1, 0.1 * shown).setPosition(x, 0.035, z);
      bulbs.setMatrixAt(k, m);
      bulbs.setColorAt(k, tint.copy(color).multiplyScalar(0.3 + 0.7 * bright));
      m.makeScale(0.34 * shown, 1, 0.34 * shown).setPosition(x, 0.045, z);
      glows.setMatrixAt(k, m);
      glows.setColorAt(k, tint.copy(color).multiplyScalar(max(0, bright - 0.25)));
    });
    for (const mesh of [bulbs, glows]) {
      mesh.count = hall.lamps.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** The light behind the cage. */
  private follow(world: Pinball, now: number): void {
    const { path, trail, tint } = this;
    const { x, z, vx, vz } = world.cage;
    if (world.lies) path.length = 0;
    else if (now >= this.pathAt || path.length === 0) {
      this.pathAt = now + TRAIL.every;
      path.unshift({ x, z, heat: clamp((hypot(vx, vz) - 3) / 8) });
      if (path.length > TRAIL.long) path.pop();
    }
    trail.visible = path.length > 2;
    if (!trail.visible) return;
    const { position, color } = trail.geometry.attributes;
    const row = clamp(world.row / 12);
    for (let k = 0; k < TRAIL.long; k++) {
      const at = path[min(k, path.length - 1)];
      const to = path[min(k + 1, path.length - 1)];
      const from = path[max(0, min(k - 1, path.length - 1))];
      const d = hypot(from.x - to.x, from.z - to.z) || 1;
      const fades = 1 - k / (TRAIL.long - 1);
      const [nx, nz] = [
        (-(from.z - to.z) / d) * TRAIL.wide * fades,
        ((from.x - to.x) / d) * TRAIL.wide * fades,
      ];
      position.setXYZ(2 * k, at.x + nx, 0.06, at.z + nz);
      position.setXYZ(2 * k + 1, at.x - nx, 0.06, at.z - nz);
      tint
        .copy(COLD)
        .lerp(HOT, row)
        .multiplyScalar(fades * fades * at.heat);
      color.setXYZ(2 * k, tint.r, tint.g, tint.b);
      color.setXYZ(2 * k + 1, tint.r, tint.g, tint.b);
    }
    position.needsUpdate = color.needsUpdate = true;
  }
}

/** All that stands on `table`. */
function hallOf(
  table: Table,
  solid: THREE.Material,
  skin: THREE.Material,
  face: THREE.Material,
  disc: THREE.BufferGeometry,
): Hall {
  const group = new THREE.Group();
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(BOARD.wide, BOARD.deep).rotateX(-PI / 2),
    new THREE.MeshLambertMaterial({ map: boardOf(table), alphaTest: 0.5 }),
  );
  board.position.set(0, 0.02, BOARD.z);
  group.add(board);
  const round = (
    { x, z, r }: Spot & { r: number },
    make: (r: number) => THREE.BufferGeometry,
    top: number,
  ) => {
    const body = new THREE.Group();
    const lid = new THREE.Mesh(disc, top === DRUM_HIGH ? skin : face);
    lid.scale.setScalar(r * (top === DRUM_HIGH ? 0.92 : 0.88));
    lid.position.y = top + 0.01;
    body.add(new THREE.Mesh(make(r), solid), lid);
    const glow: Lit = new THREE.Mesh(disc, lightMaterial(0));
    // (Amber: a drum that was struck glows, it does not turn white.)
    glow.material.color.setHex(top === DRUM_HIGH ? 0xff7a20 : 0xffa028);
    glow.scale.setScalar(r * 0.92);
    const ring = groundRing(0.9, 0.8);
    ring.material.color.setHex(top === DRUM_HIGH ? 0xff9a4a : 0xffd860);
    ring.position.set(x, 0.05, z);
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    holder.add(body, glow);
    group.add(holder, ring);
    return { body, glow, ring };
  };
  const drums = table.drums.map((d) => round(d, drumBody, DRUM_HIGH));
  const lions = table.lions.map((d) => round(d, lionBody, LION_HIGH));
  const shields = table.shields.map(({ ax, az, bx, bz }) => {
    const mesh = new THREE.Mesh(shieldRow(hypot(bx - ax, bz - az)), solid);
    // Its face is toward the table's middle, and it falls over backwards.
    const holder = new THREE.Group();
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    holder.position.set(mx, 0, mz);
    const across = Math.atan2(bz - az, bx - ax);
    const inward = -Math.sin(across) * -mx + cos(across) * -(mz + 1) > 0;
    holder.rotation.y = -across + (inward ? 0 : PI);
    holder.add(mesh);
    group.add(holder);
    return mesh;
  });
  const vee = chevron();
  const chevrons = table.arrows.map(({ x, z, dx, dz }) =>
    [0.72, 0, -0.72].map((off) => {
      const mesh: Lit = new THREE.Mesh(vee, lightMaterial(0.5));
      mesh.material.color.setHex(0x58e8c0);
      mesh.position.set(x - dx * off, 0.05, z - dz * off);
      mesh.rotation.y = Math.atan2(-dx, -dz);
      group.add(mesh);
      return mesh;
    }),
  );
  const door = new THREE.Group();
  door.position.set(table.gate.x, 0, table.gate.z);
  const curtain: Lit = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * gate.half - 0.3, 1.9).translate(0, 0.95, 0),
    curtainLight(),
  );
  const lamp = new THREE.IcosahedronGeometry(0.19, 1).scale(1, 1.25, 1);
  const lanterns = [-1, 1].map((s) => {
    const mesh: Lit = new THREE.Mesh(lamp, new THREE.MeshBasicMaterial());
    mesh.position.set(s * (gate.half + 0.45), 1.75, 0.1);
    return mesh;
  });
  door.add(new THREE.Mesh(gateBody(), solid), curtain, ...lanterns);
  group.add(door);
  return { group, drums, lions, shields, chevrons, curtain, lanterns, lamps: lampsOf(table) };
}

/** Threads of light between the gate's posts. */
function curtainLight(): THREE.MeshBasicMaterial {
  const material = lightMaterial(0.5);
  material.color.setHex(0xffd860);
  material.map = canvasTexture(24, 16, (g) => {
    for (let x = 0; x < 24; x++) {
      const k = 0.35 + 0.65 * Math.abs(sin(x * 2.1) * sin(x * 0.7 + 1));
      const fall = g.createLinearGradient(0, 0, 0, 16);
      fall.addColorStop(0, `rgba(255, 255, 255, ${(k * 0.5).toFixed(2)})`);
      fall.addColorStop(1, `rgba(255, 255, 255, ${k.toFixed(2)})`);
      g.fillStyle = fall;
      g.fillRect(x, 0, 1, 16);
    }
  });
  return material;
}

/** A front of gold with a long back. */
function waveLight(): THREE.MeshBasicMaterial {
  const material = lightMaterial(0.9);
  material.color.setHex(0xffc840);
  material.map = canvasTexture(1, 20, (g) => {
    for (let y = 0; y < 20; y++) {
      const k = y < 2 ? 1 : (1 - (y - 2) / 18) ** 2 * 0.7;
      g.fillStyle = `rgba(255, 255, 255, ${k.toFixed(2)})`;
      g.fillRect(0, y, 1, 1);
    }
  });
  return material;
}

function trailMesh(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  const geometry = new THREE.BufferGeometry();
  const dots = 2 * TRAIL.long;
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(dots * 3), 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(dots * 3), 3));
  const index: number[] = [];
  for (let k = 0; k < TRAIL.long - 1; k++)
    index.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2);
  geometry.setIndex(index);
  const material = lightMaterial(0.8);
  material.vertexColors = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}
