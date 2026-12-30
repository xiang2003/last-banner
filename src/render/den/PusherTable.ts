import * as THREE from "three";
import { TOKEN_ART } from "../../content/denIcons";
import { PUSHER, TOKENS, type TokenId } from "../../content/pusher";
import type { Piece, Pusher, PusherNews } from "../../game/den/pusher";
import { ball, box, cone, DARK_WOOD, GOLD, painted, paintedBy, type Parts } from "../camp/solids";
import { Bits } from "./Bits";
import { Figure, type Load } from "./Figure";
import { eased, merged, own, standing, type DenSet, type Shot } from "./kit";
import { PlushShop, tallOf, waistOf } from "./Plush";
import { Pops } from "./Pops";

/** Where the machine stands in the tent, and how high its table is over the floor (m). */
export const STAND = { x: 20.6, z: 0, foot: 0.82 } as const;
const { wide, back, front, open, shelf } = PUSHER;
/** The tray in front, and the house's on either side: how deep they are. */
const TRAY = { floor: -0.44, from: front + 0.08, to: front + 0.72 } as const;
const SIDE = 0.3;
const LACQUER = 0x8a2436;
const LACQUER_DARK = 0x5c1626;
const BRASS = 0xd8a848;
const JADE = 0x1e5a4a;
const NIGHT = 0x2c1a3c;
const DARK = 0x140c18;
const MOST = 460;
const SPARKS = [0xffe27a, 0xffffff, 0xffc93a];
const LAMP_ON = [0xffe27a, 0xff9a5a, 0xffffff] as const;
/** How far behind the shelf's face whoever pushes it stands. */
const BEHIND = 2.02;

function cabinet(): Parts {
  const [deep, middle] = [TRAY.to - back + 0.1, (TRAY.to + back) / 2];
  const parts: Parts = [
    box(wide * 2 + SIDE * 2 + 0.2, 0.42, deep, 0, -0.62, middle, LACQUER),
    box(wide * 2 + SIDE * 2 + 0.3, 0.1, deep + 0.1, 0, -0.79, middle, DARK_WOOD),
    // The table, and what it stands on.
    box(wide * 2, 0.05, front - back, 0, -0.025, (front + back) / 2, JADE),
    box(wide * 2, 0.36, 0.08, 0, -0.23, front - 0.05, LACQUER_DARK),
    box(wide * 2, 0.05, 0.05, 0, -0.03, front + 0.01, BRASS),
    // The tray, its lip, and a line of studs along it.
    box(
      wide * 2 + SIDE * 2,
      0.05,
      TRAY.to - TRAY.from + 0.1,
      0,
      TRAY.floor,
      (TRAY.from + TRAY.to) / 2,
      0x3a2030,
    ),
    box(wide * 2 + SIDE * 2 + 0.2, 0.36, 0.1, 0, TRAY.floor + 0.12, TRAY.to + 0.06, LACQUER),
    box(wide * 2 + SIDE * 2 + 0.24, 0.06, 0.14, 0, TRAY.floor + 0.32, TRAY.to + 0.06, BRASS),
  ];
  for (const side of [-1, 1]) {
    parts.push(
      // A wall as far as it goes; then the hole that is the house's.
      box(0.12, 0.62, open - back, side * (wide + 0.06), 0.28, (open + back) / 2, LACQUER),
      box(0.18, 0.06, open - back + 0.04, side * (wide + 0.06), 0.61, (open + back) / 2, BRASS),
      box(SIDE, 0.6, open - back, side * (wide + SIDE / 2 + 0.06), -0.1, (open + back) / 2, LACQUER_DARK),
      box(
        SIDE,
        0.04,
        TRAY.from - open,
        side * (wide + SIDE / 2),
        TRAY.floor + 0.02,
        (TRAY.from + open) / 2,
        DARK,
      ),
      box(0.1, 0.62, TRAY.to - open + 0.1, side * (wide + SIDE + 0.05), -0.14, (TRAY.to + open) / 2, LACQUER),
      box(0.16, 0.06, TRAY.to - open + 0.14, side * (wide + SIDE + 0.05), 0.19, (TRAY.to + open) / 2, BRASS),
      box(
        0.06,
        0.4,
        TRAY.to - TRAY.from + 0.08,
        side * wide,
        TRAY.floor + 0.16,
        (TRAY.from + TRAY.to) / 2,
        BRASS,
      ),
      // What the back wall hangs on.
      box(0.16, 1.5, 0.16, side * (wide + 0.1), 0.66, back - 0.06, BRASS),
      ball(0.13, side * (wide + 0.1), 1.5, back - 0.06, GOLD),
    );
  }
  // The back wall holds the coins while the shelf goes: a painted range of golden mountains.
  const wall = back - 0.05;
  parts.push(box(wide * 2 + 0.1, 0.86, 0.08, 0, shelf.high + 0.44, wall, NIGHT));
  const peak = (x: number, w: number, h: number, z: number, color: number, snow: number): void => {
    const foot = shelf.high + 0.02;
    const shape = new THREE.Shape([
      new THREE.Vector2(x - w, foot),
      new THREE.Vector2(x + w, foot),
      new THREE.Vector2(x, foot + h),
    ]);
    const top = new THREE.Shape([
      new THREE.Vector2(x - w * 0.3, foot + h * 0.7),
      new THREE.Vector2(x + w * 0.3, foot + h * 0.7),
      new THREE.Vector2(x, foot + h),
    ]);
    parts.push(
      painted(new THREE.ShapeGeometry(shape).translate(0, 0, wall + 0.045 + z), color),
      painted(new THREE.ShapeGeometry(top).translate(0, 0, wall + 0.05 + z), snow),
    );
  };
  for (const [x, w, h] of [
    [-1.25, 0.6, 0.55],
    [-0.35, 0.7, 0.66],
    [0.6, 0.62, 0.58],
    [1.35, 0.5, 0.5],
  ])
    peak(x, w, h, 0, 0x7a4a2a, 0xb8782e);
  for (const [x, w, h] of [
    [-0.85, 0.7, 0.46],
    [0.15, 0.85, 0.58],
    [1.05, 0.7, 0.42],
  ])
    peak(x, w, h, 0.01, 0xc8882a, 0xffe07a);
  parts.push(
    painted(new THREE.CircleGeometry(0.15, 14).translate(-1.35, 0.98, wall + 0.042), 0xff8a5a),
    box(wide * 2 + 0.3, 0.09, 0.16, 0, shelf.high + 0.9, wall, BRASS),
    // The rail the spout runs on.
    box(wide * 2 + 0.3, 0.05, 0.05, 0, 1.5, back + 0.12, BRASS),
  );
  return parts;
}

