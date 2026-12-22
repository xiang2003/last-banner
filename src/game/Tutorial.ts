import { LESSONS, LESSON_IDS, type LessonId } from "../content/tutorial";
import type { DraftKind } from "./progression";

/** What the tutorial looks at each frame. It only reads the run, so it cannot change it. */
export interface TutorialScene {
  /** The hero is in play (no draft open, not dead, not paused). */
  playing: boolean;
  /** The draft on screen, if one is. */
  draft: DraftKind | null;
  heroX: number;
  heroZ: number;
  /** Experience gems lying on the field. */
  gems: number;
  level: number;
  xp: number;
  soldiers: number;
  formation: string;
  /** An edge arrow is on screen. */
  pointing: boolean;
}

/** Where learned lessons are kept (meta/Progress). */
export interface LessonBook {
  readonly learned: readonly LessonId[];
  learn(ids: readonly LessonId[]): void;
}

/** Metres walked that show the player has found the controls. */
const WALKED = 2;
/** A longer step than this in one frame is a new run or a skip, not walking. */
const JUMP = 2;

/** Whether a lesson's moment is on screen now. */
const RELEVANT: Record<LessonId, (s: TutorialScene) => boolean> = {
  move: (s) => s.playing,
  gems: (s) => s.playing && s.gems > 0,
  card: (s) => s.draft === "upgrade" || s.draft === "startSkill" || s.draft === "chest",
  recruit: (s) => s.draft === "recruit" || s.draft === "startSoldier",
  formation: (s) => s.playing && s.soldiers > 0,
  arrows: (s) => s.playing && s.pointing,
};

/** Lessons that wait for another: a hero may start with a soldier, but one thing at a time. */
const AFTER: Partial<Record<LessonId, LessonId>> = { formation: "recruit" };

/**
 * Picks the first-run hint to show. One at a time; a hint on screen stays until the player does the
 * thing (or its time is up), stepping aside while a draft is open.
 */
export class Tutorial {
  private lesson: LessonId | null = null;
  /** Seconds the current lesson has been on screen. */
  private shownFor = 0;
  private walked = 0;
  private done = false;
  private last: TutorialScene | null = null;

  constructor(private readonly book: LessonBook) {}

  /** Whether there is anything left to teach. */
  get active(): boolean {
    return LESSON_IDS.some((id) => !this.book.learned.includes(id));
  }

  /** Advance by `dt` seconds; returns the hint to show now, or null. */
  update(dt: number, scene: TutorialScene): LessonId | null {
    const before = this.last ?? scene;
    this.last = { ...scene };
    if (!this.active) return (this.lesson = null);

    if (this.lesson) {
      this.watch(this.lesson, before, scene);
      const { min, max, draft } = LESSONS[this.lesson];
      // Only time on screen counts: not while paused or behind a draft.
      if (draft || scene.playing) this.shownFor += dt;
      if ((this.done && this.shownFor >= min) || this.shownFor >= max) {
        this.book.learn([this.lesson]);
        this.lesson = null;
      }
    }
    // A draft's hint goes over a battlefield one, which comes back afterwards if still needed.
    const next = LESSON_IDS.find((id) => this.due(id) && RELEVANT[id](scene));
    if (next && (!this.lesson || (LESSONS[next].draft && !LESSONS[this.lesson].draft))) this.begin(next);
    if (!this.lesson) return null;
    return LESSONS[this.lesson].draft ? this.lesson : scene.playing ? this.lesson : null;
  }

  /** Forget the hint on screen (a new run); what was learned stays learned. */
  reset(): void {
    this.lesson = null;
    this.last = null;
  }

  /** The player has seen enough: every lesson counts as learned. */
  skip(): void {
    this.book.learn(LESSON_IDS);
    this.reset();
  }

  private due(id: LessonId): boolean {
    const { learned } = this.book;
    const first = AFTER[id];
    return !learned.includes(id) && (!first || learned.includes(first));
  }

  private begin(id: LessonId): void {
    this.lesson = id;
    this.shownFor = 0;
    this.walked = 0;
    this.done = false;
  }

  /** Note whether the player has just done what `id` teaches. */
  private watch(id: LessonId, before: TutorialScene, now: TutorialScene): void {
    if (id === "move") {
      const step = Math.hypot(now.heroX - before.heroX, now.heroZ - before.heroZ);
      if (step < JUMP) this.walked += step;
      this.done ||= this.walked >= WALKED;
    } else if (id === "gems") {
      this.done ||= now.level > before.level || now.xp > before.xp;
    } else if (id === "formation") {
      this.done ||= now.formation !== before.formation;
    } else if (id === "arrows") {
      this.done ||= !now.pointing;
    } else {
      this.done ||= !RELEVANT[id](now);
    }
  }
}
