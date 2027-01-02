import { describe, expect, it } from "vitest";
import { Scribe } from "./Scribe";

const scribe = () => {
  const written: number[] = [];
  return { written, scribe: new Scribe((at) => written.push(at)) };
};

describe("when a run is written down", () => {
  it("is when it has been booked and told to its end, whichever comes first", () => {
    const fallen = scribe();
    fallen.scribe.begin();
    fallen.scribe.book(7);
    expect(fallen.written).toEqual([]);
    fallen.scribe.hear();
    expect(fallen.written).toEqual([7]);

    const night = scribe();
    night.scribe.begin();
    night.scribe.hear();
    expect(night.written).toEqual([]);
    night.scribe.book(8);
    expect(night.written).toEqual([8]);
  });

  it("is never under the number of the run before", () => {
    const { written, scribe: pen } = scribe();
    pen.begin();
    pen.book(7);
    pen.hear();
    pen.begin();
    pen.hear();
    expect(written).toEqual([7]);
    pen.book(9);
    expect(written).toEqual([7, 9]);
  });

  it("is once", () => {
    const { written, scribe: pen } = scribe();
    pen.begin();
    pen.hear();
    pen.book(7);
    pen.book(7);
    expect(written).toEqual([7]);
  });
});
