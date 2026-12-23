import { describe, expect, it } from "vitest";
import { LoadQueue } from "./LoadQueue";

/** A queue whose loads finish when the test says so. */
function manual(parallel: number) {
  const started: string[] = [];
  const finish = new Map<string, () => void>();
  const reports = new Map<string, (fraction: number) => void>();
  const queue = new LoadQueue<string, string>((key, report) => {
    started.push(key);
    reports.set(key, report);
    return new Promise((done) => finish.set(key, () => done(key.toUpperCase())));
  }, parallel);
  const end = async (key: string) => {
    finish.get(key)!();
    await queue.when(key);
  };
  return { queue, started, reports, end };
}

describe("LoadQueue", () => {
  it("loads each key once, a few at a time, in order", async () => {
    const { queue, started, end } = manual(2);
    queue.want(["a", "b", "c", "a"]);
    queue.want(["b", "d"]);
    expect(started).toEqual(["a", "b"]);
    await end("a");
    expect(started).toEqual(["a", "b", "c"]);
    expect(queue.get("a")).toBe("A");
    expect(queue.get("b")).toBeUndefined();
  });

  it("lets urgent keys, new or already waiting, jump the queue", async () => {
    const { queue, started, end } = manual(1);
    queue.want(["a", "b", "c", "d"]);
    queue.want(["d", "e"], true);
    await end("a");
    await end("d");
    await end("e");
    expect(started).toEqual(["a", "d", "e", "b"]);
  });

  it("reports what has arrived, and 1 only once the value is there", async () => {
    const { queue, reports, end } = manual(1);
    expect(queue.fraction("a")).toBe(0);
    queue.want(["a"]);
    reports.get("a")!(0.4);
    expect(queue.fraction("a")).toBeCloseTo(0.4);
    reports.get("a")!(1);
    expect(queue.has("a")).toBe(false);
    await end("a");
    expect(queue.has("a")).toBe(true);
  });

  it("waits for a key in its turn, and loads it once however many wait", async () => {
    const { queue, started, end } = manual(1);
    queue.want(["a", "b"]);
    const both = Promise.all([queue.arrival("c"), queue.arrival("c")]);
    expect(started).toEqual(["a"]);
    await end("a");
    await end("b");
    expect(started).toEqual(["a", "b", "c"]);
    await end("c");
    expect(await both).toEqual(["C", "C"]);
    expect(await queue.arrival("a")).toBe("A");
    expect(started).toHaveLength(3);
  });
});
