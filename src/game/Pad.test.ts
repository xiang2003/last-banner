import { describe, expect, it } from "vitest";
import { firstBelow, nextBox, type Box } from "../ui/padNav";
import { Pad, PAD, type PadButton, type PadState } from "./Pad";

const state = (x = 0, z = 0, ...down: PadButton[]): PadState => ({
  axes: [x, z],
  buttons: Array.from({ length: 17 }, (_, k) => ({ pressed: down.some((name) => PAD[name] === k) })),
});

const box = (left: number, top: number, w = 100, h = 40): Box => ({
  left,
  top,
  right: left + w,
  bottom: top + h,
});

describe("a gamepad", () => {
  it("steers like the keys: nothing near the middle, never faster than they do", () => {
    const pad = new Pad();
    expect(pad.poll(state(0.1, -0.1), 0)).toBe(false);
    expect(pad.stick).toEqual({ x: 0, z: 0 });
    expect(pad.poll(state(0.5, 0), 0)).toBe(true);
    expect(pad.stick.x).toBeGreaterThan(0.3);
    expect(pad.stick.x).toBeLessThan(0.6);
    pad.poll(state(1, 1), 0);
    expect(Math.hypot(pad.stick.x, pad.stick.z)).toBeCloseTo(1);
    // The cross steers too, and with nothing plugged in there is nothing left of it.
    pad.poll(state(0, 0, "left", "up"), 0);
    expect(pad.stick.x).toBeCloseTo(-Math.SQRT1_2);
    pad.poll(null, 0);
    expect(pad.stick).toEqual({ x: 0, z: 0 });
  });

  it("does not run off by itself with a stick that is stuck, or none at all", () => {
    const pad = new Pad();
    for (let k = 0; k < 10; k++) expect(pad.poll({ axes: [-1, 1], buttons: [] }, k / 60)).toBe(false);
    expect(pad.stick).toEqual({ x: 0, z: 0 });
    // Let go of once, it is a stick.
    pad.poll(state(), 1);
    pad.poll(state(-1, 0), 1.1);
    expect(pad.stick.x).toBe(-1);
  });

  it("tells of a button once, when it goes down", () => {
    const pad = new Pad();
    pad.poll(state(0, 0, "a"), 0);
    expect([pad.hit("a"), pad.hit("b")]).toEqual([true, false]);
    pad.poll(state(0, 0, "a"), 0.1);
    expect(pad.hit("a")).toBe(false);
    pad.poll(state(), 0.2);
    pad.poll(state(0, 0, "a"), 0.3);
    expect(pad.hit("a")).toBe(true);
  });

  it("goes on through a menu while it is pushed, after a pause", () => {
    const pad = new Pad();
    pad.poll(state(), -1);
    const told: number[] = [];
    for (let k = 0; k <= 60; k++) {
      pad.poll(state(0, 0.9), k / 60);
      if (pad.pushed === "down") told.push(k / 60);
    }
    expect(told[0]).toBe(0);
    expect(told[1]).toBeGreaterThan(0.3);
    expect(told.length).toBeGreaterThan(4);
    expect(told.length).toBeLessThan(8);
  });

  it("whoever was running when a card came up does not run through the cards", () => {
    const pad = new Pad();
    pad.poll(state(), -1);
    pad.poll(state(1, 0, "a"), 0);
    pad.rest();
    for (let k = 1; k < 60; k++) {
      pad.poll(state(1, 0, "a"), k / 60);
      expect([pad.pushed, pad.hit("a")]).toEqual([null, false]);
    }
    pad.poll(state(), 1);
    pad.poll(state(1, 0), 1.1);
    expect(pad.pushed).toBe("right");
  });
});

describe("the next button that way", () => {
  it("is the nearest one straight ahead, before a nearer one far to the side", () => {
    const from = box(200, 200);
    const boxes = [box(330, 205), box(480, 200), box(320, 330), box(60, 200), box(200, 90)];
    expect(nextBox(from, boxes, "right")).toBe(0);
    expect(nextBox(from, boxes, "left")).toBe(3);
    expect(nextBox(from, boxes, "up")).toBe(4);
    expect(nextBox(from, boxes, "down")).toBe(2);
  });

  it("reaches one across the whole screen, and says so when there is none", () => {
    expect(nextBox(box(600, 600), [box(20, 20, 60, 30)], "up")).toBe(0);
    expect(nextBox(box(0, 0), [box(300, 0)], "left")).toBe(-1);
    expect(nextBox(box(0, 0), [], "down")).toBe(-1);
  });

  it("from a tab is the nearest in the first row of its page, however far aside that begins", () => {
    const tab = box(800, 100);
    const page = [box(780, 700), box(20, 200), box(90, 205), box(20, 420), box(700, 100)];
    expect(nextBox(tab, page, "down")).toBe(0);
    expect(firstBelow(tab, page)).toBe(2);
    expect(firstBelow(tab, [box(700, 100), box(20, 20)])).toBe(-1);
  });
});