/** The shelf that goes to and fro; its face is at z = 0. */
function board(): Parts {
  const long = 1.62;
  const parts: Parts = [
    box(wide * 2 - 0.02, shelf.high - 0.02, long, 0, shelf.high / 2 - 0.01, -long / 2, LACQUER_DARK),
    box(wide * 2 - 0.02, 0.02, long, 0, shelf.high - 0.01, -long / 2, 0x6e3a2a),
    box(wide * 2 - 0.02, 0.05, 0.03, 0, shelf.high - 0.03, 0, BRASS),
    box(wide * 2 - 0.02, 0.04, 0.03, 0, 0.03, 0, BRASS),
    // The beam it is pushed by.
    box(wide * 2 + 0.1, 0.12, 0.12, 0, shelf.high + 0.32, -long - 0.06, DARK_WOOD),
    box(0.12, 0.44, 0.12, -1.2, shelf.high + 0.12, -long - 0.02, DARK_WOOD),
    box(0.12, 0.44, 0.12, 1.2, shelf.high + 0.12, -long - 0.02, DARK_WOOD),
  ];
  for (let k = 0; k < 9; k++)
    parts.push(ball(0.045, -1.52 + k * 0.38, shelf.high / 2, 0.01, k % 2 ? 0xe04a5a : GOLD, 0));
  return parts;
}

