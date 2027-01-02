import { dps, type MeterRow } from "../game/DamageMeter";
import type { Session } from "../game/Session";
import { shortNumber } from "../util/format";
import { clock, el } from "./dom";
import { dpsText, sourceName } from "./runRecord";

/** The damage table: every weapon, awakening and soldier type, with time in play and DPS. */
export function meterTable(box: HTMLElement, s: Session): void {
  const meter = s.meter;
  const total = meter.total;
  box.replaceChildren();
  if (total <= 0) return;
  const table = el(box, "table", "ui-stats-table");
  const head = el(el(table, "thead", ""), "tr", "");
  for (const label of ["來源", "作用時間", "總傷害", "DPS"]) el(head, "th", "", label);
  const body = el(table, "tbody", "");
  const section = (title: string, rows: readonly MeterRow[]) => {
    if (rows.length === 0) return;
    const sum = rows.reduce((a, r) => a + r.damage, 0);
    const tr = el(body, "tr", "ui-stats-section");
    el(tr, "td", "", title);
    el(tr, "td", "", "");
    el(tr, "td", "", shortNumber(sum));
    el(tr, "td", "", `${Math.round((sum / total) * 100)}%`);
    for (const r of rows) {
      const row = el(body, "tr", "ui-stats-row");
      row.style.setProperty("--share", `${(r.damage / total) * 100}%`);
      el(row, "td", "ui-stats-name", sourceName(s, r));
      el(row, "td", "", clock(r.time));
      el(row, "td", "", shortNumber(r.damage));
      el(row, "td", "", dpsText(dps(r)));
    }
  };
  const heroRows = (["weapon", "awaken", "secret", "risen", "trait", "mount"] as const)
    .flatMap((kind) => meter.list(kind))
    .toSorted((a, b) => b.damage - a.damage);
  section("英雄", heroRows);
  section("兵種", [...meter.list("soldier"), ...meter.list("general"), ...meter.list("colossus")]);
  section("守營的人", meter.list("raid"));
  section(
    "天象",
    meter.list("omen").filter((r) => r.damage > 0),
  );
}
