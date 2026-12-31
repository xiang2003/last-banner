import * as THREE from "three";
import { PINBALL } from "../content/rifts";
import { onArch, pinsOf, type Table } from "../game/rift/pinTable";

/** Dots a metre, on what is painted for the table. */
const DOT = 16;
const { wide: W, sides, joint, pit, bow, gate } = PINBALL;
const TOP = PINBALL.round - PINBALL.arch;
/** The board's size and its middle (m). */
export const BOARD = { wide: 2 * W, deep: pit.z - TOP, z: (pit.z + TOP) / 2 };

const VERDIGRIS = "#17363c";
const DEEP = "#11282e";
const PALE = "#1f4a50";
const GILT = "#c8963a";
const DIM = "#7a6330";

/** The rim from the left side over the round top and down into the pit (m), a closed line. */
export const OUTLINE: readonly { x: number; z: number }[] = [
  ...Array.from({ length: 15 }, (_, k) => onArch(k / 14)),
  { x: W, z: sides },
  { x: joint.x, z: joint.z },
  { x: pit.x, z: pit.z },
  { x: -pit.x, z: pit.z },
  { x: -joint.x, z: joint.z },
  { x: -W, z: sides },
];

export function canvasTexture(
  width: number,
  height: number,
  paint: (g: CanvasRenderingContext2D) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = texture.minFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function trace(g: CanvasRenderingContext2D, inset = 0): void {
  g.beginPath();
  for (const { x, z } of OUTLINE) {
    // (Drawn in toward the middle: near enough for a painted line.)
    const d = Math.hypot(x, z) || 1;
    g.lineTo(x - (x / d) * inset, z - (z / d) * inset);
  }
  g.closePath();
}

const ring = (g: CanvasRenderingContext2D, x: number, z: number, r: number, wide: number, color: string) => {
  g.strokeStyle = color;
  g.lineWidth = wide;
  g.beginPath();
  g.arc(x, z, r, 0, Math.PI * 2);
  g.stroke();
};

/** A cloud as bronzes have them: two curls on a line. */
function cloud(g: CanvasRenderingContext2D, x: number, z: number, size: number, flip: number): void {
  g.save();
  g.translate(x, z);
  g.scale(flip * size, size);
  g.lineWidth = 0.12;
  g.beginPath();
  g.arc(-0.5, 0, 0.26, Math.PI * 0.5, Math.PI * 2.1);
  g.arc(0.06, -0.12, 0.38, Math.PI * 0.95, Math.PI * 2.05);
  g.arc(0.66, 0.02, 0.24, Math.PI * 1.1, Math.PI * 2.5);
  g.lineTo(-0.5, 0.26);
  g.stroke();
  g.restore();
}

/** What is painted on the board of `table`: verdigris and gilt, with a place for everything that stands on it. */
export const boardOf = (table: Table): THREE.CanvasTexture =>
  canvasTexture(Math.ceil(BOARD.wide * DOT), Math.ceil(BOARD.deep * DOT), (g) => {
    // From here on in metres from the table's middle.
    g.scale(DOT, DOT);
    g.translate(W, -TOP);
    trace(g);
    g.fillStyle = VERDIGRIS;
    g.fill();
    g.clip();
    // Rays from the crossbow over all of it.
    for (let k = 0; k < 18; k++) {
      const a = -Math.PI + ((k + 0.5) / 18) * Math.PI;
      g.fillStyle = k % 2 ? DEEP : VERDIGRIS;
      g.beginPath();
      g.moveTo(0, bow.z);
      g.lineTo(Math.cos(a - 0.09) * 20, bow.z + Math.sin(a - 0.09) * 20);
      g.lineTo(Math.cos(a + 0.09) * 20, bow.z + Math.sin(a + 0.09) * 20);
      g.fill();
    }
    g.strokeStyle = PALE;
    for (const [x, z, size] of [
      [-4.6, 0.4, 1.1],
      [-1.6, -1.6, 0.9],
      [-3.9, -5, 1],
      [-1.5, 2.6, 0.9],
      [-1.2, -6.6, 0.8],
    ]) {
      cloud(g, x, z, size, 1);
      cloud(g, -x, z, size, -1);
    }
    // A great mirror in the middle of it.
    ring(g, 0, -1.6, 3.3, 0.12, PALE);
    ring(g, 0, -1.6, 3, 0.06, DIM);
    g.fillStyle = DIM;
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      g.fillRect(Math.cos(a) * 3.15 - 0.05, -1.6 + Math.sin(a) * 3.15 - 0.05, 0.1, 0.1);
    }
    for (const { x, z, r } of [...table.drums, ...table.lions]) {
      g.fillStyle = DEEP;
      g.beginPath();
      g.arc(x, z, r + 0.42, 0, Math.PI * 2);
      g.fill();
      ring(g, x, z, r + 0.42, 0.07, GILT);
    }
    // Lanes with an arrow in them.
    for (const { x, z, dx, dz } of table.arrows) {
      g.fillStyle = DEEP;
      g.fillRect(x - 0.62, z - 1.25, 1.24, 2.5);
      g.strokeStyle = GILT;
      g.lineWidth = 0.07;
      g.beginPath();
      g.moveTo(x - 0.62, z - dz * 1.25 - dx);
      g.lineTo(x - 0.62, z + dz * 1.25);
      g.moveTo(x + 0.62, z - dz * 1.25 - dx);
      g.lineTo(x + 0.62, z + dz * 1.25);
      g.stroke();
    }
    // A mat for every triangle, with a spot for each foot.
    for (const stand of table.stands) {
      const { x, z, rows } = stand;
      const deep = (rows - 1) * PINBALL.pin.apart * 0.87;
      const half = ((rows - 1) / 2) * PINBALL.pin.apart;
      g.beginPath();
      g.moveTo(x, z + 0.85);
      g.lineTo(x + half + 0.75, z - deep - 0.45);
      g.lineTo(x - half - 0.75, z - deep - 0.45);
      g.closePath();
      g.fillStyle = DEEP;
      g.fill();
      g.strokeStyle = DIM;
      g.lineWidth = 0.08;
      g.stroke();
      g.fillStyle = GILT;
      for (const spot of pinsOf(stand)) g.fillRect(spot.x - 0.09, spot.z - 0.09, 0.18, 0.18);
    }
    // The way to the gate.
    const { x, z } = table.gate;
    g.fillStyle = DEEP;
    g.fillRect(x - gate.half + 0.1, z - 0.9, 2 * gate.half - 0.2, 1.8);
    g.fillStyle = DIM;
    for (const s of [-0.8, -0.4, 0.4, 0.8]) g.fillRect(x - gate.half + 0.1, z + s, 2 * gate.half - 0.2, 0.07);
    // And where it goes down it gets dark.
    const dark = g.createRadialGradient(0, bow.z + 0.2, 0.4, 0, bow.z + 0.2, 2.6);
    dark.addColorStop(0, "rgba(6, 4, 10, 0.95)");
    dark.addColorStop(1, "rgba(6, 4, 10, 0)");
    g.fillStyle = dark;
    g.fillRect(-W, joint.z - 1, 2 * W, 4);
    trace(g, 0.32);
    g.strokeStyle = GILT;
    g.lineWidth = 0.07;
    g.stroke();
    trace(g, 0.5);
    g.strokeStyle = DIM;
    g.setLineDash([0.22, 0.2]);
    g.stroke();
  });

