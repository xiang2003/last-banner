/**
 * What dealt the damage: a hero weapon, an awakened passive (荊棘), a secret's boon (冥燈), a kind of
 * soldier, an omen (天降異象), the giant the soldiers became (萬軍化身, by its faction), the one the
 * hero rode (坐騎), a beaten mini-boss in their service (降將), or whoever else lives in the camp (夜襲營地).
 */
export type MeterKind =
  | "weapon"
  | "awaken"
  | "secret"
  | "risen"
  | "soldier"
  | "omen"
  | "ploy"
  | "colossus"
  | "mount"
  | "general"
  | "trait"
  | "raid";

/** One damage source over a run. */
export interface MeterRow {
  kind: MeterKind;
  id: string;
  /** Seconds it was in play (owned weapon, awakened passive, soldier type in the army). */
  time: number;
  /** Damage it took off enemies (capped at the HP they had left, so overkill does not count). */
  damage: number;
}

/** The run's damage tally per source, for the end-of-run table. */
export class DamageMeter {
  private readonly rows = new Map<MeterKind, Map<string, MeterRow>>();

  private row(kind: MeterKind, id: string): MeterRow {
    let byId = this.rows.get(kind);
    if (!byId) {
      byId = new Map();
      this.rows.set(kind, byId);
    }
    let row = byId.get(id);
    if (!row) {
      row = { kind, id, time: 0, damage: 0 };
      byId.set(id, row);
    }
    return row;
  }

  /** `id` was in play for another `dt` seconds. */
  tick(kind: MeterKind, id: string, dt: number): void {
    this.row(kind, id).time += dt;
  }

  /** `id` dealt `amount` damage. */
  hit(kind: MeterKind, id: string, amount: number): void {
    if (amount > 0) this.row(kind, id).damage += amount;
  }

  clear(): void {
    this.rows.clear();
  }

  /** The sources of `kind`, most damage first. */
  list(kind: MeterKind): MeterRow[] {
    return [...(this.rows.get(kind)?.values() ?? [])].toSorted((a, b) => b.damage - a.damage);
  }

  /** Damage dealt by every source. */
  get total(): number {
    let sum = 0;
    for (const byId of this.rows.values()) for (const r of byId.values()) sum += r.damage;
    return sum;
  }
}

/** Damage per second of a row over the time it was in play. */
export function dps(row: MeterRow): number {
  return row.time > 0 ? row.damage / row.time : 0;
}
