import { describe, expect, it } from "vitest";
import { SYNERGY_IDS } from "./army";
import { SYNERGY_ICONS } from "./icons";

describe("synergy icons", () => {
  it("every synergy has a well-formed icon of the same width", () => {
    for (const id of SYNERGY_IDS) {
      const art = SYNERGY_ICONS[id];
      expect(art.rows[0]).toHaveLength(11);
      for (const row of art.rows) expect(row).toHaveLength(11);
      for (const ch of new Set(art.rows.join("").replaceAll(".", ""))) {
        expect(art.palette).toHaveProperty(ch);
      }
    }
  });
});
