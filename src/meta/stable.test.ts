import { describe, expect, it } from "vitest";
import { STABLE, STABLE_TOP } from "../content/stable";
import { Progress } from "./Progress";
import { newStable, readStable, steedOf } from "./stable";

/** A camp with plenty of everything, whose heroes have ridden two of the giants. */
function camp(): Progress {
  const progress = new Progress(undefined);
  const { data } = progress;
  data.merit = 100_000;
  data.forge.iron = data.forge.core = 10_000;
  data.mounts = ["boneGolem", "armoredGiant"];
  return progress;
}

describe("馴獸師 in the save", () => {
  it("tames only what has been ridden, once, and takes the first along", () => {
    const p = camp();
    expect(p.boosts().steed).toBeUndefined();
    expect(p.tameMount("magmaColossus")).toBe(false);
    expect(p.tameMount("armoredGiant")).toBe(true);
    expect(p.tameMount("armoredGiant")).toBe(false);
    expect(p.boosts().steed).toEqual({ id: "armoredGiant", level: 1 });
    expect(p.data.merit).toBe(100_000 - STABLE.tame.merit);
    expect(p.data.forge.iron).toBe(10_000 - STABLE.tame.iron);

    // The second one is not taken along by itself.
    expect(p.tameMount("boneGolem")).toBe(true);
    expect(p.data.stable).toMatchObject({ tamed: ["boneGolem", "armoredGiant"], steed: "armoredGiant" });
  });

  it("takes another along, or none", () => {
    const p = camp();
    p.tameMount("boneGolem");
    expect(p.takeSteed("armoredGiant")).toBe(false);
    p.tameMount("armoredGiant");
    expect(p.takeSteed("armoredGiant")).toBe(true);
    expect(p.boosts().steed?.id).toBe("armoredGiant");
    expect(p.takeSteed(null)).toBe(true);
    expect(p.boosts().steed).toBeUndefined();
  });

  it("each level costs more, up to the last; without the means nothing happens", () => {
    const p = camp();
    const paid: number[] = [];
    while (p.stableCost) {
      paid.push(p.stableCost.merit);
      expect(p.raiseStable()).toBe(true);
    }
    expect(p.data.stable.level).toBe(STABLE_TOP);
    expect(p.raiseStable()).toBe(false);
    expect(paid).toEqual(paid.toSorted((a, b) => a - b));

    const poor = new Progress(undefined);
    poor.data.mounts = ["boneGolem"];
    expect(poor.tameMount("boneGolem")).toBe(false);
    expect(poor.raiseStable()).toBe(false);
    expect(poor.data.stable).toEqual(newStable());
  });

  it("each level is at least as good as the one before", () => {
    for (const line of [STABLE.seconds, STABLE.below, STABLE.times]) {
      expect(line).toHaveLength(STABLE_TOP);
      expect([...line]).toEqual([...line].toSorted((a, b) => a - b));
    }
  });

  it("reads any stored value into a valid stable", () => {
    for (const raw of [undefined, null, 7, "x", []]) expect(readStable(raw)).toEqual(newStable());
    expect(readStable({ level: 99, tamed: ["skeleton", "boneGolem", 4], steed: "boneGolem" })).toEqual({
      level: STABLE_TOP,
      tamed: ["boneGolem"],
      steed: "boneGolem",
    });
    expect(readStable({ level: -3, tamed: "boneGolem", steed: "boneGolem" })).toEqual(newStable());
    expect(steedOf(readStable({ level: 2.7, tamed: [], steed: "boneGolem" }))).toBeUndefined();
  });

  it("is kept in the save", () => {
    const stored = new Map<string, string>();
    const storage = {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    } as unknown as Storage;
    const p = new Progress(storage);
    p.data.mounts = ["boneGolem"];
    p.data.merit = p.data.forge.iron = p.data.forge.core = 1000;
    p.tameMount("boneGolem");
    expect(new Progress(storage).data.stable).toEqual({ level: 1, tamed: ["boneGolem"], steed: "boneGolem" });
  });
});
