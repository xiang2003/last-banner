import { synergyDef, type SynergyId } from "../content/army";
import { tierFor } from "../game/army/Army";

/** What a changed head count does for one synergy, in the words a recruit card shows. */
export interface SynergyChange {
  /** `gain`: a tier switches on; `lose`: one switches off; `next`: not yet; `top`: nothing left to gain. */
  kind: "gain" | "lose" | "next" | "top";
  /** Its tier after the change (0: none). */
  tier: number;
  label: string;
  text: string;
}

/** The effect going from `now` to `after` soldiers brings, takes away, or brings nearer. */
export function synergyChange(id: SynergyId, now: number, after: number): SynergyChange {
  const { tiers } = synergyDef(id);
  const was = tierFor(id, now);
  const tier = tierFor(id, after);
  if (tier > was) return { kind: "gain", tier, label: "啟動", text: tiers[tier - 1].text };
  if (tier < was) return { kind: "lose", tier, label: "失去", text: tiers[was - 1].text };
  const next = tiers[tier];
  if (!next) return { kind: "top", tier, label: "已滿", text: tiers[tier - 1].text };
  return { kind: "next", tier, label: `再 ${next.count - after} 名`, text: next.text };
}