/** A coin with a square hole, lying: its rim dark, or a heap of them would be one yellow patch. */
function cash(r: number, h: number): THREE.BufferGeometry {
  const sides = 12;
  const ring = (inner: number, outer: number): THREE.BufferGeometry =>
    new THREE.RingGeometry(inner, outer, sides).rotateX(-Math.PI / 2).translate(0, h, 0);
  const hole = new THREE.PlaneGeometry(r * 0.5, r * 0.5).rotateX(-Math.PI / 2).translate(0, h + 0.002, 0);
  return merged([
    painted(ring(r * 0.8, r), 0xa86a14),
    painted(ring(0, r * 0.8), 0xffce42),
    painted(hole, 0x6a3c10),
    painted(new THREE.CylinderGeometry(r, r, h, sides, 1, true).translate(0, h / 2, 0), 0xc88420),
  ]);
}

const CHESTS: Readonly<Record<"wood" | "iron" | "gold", readonly [number, number, number]>> = {
  wood: [0x96602e, 0x6a7080, 0xd8dce8],
  iron: [0x7c88a0, 0x3e4660, 0xffd24a],
  gold: [0xffc832, 0xb8303e, 0x7ae0ff],
};

/** What a token looks like, standing at the middle of its foot. */
function token(id: Exclude<TokenId, "coin" | "doll">): THREE.Mesh {
  const { r, h } = TOKENS[id];
  if (id === "bell")
    return standing([
      painted(new THREE.CylinderGeometry(r * 0.45, r * 0.95, h * 0.62, 10).translate(0, h * 0.36, 0), GOLD),
      ball(r * 0.46, 0, h * 0.68, 0, GOLD),
      painted(new THREE.CylinderGeometry(r, r, h * 0.1, 10).translate(0, h * 0.06, 0), 0xc8881c),
      ball(r * 0.2, 0, h * 0.98, 0, 0xe04a5a),
      box(r * 1.5, h * 0.1, r * 0.3, 0, h * 0.82, 0, 0xe04a5a),
    ]);
  if (id === "crown")
    return standing([
      painted(new THREE.CylinderGeometry(r, r * 0.88, h * 0.5, 10, 1, true).translate(0, h * 0.25, 0), GOLD),
      painted(new THREE.CylinderGeometry(r * 0.9, r * 0.8, h * 0.4, 10).translate(0, h * 0.2, 0), 0xb8303e),
      ...Array.from({ length: 5 }, (_, k) => {
        const turn = (k / 5) * Math.PI * 2 + Math.PI / 2;
        const [x, z] = [Math.cos(turn) * r * 0.9, Math.sin(turn) * r * 0.9];
        return [cone(r * 0.3, h * 0.7, x, h * 0.42, z, GOLD, 4), ball(r * 0.17, x, h * 1.12, z, 0x7ae0ff, 0)];
      }).flat(),
    ]);
  const [body, trim, lock] = CHESTS[id];
  const [w, d, low] = [r * 1.75, r * 1.25, h * 0.5];
  return standing([
    box(w, low, d, 0, low / 2, 0, body),
    paintedBy(
      new THREE.CylinderGeometry(d / 2, d / 2, w, 8, 1, false, 0, Math.PI)
        .rotateZ(Math.PI / 2)
        .scale(1, 0.85, 1)
        .translate(0, low, 0),
      () => body,
    ),
    box(w * 1.04, h * 0.1, d * 1.05, 0, low, 0, trim),
    box(w * 0.1, low, d * 1.05, -w * 0.36, low / 2, 0, trim),
    box(w * 0.1, low, d * 1.05, w * 0.36, low / 2, 0, trim),
    box(w * 0.2, h * 0.26, 0.03, 0, low, d * 0.53, lock),
  ]);
}

/** 推金山: the table, its shelf and who pushes it, and everything that lies there. */
export class PusherTable implements DenSet {
  readonly group = new THREE.Group();
  readonly shot: Shot = {
    x: STAND.x,
    y: STAND.foot + 0.28,
    z: -0.05,
    wide: 5.75,
    tall: 4.65,
    pitch: 50,
    must: 4.6,
  };
  game: Pusher | null = null;
  private readonly shelf = standing(board());
  private readonly coins: THREE.InstancedMesh;
  private readonly tokens = new Map<Piece, THREE.Object3D>();
  private readonly inside = new THREE.Group();
  private readonly spout: THREE.Mesh;
  private readonly bits = new Bits();
  private readonly pops = new Pops(6);
  private readonly pushers: Figure[];
  private readonly lamps: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly tint = new THREE.Color();
  private face = 0;
  /** 0–1: what was won is being fetched from the tray. */
  private swept = 1;
  private party = 0;

