import { describe, expect, it } from "vitest";
import { CueLog } from "./cues";
import { MAX_RELICS, Relics } from "./Relics";

const STEP = 1 / 60;

/** Let `seconds` pass with the hero at (hx, hz); returns everything picked up. */
function wait(relics: Relics, seconds: number, hx: number, hz: number, radius = 2): string[] {
  const got: string[] = [];
  for (let t = 0; t < seconds; t += STEP) got.push(...relics.update(STEP, hx, hz, radius));
  return got;
}

describe("Relics", () => {
  it("lie where they fell until the hero comes near, then fly in", () => {
    const relics = new Relics();
    const cues = new CueLog();
    relics.cues = cues;
    relics.drop("generalStar", 10, 0);
    expect(wait(relics, 2, 0, 0)).toEqual([]);
    expect([relics.x(0), relics.z(0)]).toEqual([10, 0]);
    expect(wait(relics, 1, 8.5, 0)).toEqual(["generalStar"]);
    expect(relics.count).toBe(0);
    expect(cues.list.map((c) => c.name)).toEqual(["relicDrop", "relicPickup"]);
  });

  it("keep coming once pulled, even from a hero running away", () => {
    const relics = new Relics();
    relics.drop("generalStar", 1.5, 0);
    relics.update(STEP, 0, 0, 2);
    let hx = 0;
    const got: string[] = [];
    for (let t = 0; t < 2; t += STEP) got.push(...relics.update(STEP, (hx -= 5 * STEP), 0, 2));
    expect(got).toEqual(["generalStar"]);
  });

  it("all come in when the whole field is pulled", () => {
    const relics = new Relics();
    relics.drop("generalStar", 20, 0);
    relics.drop("generalStar", 0, -15);
    relics.magnetAll();
    expect(wait(relics, 3, 0, 0)).toHaveLength(2);
  });

  it("number every drop anew, and hold no more than the field has room for", () => {
    const relics = new Relics();
    for (let k = 0; k < MAX_RELICS; k++) expect(relics.drop("generalStar", 10 + k, 0)).toBe(true);
    expect(relics.drop("generalStar", 0, 0)).toBe(false);
    const serials = Array.from({ length: MAX_RELICS }, (_, k) => relics.serial(k));
    expect(new Set(serials).size).toBe(MAX_RELICS);
    relics.clear();
    relics.drop("generalStar", 0, 9);
    expect(serials).not.toContain(relics.serial(0));
  });
});
