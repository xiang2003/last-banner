/** What is written on the picture. */
export interface Titles {
  /** Who fought, and where. */
  who: string;
  /** How far they are. */
  tally: string;
  /** What is happening just now (empty: nothing with a name). */
  moment: string;
}

/** A picture of a film is no larger than this (px): what the encoders of phones take sixty times a second. */
const LARGEST = 2048 * 1088;
/** A pixel of the game is so many of the film's, at most. */
const MOST = 4;
/** So much is written of a second of it (bits): pixels have hard edges. */
const RATE = 8_000_000;
/** Longer than this nobody sends around, and it has to lie in the memory until it is over (s). */
export const LONGEST = 60;
const GOLD = "#e8c46a";
const BONE = "#f2ead0";
const TITLE = `"DFKai-SB", "BiauKai", "Kaiti TC", "STKaiti", "Noto Serif TC", "Songti TC", serif`;
const TEXT = `"Microsoft JhengHei UI", "PingFang TC", "Noto Sans TC", system-ui, sans-serif`;

/** What it is written as: whatever everybody can open, if the browser is able to. */
const KINDS = [
  { type: "video/mp4;codecs=avc1.64002a,mp4a.40.2", ending: "mp4" },
  { type: "video/mp4", ending: "mp4" },
  { type: "video/webm;codecs=vp9,opus", ending: "webm" },
  { type: "video/webm", ending: "webm" },
] as const;

/** How many of the film's pixels across a pixel of the game is, for pictures of so many game pixels. */
export const filmScale = (width: number, height: number): number =>
  Math.min(MOST, Math.max(1, Math.floor(Math.sqrt(LARGEST / Math.max(1, width * height)))));

/** A picture of its own may be larger: so many pixels of it across one of the game, as long as it stays below this (px). */
const STILL = { most: 6, largest: 3840 * 2160 };

/** 留影: one picture of `seen` game pixels, made of `layers` as `Film.add` does; without `titles` no word is on it. */
export function snapshot(
  layers: readonly HTMLCanvasElement[],
  corner: Readonly<{ x: number; y: number }>,
  { width, height }: Readonly<{ width: number; height: number }>,
  titles: Titles | null,
): HTMLCanvasElement {
  const fits = Math.floor(Math.sqrt(STILL.largest / Math.max(1, width * height)));
  const scale = Math.min(STILL.most, Math.max(1, fits));
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = height * scale;
  const c = canvas.getContext("2d")!;
  lay(c, layers, corner, scale);
  if (titles) letter(c, canvas.width, canvas.height, titles);
  return canvas;
}

/** `layers` one over the other, every pixel of them `scale` across. */
function lay(
  c: CanvasRenderingContext2D,
  layers: readonly HTMLCanvasElement[],
  corner: Readonly<{ x: number; y: number }>,
  scale: number,
): void {
  c.imageSmoothingEnabled = false;
  const [x, y] = [Math.round(corner.x * scale), Math.round(corner.y * scale)];
  for (const layer of layers) c.drawImage(layer, x, y, layer.width * scale, layer.height * scale);
}

/**
 * 存成影片: what is drawn while it runs, with the sounds to it, as a file. The picture is the game's own pixels
 * made larger, with a line below that says who is fighting; nothing of the buttons is on it.
 */
export class Film {
  private readonly canvas = document.createElement("canvas");
  private readonly kind = KINDS.find(({ type }) => MediaRecorder.isTypeSupported(type));
  /** What is being written just now, and what there is of it. */
  private take: { recorder: MediaRecorder; parts: Blob[]; width: number; height: number } | null = null;
  private scale = 1;
  /** How long it is (s). */
  seconds = 0;

  /** Whether this browser can do it at all. */
  static get possible(): boolean {
    return (
      typeof MediaRecorder !== "undefined" &&
      typeof HTMLCanvasElement.prototype.captureStream === "function" &&
      KINDS.some(({ type }) => MediaRecorder.isTypeSupported(type))
    );
  }

  get runs(): boolean {
    return this.take !== null;
  }

