import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { iconPng, ICONS } from "./icons.mjs";

const PUBLIC = new URL("../../public/", import.meta.url);

describe("the game's icons", () => {
  it("are pictures of the size they are said to have", () => {
    for (const { size, scale } of ICONS) {
      const png = iconPng(size, scale);
      expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([size, size]);
      const data = png.subarray(41, 41 + png.readUInt32BE(33));
      expect(inflateSync(data)).toHaveLength(size * (1 + 3 * size));
    }
  });

  it("are committed as they are drawn, and the manifest names those there are", () => {
    for (const { file, size, scale } of ICONS)
      expect(readFileSync(new URL(`icons/${file}`, PUBLIC)).equals(iconPng(size, scale))).toBe(true);
    const { icons } = JSON.parse(readFileSync(new URL("manifest.webmanifest", PUBLIC), "utf8"));
    const files = ICONS.map(({ file, size }) => `icons/${file} ${size}x${size}`);
    for (const { src, sizes } of icons) expect(files).toContain(`${src} ${sizes}`);
  });
});