  constructor(
    load: Load,
    private readonly shop: PlushShop,
    fresh: (object: THREE.Object3D) => void,
  ) {
    const { group, inside } = this;
    group.position.set(STAND.x, STAND.foot, STAND.z);
    this.coins = new THREE.InstancedMesh(
      cash(TOKENS.coin.r, TOKENS.coin.h),
      new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
      MOST,
    );
    this.coins.frustumCulled = false;
    this.coins.count = 0;
    this.coins.setColorAt(0, this.tint);
    this.spout = standing([
      painted(new THREE.CylinderGeometry(0.17, 0.07, 0.24, 8).translate(0, 0.02, 0), BRASS),
      painted(new THREE.CylinderGeometry(0.19, 0.17, 0.06, 8).translate(0, 0.16, 0), GOLD),
      ball(0.19, 0, 0.3, 0, 0x9a6a3a),
      cone(0.1, 0.16, 0, 0.44, 0, 0x9a6a3a, 7),
      box(0.16, 0.05, 0.16, 0, 0.46, 0, 0xe04a5a),
    ]);
    // Two of the biggest he could get for the money.
    this.pushers = [-0.92, 0.92].map((x) =>
      new Figure(load, { kind: "enemy", id: "ogreMercenary" }, 0.92, undefined, fresh).at(x, 0, -STAND.foot),
    );
    this.lamps = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.045, 1),
      new THREE.MeshBasicMaterial(),
      19,
    );
    for (let k = 0; k < 19; k++) {
      this.o.position.set(-2.07 + k * 0.23, TRAY.floor + 0.14, TRAY.to + 0.13);
      this.o.updateMatrix();
      this.lamps.setMatrixAt(k, this.o.matrix);
      this.lamps.setColorAt(k, this.tint.setHex(LAMP_ON[0]));
    }
    group.add(standing(cabinet()), this.shelf, inside, this.coins, this.spout, this.lamps);
    group.add(this.bits.mesh, this.pops.group, ...this.pushers.map(({ object }) => object));
  }

  hear(news: PusherNews): void {
    const { bits, pops } = this;
    if (news.kind === "over") {
      this.swept = 0;
      return;
    }
    if (news.kind === "rain") this.party = 1.6;
    if (news.kind !== "fell") return;
    const { piece, mine } = news;
    if (piece.id === "coin") {
      if (mine)
        bits.burst(1, piece.x, 0, front + 0.1, SPARKS, { speed: 0.6, up: 0.8, size: 0.035, life: 0.35 });
      return;
    }
    if (!mine) return;
    this.party = 1.2;
    const at = new THREE.Vector3(Math.max(-1.4, Math.min(1.4, piece.x)), 0.1, TRAY.from + 0.3);
    bits.burst(18, at.x, 0, at.z, SPARKS, { speed: 1.6, up: 2.4, size: 0.06, life: 0.8 });
    if (piece.id !== "doll") pops.show(TOKEN_ART[piece.id], at, 0.25, 0.42, 1.2, 0.5);
  }

  update(dt: number, now: number): void {
    const { game, o, tint } = this;
    this.bits.update(dt);
    this.pops.update(dt);
    this.party = Math.max(0, this.party - dt);
    this.swept = Math.min(1, this.swept + dt / 0.7);
    this.shine(now);
    const face = game?.face ?? -0.4;
    const speed = dt > 0 ? (face - this.face) / dt : 0;
    this.face = face;
    this.shelf.position.z = face;
    this.pushers.forEach((figure, k) => {
      figure.object.position.z = face - BEHIND - (k ? 0.05 : 0);
      if (game?.busy) figure.keep("Walk", Math.max(-1.6, Math.min(1.6, speed * 2.2)));
      else figure.keep("Idle1", 1);
      figure.update(dt);
    });
    if (!game) return;
    this.spout.position.set(game.spout, 1.42, PUSHER.pours);
    this.spout.rotation.z = game.phase === "pour" && game.pours ? Math.sin(now * 38) * 0.06 : 0;

    let n = 0;
    const lie = (piece: Piece, x: number, y: number, z: number, scale = 1, flat = false): void => {
      if (n >= MOST) return;
      const { turn, key } = piece;
      const { out, roll } = flat ? { out: null, roll: 0 } : piece;
      o.position.set(x, y, z);
      o.rotation.set(out?.mine ? roll : 0, turn, out && !out.mine ? -Math.sign(x) * roll : 0);
      o.scale.setScalar(scale);
      o.updateMatrix();
      this.coins.setMatrixAt(n, o.matrix);
      // (Whatever lies deeper is darker, and now and then one of them glints.)
      const deep = piece.y > shelf.high - 0.03 && z < face ? piece.y - shelf.high : piece.y;
      const glint = Math.max(0, Math.sin(now * 1.9 + key * 2.4) - 0.985) * 60;
      const light = (0.74 + 0.26 * Math.min(1, Math.max(0, deep) / 0.1)) * (0.88 + own(key) * 0.24) + glint;
      this.coins.setColorAt(n++, tint.setRGB(light, light, light * (1 + glint * 0.6)));
    };
    for (const piece of game.pieces) {
      if (piece.id === "coin") {
        if (!piece.out?.mine || piece.y > TRAY.floor + 0.05) lie(piece, piece.x, piece.y, piece.z);
      } else this.stand(piece, now);
    }
    // What lies in the tray, and is fetched at the end.
    const away = eased(this.swept * 1.2);
    if (away < 1 || game.busy)
      game.won.forEach((piece, k) => {
        if (piece.id !== "coin" || piece.y > TRAY.floor + 0.05) return;
        const u = game.busy ? 0 : eased(this.swept * 1.5 - own(piece.key, 4) * 0.5);
        const z = TRAY.from + 0.08 + own(piece.key, 1) * (TRAY.to - TRAY.from - 0.18);
        const y = TRAY.floor + 0.03 + Math.floor(k / 30) * TOKENS.coin.h + own(piece.key, 2) * 0.03;
        const x = Math.max(-wide - 0.2, Math.min(wide + 0.2, piece.x));
        lie(
          piece,
          x + (2.4 - x) * u,
          y + 2.6 * u + Math.sin(u * 3.14) * 0.5,
          z - 1.4 * u,
          1 - u * 0.75,
          true,
        );
      });
    this.coins.count = n;
    this.coins.instanceMatrix.needsUpdate = true;
    if (this.coins.instanceColor) this.coins.instanceColor.needsUpdate = true;
    for (const [piece, object] of this.tokens)
      if (!game.pieces.includes(piece)) {
        object.removeFromParent();
        this.tokens.delete(piece);
      }
  }

  /** A token where it lies: a doll looks at whoever plays. */
  private stand(piece: Piece, now: number): void {
    const { inside, tokens, shop } = this;
    const { id, doll, x, y, z, turn, out, roll } = piece;
    if (id === "coin") return;
    let object = tokens.get(piece);
    if (!object) {
      object = doll ? shop.doll(doll) : token(id as Exclude<TokenId, "coin" | "doll">);
      tokens.set(piece, object);
      inside.add(object);
    }
    if (doll) {
      const scale = (TOKENS.doll.h * 1.35) / tallOf(doll);
      shop.dress(object as THREE.Mesh);
      PlushShop.light(object as THREE.Mesh, z > front - 0.35);
      object.scale.setScalar(scale);
      object.position.set(x, y + waistOf(doll) * scale, z);
      object.rotation.set(0, Math.sin(turn) * 0.6, 0);
    } else {
      object.position.set(x, y, z);
      object.rotation.set(0, id === "crown" ? now * 0.8 : Math.sin(turn) * 0.5, 0);
    }
    if (out) object.rotation[out.mine ? "x" : "z"] = out.mine ? roll : -Math.sign(x) * roll;
  }

  private shine(now: number): void {
    const { lamps, tint } = this;
    const speed = this.party > 0 ? 10 : 2.4;
    for (let k = 0; k < lamps.count; k++) {
      const on = (Math.floor(now * speed) + k) % 3;
      tint.setHex(LAMP_ON[on]);
      if (on !== 0 && this.party <= 0) tint.multiplyScalar(0.4);
      lamps.setColorAt(k, tint);
    }
    lamps.instanceColor!.needsUpdate = true;
  }
}
