import { describe, expect, it } from "vitest";
import { ARMY } from "../../content/army";
import { Roster } from "./Roster";

const stars = (r: Roster) => r.list().map((e) => `${e.type}${e.star}`);

describe("Roster", () => {
  it("adds a soldier per recruit and reports new types", () => {
    const r = new Roster();
    expect(r.preview("footman")).toEqual({ isNew: true, star: 1 });
    r.recruit("footman");
    expect(r.preview("footman")).toEqual({ isNew: false, star: 1 });
    r.recruit("archer");
    expect(stars(r)).toEqual(["footman1", "archer1"]);
  });

  it("merges three of a kind into the next star", () => {
    const r = new Roster();
    r.recruit("footman");
    r.recruit("footman");
    expect(r.preview("footman")).toEqual({ isNew: false, star: 2 });
    const merged = r.recruit("footman");
    expect(merged?.star).toBe(2);
    expect(stars(r)).toEqual(["footman2"]);
  });

  it("cascades merges up to ★3 and no further", () => {
    const r = new Roster();
    for (let k = 0; k < 9; k++) r.recruit("grunt");
    expect(stars(r)).toEqual(["grunt3"]);
    for (let k = 0; k < 9; k++) r.recruit("grunt");
    expect(stars(r)).toEqual(["grunt3", "grunt3"]);
  });

  it("raises one soldier a star (將星), the others staying as they were", () => {
    const r = new Roster();
    for (let k = 0; k < 3; k++) r.recruit("footman");
    r.recruit("archer");
    r.recruit("archer");
    // The highest stars first; two of the same kind are one choice.
    expect(r.promotions()).toEqual([
      { type: "footman", from: 2, star: 3 },
      { type: "archer", from: 1, star: 2 },
    ]);
    expect(r.promote("archer", 1)).toMatchObject({ type: "archer", star: 2 });
    expect(stars(r)).toEqual(["footman2", "archer1", "archer2"]);
    expect(r.promote("footman", 2)?.star).toBe(3);
    expect(stars(r)).toEqual(["archer1", "archer2", "footman3"]);
  });

  it("merges on when a raised soldier makes three", () => {
    const r = new Roster();
    for (let k = 0; k < 7; k++) r.recruit("grunt");
    expect(stars(r)).toEqual(["grunt2", "grunt2", "grunt1"]);
    expect(r.promotions()).toContainEqual({ type: "grunt", from: 1, star: 3 });
    expect(r.promote("grunt", 1)?.star).toBe(3);
    expect(stars(r)).toEqual(["grunt3"]);
  });

  it("has nobody to raise once all are at ★3", () => {
    const r = new Roster();
    expect(r.promotions()).toEqual([]);
    for (let k = 0; k < 9; k++) r.recruit("grunt");
    expect(r.promotions()).toEqual([]);
    expect(r.promote("grunt", 3)).toBeNull();
    expect(r.promote("archer", 1)).toBeNull();
    expect(stars(r)).toEqual(["grunt3"]);
  });

  it("refuses new soldiers when full, but still allows a merge", () => {
    const r = new Roster();
    const add = (type: "footman" | "archer" | "grunt" | "axe", n: number) => {
      for (let k = 0; k < n; k++) r.recruit(type);
    };
    add("footman", 7); // ★2 ★2 ★1
    add("archer", 7); // ★2 ★2 ★1
    add("grunt", 8); // ★2 ★2 ★1 ★1
    add("axe", 4); // ★2 ★1
    expect(r.size).toBe(ARMY.maxSoldiers);
    // Another ★1 footman would not fit…
    expect(r.preview("footman")).toBeNull();
    expect(r.recruit("axe")).toBeNull();
    // …but a grunt completes ★1 ×3 → ★2, which then makes ★2 ×3 → ★3.
    expect(r.preview("grunt")).toEqual({ isNew: false, star: 3 });
    r.recruit("grunt");
    expect(r.size).toBe(ARMY.maxSoldiers - 3);
  });

  it("counts soldiers per faction and forgets removed ones", () => {
    const r = new Roster();
    const a = r.recruit("footman")!;
    r.recruit("archer");
    r.recruit("grunt");
    expect(r.factionCount("kingdom")).toBe(2);
    expect(r.factionCount("horde")).toBe(1);
    r.remove(a.uid);
    expect(r.factionCount("kingdom")).toBe(1);
  });
});
