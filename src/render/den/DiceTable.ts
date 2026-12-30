import * as THREE from "three";
import { DICE_BETS, type Dice, type DiceBet, type Prize } from "../../content/den";
import { DIE_FACES } from "../../content/denIcons";
import { box, GOLD, painted, type Parts } from "../camp/solids";
import { Coins } from "./Coins";
import { artTexture, clamp01, eased, own, standing, type DenSet, type Shot } from "./kit";

const TOP = 1.02;
const FELT = 0x1f6a48;
const RIM = 0x6e3a22;
const LEATHER = 0x8a2436;
const HALF = 0.21;
/** Where the stake lies, where he sits behind his table, and where the player's own side of it is. */
const STAKE = new THREE.Vector3(-1.05, TOP + 0.02, 0.95);
const HOUSE = new THREE.Vector3(0.4, TOP + 0.6, -2.1);
const OWN = new THREE.Vector3(-1.5, TOP + 0.2, 2.6);
/** The cup's place on the table, and where he shakes it. */
const CUP = { rests: new THREE.Vector3(1.35, TOP, -0.75), shakes: new THREE.Vector3(0.55, TOP + 1.15, -1.1) };

/** How long he shakes it, throws, and how long the throw's hops take. */
const SHAKES = 0.95;
const TIPS = 0.22;
const HOPS = [
  { seconds: 0.4, high: 0.85, share: 0.52 },
  { seconds: 0.3, high: 0.42, share: 0.27 },
  { seconds: 0.2, high: 0.18, share: 0.14 },
  { seconds: 0.13, high: 0.05, share: 0.07 },
] as const;
const FLIGHT = HOPS.reduce((sum, h) => sum + h.seconds, 0);
/** How long a die that decides goes on turning on its corner, and one that does not. */
const TEASES = 1.9;
const SETTLES = 0.45;

const UP = new THREE.Vector3(0, 1, 0);
/** Which way the face with so many pips looks on a die that has not been turned. */
const NORMALS = [
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 0, -1),
  new THREE.Vector3(0, -1, 0),
];

/** A die's way from the cup to where it lies: `face` up at the end. */
interface Way {
  from: THREE.Vector3;
  to: THREE.Vector3;
  rests: THREE.Quaternion;
  axis: THREE.Vector3;
  turns: number;
  sets: number;
  /** How long it stands on its corner before it falls. */
  teases: number;
  hop: number;
}

export type ThrowNews = "shake" | "throw" | "hit" | "spin" | "still";

/** 骰盅: his table, the cup, and the dice that come out of it. */
export class DiceTable implements DenSet {
  readonly group = new THREE.Group();
  readonly shot: Shot = { x: -0.25, y: 1.45, z: -0.1, wide: 6.7, tall: 5.5, pitch: 36 };
  readonly coins = new Coins();
  readonly news: ThrowNews[] = [];
  private readonly cup = new THREE.Group();
  private readonly dice: THREE.Mesh[] = [];
  private ways: Way[] | null = null;
  private t = 0;
  private round = 0;
  private told = 0;
  private readonly q = new THREE.Quaternion();
  private readonly m = new THREE.Matrix4();
  private readonly glow: THREE.Mesh;

