import { describe, expect, it } from "vitest";
import { TEAM_HUES, remapTeamTexel } from "./teamColor";

const hex = (h: string): [number, number, number] =>
  [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as never;

describe("remapTeamTexel", () => {
  // Colours sampled from the pack's skeleton-warrior atlas.
  it.each(["#2030d0", "#1828b0", "#1830c0", "#2838d0"])("recolours team blue %s", (colour) => {
    const out = remapTeamTexel(...hex(colour), TEAM_HUES.hostile);
    expect(out).not.toBeNull();
    const [r, g, b] = out!;
    expect(r).toBeGreaterThan(g);
    expect(r).toBeGreaterThan(b);
  });

  it.each(["#d8c8a0", "#3c3c46", "#706048", "#181818", "#585860"])(
    "leaves bone, metal and cloth %s alone",
    (colour) => {
      expect(remapTeamTexel(...hex(colour), TEAM_HUES.hostile)).toBeNull();
    },
  );

  it("keeps lightness, so shading painted into the atlas survives", () => {
    const light = remapTeamTexel(...hex("#2838d0"), TEAM_HUES.hostile)!;
    const dark = remapTeamTexel(...hex("#1828a0"), TEAM_HUES.hostile)!;
    expect(light[0]).toBeGreaterThan(dark[0]);
  });

  it("maps a team colour onto itself unchanged", () => {
    const out = remapTeamTexel(...hex("#2030d0"), 234.5454545);
    expect(out).toEqual([0x20, 0x30, 0xd0]);
  });
});
