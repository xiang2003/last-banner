import type { PixelArt } from "./icons";

/** 夜襲營地: the fire, burning on under the moon. */
export const RAID_ICON: PixelArt = {
  rows: [
    ".mm......f...",
    "mm......ff...",
    "m......fFf...",
    "mm....ffFf.f.",
    ".mmm..fFFf.ff",
    "......fFyFfFf",
    ".....fFFyFFFf",
    ".....fFyyyFFf",
    ".....fFyyyyFf",
    "......fFyyFf.",
    ".w..wwwwwwww.",
    ".wwwwWWWWwwww",
    "..ww......ww.",
  ],
  palette: { m: 0xd8e0ff, f: 0xd8481c, F: 0xff9a2c, y: 0xffe88a, w: 0x8a5a30, W: 0x5a3820 },
};

/** The fire by itself, for its life. */
export const FIRE_ICON: PixelArt = {
  rows: ["...f...", "..ff...", "..fFf.f", ".fFFfff", ".fFyFFf", "fFyyyFf", "fFyyyFf", ".fFyFf.", "wwwwwww"],
  palette: { f: 0xd8481c, F: 0xff9a2c, y: 0xffe88a, w: 0x8a5a30 },
};