  /** Begin: pictures of `width` by `height` game pixels, and what is heard (null: it is silent). */
  begin(width: number, height: number, sound: MediaStream | null): void {
    const { canvas, kind } = this;
    if (this.take || !kind) return;
    this.scale = filmScale(width, height);
    // (Some encoders only take even sizes.)
    canvas.width = (width * this.scale) & ~1;
    canvas.height = (height * this.scale) & ~1;
    const stream = canvas.captureStream(60);
    for (const track of sound?.getAudioTracks() ?? []) stream.addTrack(track);
    const recorder = new MediaRecorder(stream, { mimeType: kind.type, videoBitsPerSecond: RATE });
    const parts: Blob[] = [];
    recorder.addEventListener("dataavailable", ({ data }) => parts.push(data));
    // (The machine has no encoder to spare: then there is no film.)
    recorder.addEventListener("error", () => {
      if (this.take?.recorder === recorder) this.take = null;
    });
    this.seconds = 0;
    recorder.start(1000);
    this.take = { recorder, parts, width, height };
  }

  /** Whether the pictures are still as large as they were when it began. */
  fits(width: number, height: number): boolean {
    return this.take?.width === width && this.take.height === height;
  }

  /**
   * One more picture, `dt` seconds after the last: `layers`, one over the other, with their corner at `corner`
   * (game pixels). `still`: nothing moves.
   */
  add(
    layers: readonly HTMLCanvasElement[],
    corner: Readonly<{ x: number; y: number }>,
    titles: Titles,
    dt: number,
    still: boolean,
  ): void {
    const { take, canvas } = this;
    if (!take) return;
    const { recorder } = take;
    // (Of a picture that stands still one has seen enough.)
    if (still) {
      if (recorder.state === "recording") recorder.pause();
      return;
    }
    if (recorder.state === "paused") recorder.resume();
    this.seconds += dt;
    const c = canvas.getContext("2d")!;
    lay(c, layers, corner, this.scale);
    letter(c, canvas.width, canvas.height, titles);
  }

  /** It is over: the file, called `name`. */
  async end(name: string): Promise<File | null> {
    const { take, kind } = this;
    if (!take || !kind) return null;
    const { recorder, parts } = take;
    this.take = null;
    const over = new Promise((done) => recorder.addEventListener("stop", done, { once: true }));
    recorder.stop();
    await over;
    const type = kind.type.split(";")[0];
    const file = new File(parts, `${name}.${kind.ending}`, { type });
    return file.size > 0 ? file : null;
  }
}

/** The words on a picture of `w` by `h`. */
function letter(c: CanvasRenderingContext2D, w: number, h: number, { who, tally, moment }: Titles): void {
  const upright = w < h;
  const unit = Math.min(w, h) / (upright ? 24 : 27);
  const edge = unit * 0.9;
  const strip = unit * 2.6;
  const shade = c.createLinearGradient(0, h - strip * 1.5, 0, h);
  shade.addColorStop(0, "rgb(8 6 12 / 0)");
  shade.addColorStop(1, "rgb(8 6 12 / 0.85)");
  c.fillStyle = shade;
  c.fillRect(0, h - strip * 1.5, w, strip * 1.5);
  c.textBaseline = "alphabetic";
  c.shadowColor = "#000";
  c.shadowBlur = unit * 0.3;
  const write = (text: string, x: number, y: number, size: number, font: string, color: string) => {
    c.font = `${size}px ${font}`;
    c.fillStyle = color;
    c.fillText(text, x, y);
  };
  c.textAlign = "left";
  write("殘旗", edge, h - edge, unit * 1.5, TITLE, GOLD);
  write(who, edge + unit * 3.5, h - edge, unit * 0.8, TEXT, BONE);
  c.textAlign = "right";
  // (On a narrow one it stands over the other line.)
  write(tally, w - edge, upright ? h - edge - unit * 1.5 : h - edge, unit * 0.8, TEXT, BONE);
  if (moment) {
    c.textAlign = "center";
    write(moment, w / 2, h - strip * 1.9, unit * 1.9, TITLE, GOLD);
  }
  c.shadowBlur = 0;
}
