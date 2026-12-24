import { MOUNT_IDS, type MountId } from "../content/mounts";
import { STABLE_TOP, type Steed } from "../content/stable";

/** 馴獸師 as a save keeps him: his level, the giants he has tamed, and the one that goes along. */
export interface Stable {
  level: number;
  tamed: MountId[];
  steed: MountId | null;
}

export const newStable = (): Stable => ({ level: 1, tamed: [], steed: null });

/** Reads any stored value into a valid stable: whatever is malformed or unknown is left out. */
export function readStable(raw: unknown): Stable {
  const stable = newStable();
  if (typeof raw !== "object" || raw === null) return stable;
  const { level, tamed, steed } = raw as Partial<Record<keyof Stable, unknown>>;
  if (typeof level === "number" && level >= 1) stable.level = Math.min(Math.floor(level), STABLE_TOP);
  if (Array.isArray(tamed)) stable.tamed = MOUNT_IDS.filter((id) => tamed.includes(id));
  stable.steed = stable.tamed.find((id) => id === steed) ?? null;
  return stable;
}

/** What the next run takes along. */
export const steedOf = ({ level, steed }: Stable): Steed | undefined =>
  steed ? { id: steed, level } : undefined;
