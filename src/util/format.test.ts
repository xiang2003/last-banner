import { describe, expect, it } from "vitest";
import { shortNumber } from "./format";

describe("shortNumber", () => {
  it("keeps small numbers whole and shortens large ones to K, M and B", () => {
    expect(shortNumber(0)).toBe("0");
    expect(shortNumber(27.4)).toBe("27");
    expect(shortNumber(999)).toBe("999");
    expect(shortNumber(1000)).toBe("1K");
    expect(shortNumber(1234)).toBe("1.2K");
    expect(shortNumber(34_499)).toBe("34K");
    expect(shortNumber(1_250_000)).toBe("1.3M");
    expect(shortNumber(56_000_000)).toBe("56M");
    expect(shortNumber(2.5e9)).toBe("2.5B");
    expect(shortNumber(999_600)).toBe("1M");
  });
});
