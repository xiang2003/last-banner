import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { FATE, SCENE_IDS } from "../content/fates";
import { SCENE_LOOKS } from "./fateScenes";

describe("what one sees by the road", () => {
  it.each(SCENE_IDS)("%s can be built out of one piece, and leaves room for the hero", (id) => {
    const { things, shining } = SCENE_LOOKS[id];
    const parts = [...things(), ...(shining?.() ?? [])];
    expect(parts.length).toBeGreaterThan(3);
    // (Pieces are joined only if they carry the same.)
    const carried = new Set(parts.map((part) => Object.keys(part.attributes).toSorted().join()));
    expect(carried.size).toBe(1);
    const at = new THREE.Vector3(FATE.hero.x, 0.7, FATE.hero.z);
    for (const part of parts) {
      part.computeBoundingBox();
      const { min, max } = part.boundingBox!;
      expect(Number.isFinite(min.length() + max.length())).toBe(true);
      expect(part.boundingBox!.containsPoint(at)).toBe(false);
    }
  });
});
