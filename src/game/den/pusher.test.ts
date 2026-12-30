import { describe, expect, it } from "vitest";
import { DOLL_IDS } from "../../content/claw";
import { PUSHER, TOKENS } from "../../content/pusher";
import { Pusher, type PusherNews } from "./pusher";

/** A table that is ready to be played (it is made so a little in every frame). */
function table(seed: number): Pusher {
  const game = new Pusher(seed, DOLL_IDS);
  for (let t = 0; t < 1; t += 0.05) game.update(0.05);
  return game;
}

/** Plays a round, pouring over `x`, and hears all that comes of it. */
function round(game: Pusher, x = 0): PusherNews[] {
  const news: PusherNews[] = [];
  game.start();
  for (let t = 0; game.busy && t < 60; t += 0.02) {
    game.steer((x - game.spout) * 5);
    game.update(0.02);
    news.push(...game.news.splice(0));
  }
  return news;
}
const count = (news: readonly PusherNews[], kind: PusherNews["kind"]) =>
  news.filter((n) => n.kind === kind).length;

describe("推金山", () => {
  it("has a heap below and one on the shelf to begin with, and none of it lies where nothing can", () => {
    for (const seed of [1, 2, 3]) {
      const game = table(seed);
      const { pieces, face } = game;
      expect(pieces.length).toBeGreaterThan(220);
      expect(pieces.filter(({ y, z }) => y > 0.28 && z < face).length).toBeGreaterThan(70);
      for (const { x, y, z, r } of pieces) {
        expect(y).toBeGreaterThan(-0.05);
        expect(z).toBeGreaterThan(PUSHER.back + r - 0.02);
        // (Beside the open edge it may hang over.)
        expect(Math.abs(x)).toBeLessThan(PUSHER.wide + (z < PUSHER.open ? 0.02 - r : r));
        expect(z).toBeLessThan(PUSHER.front + r);
      }
    }
  });

  it("stands still until somebody pays", () => {
    const game = table(4);
    const before = game.pieces.map(({ x, y, z }) => [x, y, z]);
    for (let t = 0; t < 3; t += 0.05) game.update(0.05);
    expect(game.pieces.map(({ x, y, z }) => [x, y, z])).toEqual(before);
    expect(game.news).toHaveLength(0);
  });

  it("loses nothing: whatever was poured lies there, or has fallen on one side or the other", () => {
    const game = table(5);
    for (let k = 0; k < 5; k++) {
      const before = game.pieces.length;
      const news = round(game, k - 2);
      const came = count(news, "pour") + count(news, "throw");
      expect(came).toBeGreaterThanOrEqual(PUSHER.coins);
      expect(game.pieces).toHaveLength(before + came - count(news, "fell"));
      expect(count(news, "over")).toBe(1);
      expect(game.won).toHaveLength(news.filter((n) => n.kind === "fell" && n.mine).length);
      expect(game.worth).toBeCloseTo(game.won.reduce((sum, { id }) => sum + TOKENS[id].pays, 0));
    }
  });

  it("goes the same way with the same seed, whatever the frames are and however soon one begins", () => {
    const [a, b] = [table(6), new Pusher(6, DOLL_IDS)];
    a.start();
    b.start();
    while (a.busy) a.update(1 / 144);
    while (b.busy) b.update(0.05);
    expect(a.worth).toBe(b.worth);
    expect(a.pieces.map(({ x }) => x)).toEqual(b.pieces.map(({ x }) => x));
  });

  it("holds the coins back while one waits, but not for ever", () => {
    const game = table(7);
    game.start();
    game.pours = false;
    for (let t = 0; t < PUSHER.waits - 1; t += 0.05) game.update(0.05);
    expect(game.left).toBe(PUSHER.coins);
    for (let t = 0; t < 2; t += 0.05) game.update(0.05);
    expect(game.pours).toBe(true);
    expect(game.left).toBeLessThan(PUSHER.coins);
  });

  it("rains coins when a bell goes over the edge, and the round waits for them", () => {
    const game = table(8);
    const bell = game.pieces.find(({ id }) => id !== "coin")!;
    Object.assign(bell, { id: "bell", x: 0.2, y: 0.3, z: PUSHER.front + 0.05 });
    const news = round(game);
    expect(count(news, "rain")).toBe(1);
    expect(count(news, "pour")).toBe(PUSHER.coins + PUSHER.rain);
    expect(news.at(-1)?.kind).toBe("over");
  });

  it("pours where the spout is, and the spout stays over the table", () => {
    const game = table(9);
    game.start();
    game.steer(1);
    const poured: number[] = [];
    while (game.busy) {
      game.update(0.02);
      for (const news of game.news.splice(0)) if (news.kind === "pour") poured.push(news.piece.x);
    }
    expect(game.spout).toBeLessThan(PUSHER.wide);
    expect(Math.max(...poured)).toBeGreaterThan(1.3);
    expect(Math.max(...poured)).toBeLessThan(PUSHER.wide);
  });

  it("plays a round out at once when one leaves", () => {
    const game = table(10);
    game.start();
    game.finish();
    expect(game.busy).toBe(false);
    expect(game.left).toBe(0);
  });
});
