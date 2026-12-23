import * as THREE from "three";
import { CHESS } from "../content/rifts";
import type { Hero } from "../game/Hero";
import { Chess, CHESS_HALF } from "../game/rift/Chess";
import type { World } from "../game/rift/world";

/** The two colours of the board and of the pieces that stand round it, and its rim. */
const PALE = 0xd2d8e8;
const DARK = 0x51628c;
const RIM = 0xc89a48;
/** The squares pieces are about to land on, and the one the king flees to. */
const DANGER = new THREE.Color(0xff5a24);
const ROYAL = new THREE.Color(0xffd65a);
/** Texels to a square. */
const GRAIN = 18;

/** Four squares of slightly worn stone, to be repeated. */
function boardTexture(): THREE.DataTexture {
  const side = GRAIN * 2;
  const data = new Uint8Array(side * side * 4);
  const pale = new THREE.Color(PALE).convertLinearToSRGB();
  const dark = new THREE.Color(DARK).convertLinearToSRGB();
  for (let k = 0; k < side * side; k++) {
    const x = k % side;
    const y = Math.floor(k / side);
    const base = Math.floor(x / GRAIN) === Math.floor(y / GRAIN) ? pale : dark;
    // A fine seam round every square.
    const seam = x % GRAIN === 0 || y % GRAIN === 0 ? 0.88 : 1;
    const worn = seam * (0.965 + 0.07 * (Math.abs(Math.sin(k * 12.9898) * 43758.5453) % 1));
    data.set([base.r * worn * 255, base.g * worn * 255, base.b * worn * 255, 255], k * 4);
  }
  const texture = new THREE.DataTexture(data, side, side);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.setScalar(CHESS.side / 2);
  texture.needsUpdate = true;
  return texture;
}

type Outline = readonly (readonly [number, number])[];
/** Half the outlines of the turned pieces: radius and height. */
const PAWN: Outline = [
  [0.62, 0],
  [0.62, 0.14],
  [0.44, 0.26],
  [0.25, 0.5],
  [0.19, 0.95],
  [0.35, 1.02],
  [0.2, 1.1],
  [0.31, 1.24],
  [0.34, 1.4],
  [0.25, 1.58],
  [0, 1.66],
];
const ROOK: Outline = [
  [0.66, 0],
  [0.66, 0.16],
  [0.48, 0.3],
  [0.36, 0.6],
  [0.33, 1.25],
  [0.5, 1.35],
  [0.5, 1.7],
  [0.36, 1.7],
  [0.36, 1.55],
  [0, 1.55],
];
const BISHOP: Outline = [
  [0.64, 0],
  [0.64, 0.14],
  [0.46, 0.28],
  [0.24, 0.7],
  [0.19, 1.3],
  [0.36, 1.38],
  [0.2, 1.46],
  [0.34, 1.72],
  [0.26, 2],
  [0.09, 2.18],
  [0.11, 2.28],
  [0, 2.36],
];
/** Where they stand (m from the middle of the board), which, how big, and of which colour. */
const GIANTS: readonly { outline: Outline; spots: readonly (readonly [number, number, number, number])[] }[] =
  [
    {
      outline: PAWN,
      spots: [
        [-3.2, -12.6, 3, PALE],
        [3.4, -12.9, 3, DARK],
        [-15.6, 2.4, 3, DARK],
        [15.8, 3, 3, PALE],
      ],
    },
    {
      outline: ROOK,
      spots: [
        [-9.6, -13, 3.1, DARK],
        [15.4, -4.6, 3.1, DARK],
      ],
    },
    {
      outline: BISHOP,
      spots: [
        [9.6, -13.2, 3, PALE],
        [-15.4, -4.8, 3, PALE],
      ],
    },
  ];

function giants(): THREE.InstancedMesh[] {
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  return GIANTS.map(({ outline, spots }) => {
    const turned = new THREE.LatheGeometry(
      outline.map(([r, y]) => new THREE.Vector2(r, y)),
      14,
    );
    const mesh = new THREE.InstancedMesh(turned, new THREE.MeshLambertMaterial(), spots.length);
    spots.forEach(([x, z, size, hue], k) => {
      mesh.setMatrixAt(k, m.makeScale(size, size, size).setPosition(x, 0, z));
      mesh.setColorAt(k, color.setHex(hue));
    });
    mesh.computeBoundingSphere();
    return mesh;
  });
}

/** Flat squares on the board, `opacity` of them to be seen. */
function squares(opacity: number): THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const flat = new THREE.PlaneGeometry(CHESS.cell, CHESS.cell).rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false });
  const mesh = new THREE.InstancedMesh(flat, material, CHESS.pieces + 1);
  mesh.setColorAt(0, DANGER);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/** 棋盤王國: the board with its giant pieces round it, and the squares that light up. */
export class ChessView {
  readonly group = new THREE.Group();
  private readonly lit = squares(0.42);
  private readonly due = squares(0.62);
  private readonly m = new THREE.Matrix4();

  constructor(private readonly hero: Hero) {
    const wide = CHESS_HALF * 2;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(wide, wide).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ map: boardTexture() }),
    );
    board.position.y = 0.012;
    const rim = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.24, 1),
      new THREE.MeshLambertMaterial({ color: RIM }),
      4,
    );
    const out = CHESS_HALF + 0.2;
    [
      [0, -out, wide + 0.8, 0.4],
      [0, out, wide + 0.8, 0.4],
      [-out, 0, 0.4, wide],
      [out, 0, 0.4, wide],
    ].forEach(([x, z, w, d], k) => rim.setMatrixAt(k, this.m.makeScale(w, 1, d).setPosition(x, 0.12, z)));
    // Over the shadows, under whoever stands there.
    this.lit.position.y = 0.03;
    this.due.position.y = 0.034;
    this.group.add(board, rim, ...giants(), this.lit, this.due);
    this.group.visible = false;
  }

  update(world: World | null, now: number): void {
    const { group, hero } = this;
    if (!(world instanceof Chess)) {
      if (!group.visible) return;
      group.visible = false;
      hero.seat(0, 0, 0);
      return;
    }
    group.visible = true;
    group.position.set(world.x, 0, world.z);
    hero.seat(0, world.height(now), 0);
    this.light(world, now);
  }

  /** The nearer they are to landing, the fuller the square. */
  private light(world: Chess, now: number): void {
    const { lit, due, m } = this;
    const grown = world.due(now);
    let n = 0;
    for (const { to, rank } of world.pieces) {
      if (to < 0) continue;
      const { x, z } = world.middle(to);
      const color = rank === "king" ? ROYAL : DANGER;
      lit.setMatrixAt(n, m.makeScale(0.94, 1, 0.94).setPosition(x - world.x, 0, z - world.z));
      due.setMatrixAt(n, m.makeScale(0.94 * grown, 1, 0.94 * grown).setPosition(x - world.x, 0, z - world.z));
      lit.setColorAt(n, color);
      due.setColorAt(n, color);
      n++;
    }
    for (const mesh of [lit, due]) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = n > 0;
    }
  }
}
