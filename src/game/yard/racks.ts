import { SOLDIERS, type SoldierId } from "../../content/army";
import { formsOf } from "../../content/evolutions";
import { FUSION_IDS, FUSIONS, type FusionId } from "../../content/fusions";
import { PASSIVES, WEAPONS, type PassiveId, type WeaponId } from "../../content/upgrades";
import { fuse } from "../fusion";
import { MAX_PASSIVES, MAX_WEAPONS, maxLevel, type Loadout } from "../progression";

/** Something that lies in the racks of 練武場. */
export type Piece =
  | { kind: "weapon"; id: WeaponId }
  | { kind: "passive"; id: PassiveId }
  | { kind: "soldier"; id: SoldierId }
  | { kind: "fusion"; id: FusionId };

/** All there is for a hero whose own weapon is `own`: only what belongs to another is left out. */
export function racksOf(own: WeaponId): Piece[] {
  const open = (id: WeaponId) => id === own || !("exclusive" in WEAPONS[id]);
  return [
    ...(Object.keys(WEAPONS) as WeaponId[]).filter(open).map((id) => ({ kind: "weapon", id }) as const),
    ...FUSION_IDS.filter((id) => FUSIONS[id].needs.weapons.every(open)).map(
      (id) => ({ kind: "fusion", id }) as const,
    ),
    ...(Object.keys(PASSIVES) as PassiveId[]).map((id) => ({ kind: "passive", id }) as const),
    ...(Object.keys(SOLDIERS) as SoldierId[]).map((id) => ({ kind: "soldier", id }) as const),
  ];
}

/** The most stars a soldier can have. */
const STARS = 3;

/**
 * How far a piece goes. A weapon: its first level, its last, then each of its forms; a passive: its first
 * level, and its last with the awakening; a soldier: star by star; a fused skill is there or not.
 */
export function stepsOf(piece: Piece): number {
  if (piece.kind === "weapon") return 2 + formsOf(piece.id).length;
  if (piece.kind === "passive") return 2;
  return piece.kind === "soldier" ? STARS : 1;
}

/** How far it has been taken (0: it still lies there). */
export function stepAt(loadout: Loadout, piece: Piece): number {
  const { weapons, passives, evolved, fused, roster } = loadout;
  if (piece.kind === "fusion") return fused.get(FUSIONS[piece.id].needs.weapons[0]) === piece.id ? 1 : 0;
  if (piece.kind === "soldier")
    return Math.max(0, ...roster.list().map(({ type, star }) => (type === piece.id ? star : 0)));
  const level = (piece.kind === "weapon" ? weapons.get(piece.id) : passives.get(piece.id)) ?? 0;
  if (level === 0 || (piece.kind === "weapon" && fused.has(piece.id))) return 0;
  const form = piece.kind === "weapon" ? evolved.get(piece.id) : undefined;
  if (form && piece.kind === "weapon") return 3 + formsOf(piece.id).indexOf(form);
  return level < maxLevel({ ...piece, level }) ? 1 : 2;
}

/** Whether there is still a hand free for a piece that is not worn yet. */
export function fits(loadout: Loadout, piece: Piece): boolean {
  if (stepAt(loadout, piece) > 0) return true;
  if (piece.kind === "soldier") return loadout.roster.room;
  if (piece.kind === "passive") return loadout.passives.size < MAX_PASSIVES;
  const slot = piece.kind === "weapon" ? piece.id : FUSIONS[piece.id].needs.weapons[0];
  return loadout.weapons.has(slot) || loadout.weapons.size < MAX_WEAPONS;
}

/** The last level of a weapon. */
const grown = (id: WeaponId) => WEAPONS[id].levels.length;

/** Take `piece` as far as `step`, or put it back (0). */
export function put(loadout: Loadout, piece: Piece, step: number): void {
  const { weapons, passives, evolved, fused, remnants, roster } = loadout;
  const bare = (id: WeaponId, level: number) => {
    fused.delete(id);
    evolved.delete(id);
    remnants.delete(id);
    if (level > 0) weapons.set(id, level);
    else weapons.delete(id);
  };
  if (piece.kind === "passive") {
    const last = maxLevel({ ...piece, level: 1 });
    if (step > 0) passives.set(piece.id, step > 1 ? last : 1);
    else passives.delete(piece.id);
  } else if (piece.kind === "soldier") {
    for (const { uid } of roster.list().filter(({ type }) => type === piece.id)) roster.remove(uid);
    if (step > 0) roster.welcome(piece.id, step);
  } else if (piece.kind === "weapon") {
    bare(piece.id, step > 1 ? grown(piece.id) : step);
    const form = formsOf(piece.id)[step - 3];
    if (form) evolved.set(piece.id, form);
  } else {
    const [slot, second] = FUSIONS[piece.id].needs.weapons;
    bare(slot, step > 0 ? grown(slot) : 0);
    if (step === 0) return;
    if (second) bare(second, grown(second));
    fuse(loadout, piece.id);
  }
}