  constructor() {
    const parts: Parts = [
      painted(new THREE.CylinderGeometry(2.3, 2.3, 0.16, 10).translate(0, TOP - 0.1, 0), RIM),
      painted(new THREE.CylinderGeometry(2.08, 2.08, 0.05, 10).translate(0, TOP - 0.022, 0), FELT),
      painted(new THREE.CylinderGeometry(0.5, 0.75, TOP - 0.2, 8).translate(0, (TOP - 0.2) / 2, 0), RIM),
      painted(new THREE.CylinderGeometry(1.1, 1.2, 0.14, 10).translate(0, 0.07, 0), 0x4a2618),
      // What is painted on the cloth: where the dice fall, and where the stake goes.
      painted(
        new THREE.RingGeometry(1.12, 1.18, 28).rotateX(-Math.PI / 2).translate(0.1, TOP + 0.006, -0.1),
        GOLD,
      ),
      painted(
        new THREE.RingGeometry(0.42, 0.47, 20).rotateX(-Math.PI / 2).translate(STAKE.x, TOP + 0.006, STAKE.z),
        GOLD,
      ),
    ];
    for (let k = 0; k < 20; k++) {
      const a = (k / 20) * Math.PI * 2;
      parts.push(box(0.09, 0.05, 0.09, Math.sin(a) * 2.18, TOP - 0.01, Math.cos(a) * 2.18, GOLD));
    }
    this.group.add(standing(parts), this.coins.mesh);

    // A cup of leather with a rim of gold, its mouth below.
    const cup = standing([
      painted(new THREE.CylinderGeometry(0.3, 0.42, 0.86, 10, 1, false).translate(0, 0.43, 0), LEATHER),
      painted(new THREE.CylinderGeometry(0.44, 0.44, 0.1, 10).translate(0, 0.05, 0), GOLD),
      painted(new THREE.CylinderGeometry(0.36, 0.38, 0.07, 10).translate(0, 0.5, 0), GOLD),
      painted(new THREE.CylinderGeometry(0.32, 0.32, 0.07, 10).translate(0, 0.86, 0), GOLD),
    ]);
    this.cup.add(cup);
    this.cup.position.copy(CUP.rests);
    this.group.add(this.cup);

    const faces = [3, 4, 1, 6, 2, 5].map((n) => {
      // (Without the outline a drawing needs and a die has not.)
      const map = artTexture(DIE_FACES[n - 1]).clone();
      map.repeat.setScalar(7 / 9);
      map.offset.setScalar(1 / 9);
      return new THREE.MeshLambertMaterial({ map });
    });
    const cube = new THREE.BoxGeometry(HALF * 2, HALF * 2, HALF * 2);
    for (let k = 0; k < 3; k++) {
      const die = new THREE.Mesh(cube, faces);
      this.dice.push(die);
      this.group.add(die);
    }
    // Three that lie there from the last game.
    this.lay([1, 3, 6]);

    this.glow = new THREE.Mesh(
      new THREE.CircleGeometry(1.12, 28).rotateX(-Math.PI / 2).translate(0.1, TOP + 0.004, -0.1),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false }),
    );
    this.group.add(this.glow);
  }

  get busy(): boolean {
    return this.ways !== null;
  }

  /** The stake is laid down. */
  bet(prize: Prize, size: number): void {
    this.coins.clear();
    this.coins.pour(prize, 3 + size * 2, OWN, STAKE, 0.25, 0.7);
  }

  /** He shakes the cup, and this comes out of it. `bet`: what the player hopes for (the last die makes them wait). */
  throw(dice: Dice, bet: DiceBet): void {
    const { wins } = DICE_BETS[bet];
    const could = new Set([1, 2, 3, 4, 5, 6].map((n) => wins([dice[0], dice[1], n])));
    this.round++;
    this.t = 0;
    this.told = 0;
    let sets = SHAKES + TIPS;
    this.ways = dice.map((face, k) => {
      const seed = this.round * 7 + k;
      const to = new THREE.Vector3(
        0.1 + [-0.55, 0.62, 0.02][k] + (own(seed, 1) - 0.5) * 0.24,
        TOP,
        -0.1 + [0.2, 0.12, -0.52][k] + (own(seed, 2) - 0.5) * 0.24,
      );
      const way: Way = {
        from: CUP.shakes.clone().add(new THREE.Vector3(-0.3, -0.35, 0.35)),
        to,
        rests: restingAs(face, (own(seed, 3) - 0.5) * 1.1),
        axis: new THREE.Vector3(own(seed, 4) + 0.3, own(seed, 5) * 0.4, own(seed, 6) - 0.5).normalize(),
        turns: 5 + own(seed, 7) * 3,
        sets,
        teases: k < 2 ? 0 : could.size > 1 ? TEASES : SETTLES,
        hop: -1,
      };
      sets += 0.13;
      return way;
    });
    for (const die of this.dice) die.visible = false;
    this.news.push("shake");
  }

  /** What the round came to: the stake grows by as many coins, or goes to the house. */
  settle(prize: Prize, coins: number): void {
    if (coins === 0) this.coins.sweep(HOUSE, 0.35, 0.2);
    else {
      this.coins.pour(prize, coins, HOUSE, STAKE, Math.min(1.1, 0.3 + coins * 0.02), 1.2);
      this.coins.sweep(OWN, 0.6, 1.5 + coins * 0.02);
      this.shines = 1;
    }
  }
  private shines = 0;

  update(dt: number): void {
    this.coins.update(dt);
    this.shines = Math.max(0, this.shines - dt * 0.5);
    (this.glow.material as THREE.MeshBasicMaterial).opacity = this.shines * 0.35;
    if (!this.ways) return;
    this.t += dt;
    this.shake();
    let still = true;
    this.ways.forEach((way, k) => {
      if (!this.roll(way, this.dice[k])) still = false;
    });
    if (still) {
      this.ways = null;
      this.news.push("still");
    }
  }

  /** The cup in his hands: up, shaken, tipped out, and back to its place. */
  private shake(): void {
    const { cup, t } = this;
    const { rests, shakes } = CUP;
    const lifts = eased(t / 0.22);
    const back = eased((t - SHAKES - TIPS - 0.25) / 0.4);
    const rattles = t > 0.2 && t < SHAKES ? 1 : 0;
    cup.position.lerpVectors(rests, shakes, lifts * (1 - back));
    cup.position.x += rattles * 0.1 * Math.sin(t * 46);
    cup.position.y += rattles * 0.09 * Math.sin(t * 58 + 1);
    const tips = eased((t - SHAKES) / TIPS) * (1 - back);
    // (While he shakes it its mouth is up; it tips over toward the player.)
    cup.rotation.set(
      (1 - tips) * Math.PI * lifts * (1 - back) + tips * 1.9,
      0,
      rattles * 0.14 * Math.sin(t * 41),
    );
    if (t >= SHAKES && this.told < 1) {
      this.told = 1;
      this.news.push("throw");
    }
  }

  /** One die on its way at the clock's time; true: it lies still. */
  private roll(way: Way, die: THREE.Mesh): boolean {
    const t = this.t - way.sets;
    if (t < 0) return false;
    die.visible = true;
    let since = t;
    let share = 0;
    let high = 0;
    let hop = 0;
    for (const h of HOPS) {
      const u = clamp01(since / h.seconds);
      share += h.share * u;
      if (u < 1) {
        high = 4 * h.high * u * (1 - u);
        break;
      }
      since -= h.seconds;
      hop++;
    }
    if (hop > way.hop) {
      if (hop > 0 && way.hop >= 0) this.news.push("hit");
      way.hop = hop;
      if (hop === HOPS.length && way.teases > SETTLES) this.news.push("spin");
    }
    const flown = clamp01(t / FLIGHT);
    die.position.lerpVectors(way.from, way.to, share);
    const spin = clamp01((t - FLIGHT) / Math.max(way.teases, 1e-3));
    if (way.teases === 0) this.q.setFromAxisAngle(way.axis, way.turns * (1 - flown) ** 1.7);
    else {
      // On its corner like a top: slower and slower, and then it falls over.
      const top = way.turns * (1 - flown) ** 1.7;
      const falls = 1 - eased((spin - 0.72) / 0.28);
      const leans = 0.86 * eased((flown - 0.55) / 0.45) * falls;
      const round = 17 * (1 - spin) ** 1.6;
      this.q.setFromAxisAngle(UP, -round).multiply(LEAN.setFromAxisAngle(CORNER, leans));
      this.q.multiply(LEAN.setFromAxisAngle(way.axis, top));
    }
    die.quaternion.copy(this.q).multiply(way.rests);
    // However it is turned, its lowest corner is on the table (or so high above it).
    this.m.makeRotationFromQuaternion(die.quaternion);
    const e = this.m.elements;
    const table = TOP + HALF * (Math.abs(e[1]) + Math.abs(e[5]) + Math.abs(e[9]));
    const from =
      Math.max(0, way.from.y - TOP) * (1 - share) * (hop === 0 ? 1 - clamp01(t / HOPS[0].seconds) : 0);
    die.position.y = table + high + from;
    return t >= FLIGHT + way.teases;
  }

  private lay(dice: Dice): void {
    dice.forEach((face, k) => {
      this.dice[k].quaternion.copy(restingAs(face, own(k, 3) - 0.5));
      this.dice[k].position.set(0.1 + [-0.55, 0.62, 0.02][k], TOP + HALF, -0.1 + [0.2, 0.12, -0.52][k]);
    });
  }
}

const LEAN = new THREE.Quaternion();
const CORNER = new THREE.Vector3(1, 0, 1).normalize();

/** A die that lies with `face` up, turned by `yaw`. */
function restingAs(face: number, yaw: number): THREE.Quaternion {
  const q = new THREE.Quaternion().setFromUnitVectors(NORMALS[face - 1], UP);
  return q.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, yaw));
}