/** A drum's skin: a sun on it, worn in the middle. */
export const drumSkin = (): THREE.CanvasTexture =>
  canvasTexture(40, 40, (g) => {
    const disc = (r: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(20, 20, r, 0, Math.PI * 2);
      g.fill();
    };
    disc(20, "#d8b878");
    disc(18.5, "#f4e2b8");
    g.fillStyle = "#d8482a";
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      g.beginPath();
      g.moveTo(20 + Math.cos(a - 0.2) * 9, 20 + Math.sin(a - 0.2) * 9);
      g.lineTo(20 + Math.cos(a) * 16, 20 + Math.sin(a) * 16);
      g.lineTo(20 + Math.cos(a + 0.2) * 9, 20 + Math.sin(a + 0.2) * 9);
      g.fill();
    }
    disc(8.5, "#d8482a");
    disc(5.5, "#f8d068");
  });

/** A lion's face in bronze, as they hang on city gates. */
export const lionFace = (): THREE.CanvasTexture =>
  canvasTexture(36, 36, (g) => {
    const disc = (x: number, y: number, r: number, color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    };
    disc(18, 18, 18, "#7a4e1c");
    // The mane, curl by curl.
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      disc(18 + Math.cos(a) * 14, 18 + Math.sin(a) * 14, 3.8, k % 2 ? "#e0a844" : "#c88a30");
      disc(18 + Math.cos(a) * 14, 18 + Math.sin(a) * 14, 1.6, "#8a5a20");
    }
    disc(18, 18, 11, "#e8b450");
    disc(12.5, 14, 3.4, "#fff2c0");
    disc(23.5, 14, 3.4, "#fff2c0");
    disc(13.2, 14.6, 1.7, "#241410");
    disc(22.8, 14.6, 1.7, "#241410");
    g.fillStyle = "#a86c22";
    g.fillRect(8, 9, 8, 2);
    g.fillRect(20, 9, 8, 2);
    disc(18, 20, 3, "#a8682a");
    g.fillStyle = "#3a1c10";
    g.fillRect(11, 24, 14, 3);
    g.fillStyle = "#fff2c0";
    for (const x of [12, 16, 20, 23]) g.fillRect(x, 24, 1.6, 2);
  });
