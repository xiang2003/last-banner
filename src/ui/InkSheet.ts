import { INK } from "../content/rifts";
import type { Ink } from "../game/rift/Ink";
import { CELLS, cellAt, COLOURED, WHITE } from "../game/rift/inkSheet";
import { inkPicture } from "../render/inkPictures";

const PAPER = [226, 218, 200] as const;
const WET = [20, 22, 40] as const;
/** Gold, azure, violet and jade: whoever was gone round. */
const HUES = [
  [240, 176, 48],
  [63, 142, 224],
  [160, 108, 224],
  [53, 180, 140],
] as const;
const WASHER = [52, 62, 110] as const;
const HERO = [255, 255, 255] as const;
const RIM = [24, 16, 20] as const;
/** One of them is two dots wide. */
const BESIDE = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;
/** Seconds from one drawing of it to the next. */
const EVERY = 0.12;

/** 水墨江山 on the HUD: all of the sheet as small as a stamp, a dot for each cell, with whoever is on it. */
export class InkSheet {
  readonly canvas = document.createElement("canvas");
  private readonly ctx: CanvasRenderingContext2D;
  private readonly image: ImageData;
  private drawnAt = -1;

  constructor() {
    this.canvas.className = "ui-ink";
    this.canvas.width = INK.wide;
    this.canvas.height = INK.deep;
    this.ctx = this.canvas.getContext("2d")!;
    this.image = this.ctx.createImageData(INK.wide, INK.deep);
    this.image.data.fill(255);
  }

  private dot(cell: number, [r, g, b]: Iterable<number>): void {
    if (cell < 0) return;
    const { data } = this.image;
    data[cell * 4] = r;
    data[cell * 4 + 1] = g;
    data[cell * 4 + 2] = b;
  }

  update(world: Ink): void {
    if (Math.abs(world.now - this.drawnAt) < EVERY) return;
    this.drawnAt = world.now;
    const { small } = inkPicture(world.picture);
    for (let k = 0; k < CELLS; k++) {
      if (world.paper[k] === WHITE || world.shows[k] > world.now) this.dot(k, PAPER);
      else if (world.wet[k]) this.dot(k, WET);
      else if (world.paper[k] === COLOURED) this.dot(k, HUES[world.hue[k] - 1]);
      else this.dot(k, small.subarray(k * 4, k * 4 + 3));
    }
    const { cell } = INK;
    world.washers((x, z) => {
      for (const [dx, dz] of BESIDE) this.dot(cellAt(x + dx * cell, z + dz * cell), WASHER);
    });
    const { x, z } = world.brushAt;
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++) {
        const far = Math.abs(i) + Math.abs(j);
        if (far < 4) this.dot(cellAt(x + i * cell, z + j * cell), far > 1 ? RIM : HERO);
      }
    this.ctx.putImageData(this.image, 0, 0);
  }
}
