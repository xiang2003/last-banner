import {
  FATE,
  GROWS,
  sceneDef,
  STATUES,
  vowDef,
  type Boon,
  type Choice,
  type Deed,
  type End,
  type Foes,
  type SceneId,
  type VowId,
} from "../../content/fates";
import { MARCH, STOPS, type StopKind } from "../../content/march";
import type { EnemyId } from "../../content/enemies";
import type { Stage, StageEvent } from "../../content/stages";
import { deriveSeed, seededRng, type Rng } from "../../util/rng";
import { drawRiddle } from "./riddle";
import type { Stop } from "./Route";

/** Somebody or something met on the way. */
export interface Meeting {
  readonly scene: SceneId;
  readonly choices: readonly Choice[];
  /** What was done, and what came of it (null: nothing yet). */
  done: { choice: Choice; end: End } | null;
}

/** What fell due at a stop, for the march to carry out: so many seconds after the hero came. */
export interface Fallen {
  at: number;
  says: string;
  deed: Deed;
}

/** Something promised, and from which stop on it can fall due. */
interface Vow {
  id: VowId;
  from: number;
}

/** What the enemies are for so many more stops. */
interface Bent extends Foes {
  left: number;
}

const LAST = MARCH.stops;
/** Nothing else is called down on these. */
const QUIET: ReadonlySet<StopKind> = new Set(["battle", "elite"]);

/** One of `ends`, each as often as its share says. */
export function drawn<T extends { share: number }>(ends: readonly T[], rng: Rng): T {
  let at = rng() * ends.reduce((sum, { share }) => sum + share, 0);
  return ends.find(({ share }) => (at -= share) < 0) ?? ends.at(-1)!;
}

/**
 * 奇遇: whom the hero meets on a march, what they do about it, and what comes of that later. It keeps the
 * promises and what the enemies of the next stops are like; the march asks at every stop what falls due,
 * the session gives what a choice brings at once.
 */
export class Fates {
  /** The one the hero stands before (null: none). */
  now: Meeting | null = null;
  /** The ways taken so far, as the codex keeps them ("scene/choice"), by the stop's place on the path. */
  readonly taken = new Map<number, string>();
  /** Promises that wait. */
  private vows: Vow[] = [];
  private bent: Bent[] = [];
  private rng: Rng = Math.random;

  reset(seed: number): void {
    this.now = null;
    this.taken.clear();
    this.vows = [];
    this.bent = [];
    this.rng = seededRng(deriveSeed(seed, "fates"));
  }

  /** What is still to come, for whoever wants to be reminded of it. */
  get waiting(): readonly VowId[] {
    return this.vows.map(({ id }) => id);
  }

  /** The hero comes upon `scene`. */
  meet(scene: SceneId): void {
    this.now = {
      scene,
      choices: scene === "statues" ? this.statues() : sceneDef(scene).choices,
      done: null,
    };
  }

  /** The hero does the `k`th thing one can do, at the `path`th stop of their way, `layer` stops from the camp. */
  choose(k: number, path: number, layer: number): End {
    const { now } = this;
    const choice = now!.choices[k];
    const end = drawn(choice.ends, this.rng);
    now!.done = { choice, end };
    this.taken.set(path, `${now!.scene}/${choice.id}`);
    // (Whatever comes to blows here has these enemies already: what they are like next is said of the next.)
    for (const boon of end.boons) this.promise(boon, layer);
    return end;
  }

  /** The hero goes on. */
  part(): void {
    this.now = null;
  }

  private promise(boon: Boon, layer: number): void {
    if (boon.kind === "foes") {
      const { hp, hurt, crowd, stops } = boon;
      this.bent.push({ hp, hurt, crowd, left: stops });
    }
    if (boon.kind === "vow") this.vow(boon.id, layer);
  }

  /** `id` is promised, `layer` stops from the camp. */
  vow(id: VowId, layer: number): void {
    const { when } = vowDef(id);
    const from = when === "last" ? LAST : when === "later" ? Math.min(LAST, layer + GROWS) : layer + 1;
    this.vows.push({ id, from });
  }

  /**
   * What falls due now that the hero has come to `stop`, to be fought over as a stop of `kind`. Whatever is
   * told of here is over with.
   */
  fallen({ layer }: Stop, kind: StopKind): Fallen[] {
    const last = kind === "boss";
    const due = this.vows.filter(({ id, from }) => {
      if (layer < from) return false;
      // An omen is not called down on a field that has something of its own.
      return QUIET.has(kind) || !vowDef(id).ends.some(({ deeds }) => deeds.some((d) => d.kind === "omen"));
    });
    // (One omen at a time: the others wait for another field.)
    let called = false;
    const out: Fallen[] = [];
    for (const vow of due) {
      const { says, deeds } = drawn(vowDef(vow.id).ends, this.rng);
      const omen = deeds.some((d) => d.kind === "omen");
      if (omen && called) continue;
      called ||= omen;
      this.vows.splice(this.vows.indexOf(vow), 1);
      for (const deed of deeds) out.push({ at: dueAt(deed, last), says, deed });
    }
    return out.toSorted((a, b) => a.at - b.at);
  }

  /**
   * `stage`, held from the run's second `from` on, as its enemies are after all that has happened and with
   * what has `fallen` due; `own` are the two it can send as guests. One more stop is counted.
   */
  bend(
    stage: Stage,
    fallen: readonly Fallen[],
    from: number,
    own: Readonly<Record<"giant" | "aide", EnemyId>>,
  ): Stage {
    const all: Foes[] = [...this.bent, ...fallen.flatMap(({ deed }) => (deed.kind === "foes" ? [deed] : []))];
    this.bent = this.bent.map((b) => ({ ...b, left: b.left - 1 })).filter((b) => b.left > 0);
    const guests = fallen.flatMap(({ deed, at, says }): StageEvent[] =>
      deed.kind === "guest"
        ? [{ at: from + at, enemy: own[deed.who], count: deed.count, announce: says }]
        : [],
    );
    if (all.length === 0 && guests.length === 0) return stage;
    const times = (of: keyof Foes) => all.reduce((product, foe) => product * (foe[of] ?? 1), 1);
    const crowd = times("crowd");
    return {
      ...stage,
      hpMul: stage.hpMul * times("hp"),
      hurtMul: stage.hurtMul * times("hurt"),
      waves: crowd === 1 ? stage.waves : stage.waves.map((w) => ({ ...w, rateMul: w.rateMul * crowd })),
      events: [...stage.events, ...guests].toSorted((a, b) => a.at - b.at),
    };
  }

  private statues(): Choice[] {
    const { words, answer } = drawRiddle(this.rng);
    return sceneDef("statues").choices.map((choice, k) => ({
      ...choice,
      text: words[k],
      ends: [{ share: 1, ...(k === answer ? STATUES.right : STATUES.wrong) }],
    }));
  }
}

/** When it happens, after the hero has come. */
function dueAt(deed: Deed, last: boolean): number {
  const master = MARCH.masterAfter + FATE.lastAt;
  if (deed.kind === "omen") return FATE.omenAt;
  if (deed.kind === "guest") return last ? master : FATE.guestAt;
  return deed.kind === "beast" ? master : FATE.toldAt;
}

/** What one of 遠征's stops is known by, in a word: whom one met there, if one did. */
export const stopName = ({ kind, scene }: Stop): string => (scene ? sceneDef(scene).name : STOPS[kind].name);
