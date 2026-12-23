import { expect, it } from "vitest";
import pkg from "../../package.json?raw";
import { UPDATES } from "./updates";

it("tells of the version being shipped first, then of older ones, a short line each", () => {
  expect(UPDATES[0].version).toBe((JSON.parse(pkg) as { version: string }).version);
  const order = UPDATES.map(({ version }) =>
    version.split(".").reduce((sum, part) => sum * 1000 + Number(part), 0),
  );
  expect(order).toEqual([...new Set(order)].toSorted((a, b) => b - a));
  for (const { news } of UPDATES) {
    expect(news.length).toBeGreaterThan(0);
    for (const { text } of news) expect(text.length).toBeLessThanOrEqual(30);
  }
});
