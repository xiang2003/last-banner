import { describe, expect, it } from "vitest";
import { githubRepo, pagesBase, pagesUrl } from "./deploy-pages.mjs";

describe("githubRepo", () => {
  it("reads https and ssh remotes, with or without .git", () => {
    const want = { owner: "someone", repo: "last-banner" };
    expect(githubRepo("https://github.com/someone/last-banner.git")).toEqual(want);
    expect(githubRepo("https://github.com/someone/last-banner")).toEqual(want);
    expect(githubRepo("git@github.com:someone/last-banner.git\n")).toEqual(want);
  });

  it("returns null for other hosts", () => {
    expect(githubRepo("https://gitlab.com/someone/last-banner.git")).toBeNull();
  });
});

describe("pagesBase", () => {
  it("serves a project site under /<repo>/ and a user site at the root", () => {
    expect(pagesBase({ owner: "someone", repo: "last-banner" })).toBe("/last-banner/");
    expect(pagesBase({ owner: "Someone", repo: "someone.github.io" })).toBe("/");
    expect(pagesUrl({ owner: "Someone", repo: "last-banner" })).toBe(
      "https://someone.github.io/last-banner/",
    );
  });
});
