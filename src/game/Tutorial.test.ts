import { describe, expect, it } from "vitest";
import { LESSONS, LESSON_IDS, type LessonId } from "../content/tutorial";
import { Tutorial, type TutorialScene } from "./Tutorial";

const FIELD: TutorialScene = {
  playing: true,
  draft: null,
  heroX: 0,
  heroZ: 0,
  gems: 0,
  level: 1,
  xp: 0,
  soldiers: 0,
  formation: "wall",
  pointing: false,
};

function setup(learned: LessonId[] = []) {
  const book = {
    learned,
    learn: (ids: readonly LessonId[]) => learned.push(...ids.filter((id) => !learned.includes(id))),
  };
  const tutorial = new Tutorial(book);
  let scene = { ...FIELD };
  /** Change the scene and let `seconds` pass. */
  const step = (change: Partial<TutorialScene> = {}, seconds = 0.1) => {
    scene = { ...scene, ...change };
    let shown: LessonId | null = null;
    for (let t = 0; t < seconds - 1e-9; t += 0.1) shown = tutorial.update(0.1, scene);
    return shown;
  };
  return { tutorial, step, learned };
}

describe("Tutorial", () => {
  it("teaches moving until the hero has walked", () => {
    const { step, learned } = setup();
    expect(step({}, 5)).toBe("move");
    expect(step({ heroX: 1 })).toBe("move");
    expect(step({ heroX: 2.5 })).toBe(null);
    expect(learned).toEqual(["move"]);
  });

  it("keeps a hint up for its shortest time even when it is done at once", () => {
    const { step } = setup();
    step();
    expect(step({ heroX: 1.9 })).toBe("move");
    expect(step({ heroX: 3 })).toBe("move");
    expect(step({}, LESSONS.move.min)).toBe(null);
  });

  it("follows a run: gems, a card, a recruit, the formation, the arrows", () => {
    const { step, tutorial, learned } = setup(["move"]);
    // A soldier from the start does not bring the formation up before the first recruit.
    expect(step({ soldiers: 1 })).toBe(null);
    expect(step({ gems: 2 }, 3)).toBe("gems");
    expect(step({ xp: 1 })).toBe(null);
    expect(step({ playing: false, draft: "upgrade" }, 100)).toBe("card");
    expect(step({ playing: true, draft: null })).toBe(null);
    expect(step({ playing: false, draft: "recruit" })).toBe("recruit");
    expect(step({ playing: true, draft: null, soldiers: 2 }, 2)).toBe("formation");
    expect(step({ formation: "spread" })).toBe(null);
    expect(step({ pointing: true }, LESSONS.arrows.min)).toBe("arrows");
    expect(step({ pointing: false }, 0.3)).toBe(null);
    expect(learned).toEqual(LESSON_IDS);
    expect(tutorial.active).toBe(false);
  });

  it("steps aside for a draft and comes back", () => {
    const { step } = setup();
    expect(step()).toBe("move");
    expect(step({ playing: false, draft: "recruit" })).toBe("recruit");
    expect(step({ playing: true, draft: null })).toBe("move");
    expect(step({ playing: false })).toBe(null);
  });

  it("gives up on a battlefield hint after a while, counting only the time it is seen", () => {
    const { step, learned } = setup(["move", "gems", "card", "recruit"]);
    step({ soldiers: 1 }, 1);
    step({ playing: false }, LESSONS.formation.max * 2);
    expect(learned).not.toContain("formation");
    step({ playing: true }, LESSONS.formation.max);
    expect(learned).toContain("formation");
  });

  it("can be skipped", () => {
    const { step, tutorial, learned } = setup();
    step();
    tutorial.skip();
    expect(learned).toEqual(LESSON_IDS);
    expect(step({ gems: 3 }, 1)).toBe(null);
  });

  it("has wording for both keyboard and touch, without keys on touch", () => {
    for (const id of LESSON_IDS) {
      expect(LESSONS[id].keys).not.toBe("");
      expect(LESSONS[id].touch).not.toMatch(/WASD|空白鍵|數字|按鍵/);
    }
  });
});
