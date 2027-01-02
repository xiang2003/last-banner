import { SOLDIERS, type SoldierId } from "../../content/army";
import type { Ending } from "../../content/chronicle";
import type { Deed, NovelWay } from "../../content/novel";
import { SCHOOLS } from "../../content/schools";
import type { MeterKind, MeterRow } from "../../game/DamageMeter";
import type { Session } from "../../game/Session";
import type { NovelRun } from "../../meta/novel";
import { sourceName } from "../runRecord";

/** Whoever can have done the most harm. */
const KINDS: readonly MeterKind[] = [
  ...(["weapon", "awaken", "secret", "risen", "trait", "mount"] as const),
  ...(["soldier", "general", "colossus", "raid", "omen"] as const),
];
/** So many of the soldiers are named. */
const NAMED = 3;

/** A name from the damage table without the signs before it. */
const plain = (name: string): string => name.replace(/^[✦◆✧]/u, "").replace(/^.+・/u, "");

function wayOf({ mode, arena, march }: Session): NovelWay | null {
  if (mode.tale) return "tale";
  if (mode.throne) return "throne";
  if (mode.sand) return "sand";
  if (mode.raid) return "raid";
  if (arena.inside) return "arena";
  return march.route ? "march" : null;
}

/** What the storyteller is told of the run that has just ended. */
export function novelRun(s: Session, ending: Ending, deeds: readonly Deed[]): NovelRun {
  const { meter } = s;
  const name = (row: MeterRow) => plain(sourceName(s, row));
  const weapon = meter.list("weapon").at(0);
  const best = KINDS.flatMap((kind) => meter.list(kind))
    .toSorted((a, b) => b.damage - a.damage)
    .at(0);
  return {
    hero: s.heroId,
    stage: s.stageId,
    way: wayOf(s),
    ending,
    endless: s.endless,
    seconds: s.elapsed,
    kills: s.kills,
    level: s.xp.level,
    school: s.schoolId ? SCHOOLS[s.schoolId].name : "",
    weapon: weapon ? name(weapon) : "",
    soldiers: meter
      .list("soldier")
      .slice(0, NAMED)
      .map(({ id }) => SOLDIERS[id as SoldierId].name),
    best: best && best.damage > 0 ? { name: name(best), share: (best.damage / meter.total) * 100 } : null,
    deeds: [...deeds],
  };
}
