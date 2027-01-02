import { affixText } from "../content/affixes";
import { SOLDIERS, type FactionId, type SoldierId } from "../content/army";
import { COLOSSI } from "../content/colossi";
import { fusionDef } from "../content/fusions";
import { formInfo, type FormId } from "../content/evolutions";
import { dailyCurseText, dailyFor } from "../content/daily";
import type { WornGear } from "../content/gear";
import { HEROES, type HeroId } from "../content/heroes";
import { generalName, type GeneralId } from "../content/generals";
import { STOPS } from "../content/march";
import { wayText } from "./marchTrail";
import { mountName, type MountId } from "../content/mounts";
import { rankName } from "../content/ranks";
import { countText, RIFTS } from "../content/rifts";
import { SCHOOLS } from "../content/schools";
import { BOONS, type BoonId } from "../content/secrets";
import { STAGES } from "../content/stages";
import { OMENS, type OmenId } from "../content/omens";
import { BAGS, type BagId } from "../content/ploys";
import { RAID_NAME } from "../content/raid";
import { SAND_NAME } from "../content/sand";
import { THRONE_NAME } from "../content/throne";
import { BLESSINGS } from "../content/tower";
import { PASSIVES, WEAPONS, type WeaponId } from "../content/upgrades";
import { dps, type MeterRow } from "../game/DamageMeter";
import type { March } from "../game/march/March";
import type { Session } from "../game/Session";
import type { RiftRecord } from "../game/rift/Rift";
import { STAR_SOURCE } from "../game/tower/laws";
import type { TowerRecord } from "../game/tower/Tower";
import type { RunOutcome } from "../meta/Progress";
import { shortNumber } from "../util/format";
import { clock } from "./dom";
import { isFusion } from "../game/fusion";
import type { Loot } from "../meta/forge";
import { ringText, vowText } from "./arenaUi";
import { keeperName, raidLine, raidText, raidTitle } from "./raidUi";
import { sandLine, sandText, sandTitle } from "./sandUi";
import { nightLine, nightText, nightTitle } from "./throneUi";
import { taleLine, taleTitle } from "./taleUi";
import { TALES_NAME } from "../content/tales";
import { gearName } from "./gearUi";
import { rivalName } from "../content/rivals";
import type { RivalRecord } from "../game/rival/Vendetta";

/** The name a damage source goes by in the end-of-run table: ✦ an evolved form, ◆ a fused skill, ✧ an awakening. */
export function sourceName(s: Session, r: MeterRow): string {
  if (r.kind === "soldier") return SOLDIERS[r.id as SoldierId].name;
  if (r.kind === "raid") return keeperName(r.id);
  if (r.kind === "omen") return `象・${OMENS[r.id as OmenId].name}`;
  if (r.kind === "ploy") return `錦囊・${BAGS[r.id as BagId].name}`;
  if (r.kind === "colossus") return `化身・${COLOSSI[r.id as FactionId].name}`;
  if (r.kind === "mount") return `坐騎・${mountName(r.id as MountId)}`;
  if (r.kind === "general") return `降將・${generalName(r.id as GeneralId)}`;
  if (r.kind === "trait" && s.schoolId) return `流派・${SCHOOLS[s.schoolId].name}`;
  if (r.kind === "risen" || r.kind === "trait") return HEROES[r.id as HeroId].trait.name;
  if (r.kind === "awaken") return `✧${PASSIVES[r.id as keyof typeof PASSIVES].awakening.name}`;
  if (r.id === STAR_SOURCE) return "墜星";
  if (r.kind === "secret") return `秘・${BOONS[r.id as BoonId].name}`;
  if (isFusion(r.id)) return `◆${fusionDef(r.id).name}`;
  const id = r.id as keyof typeof WEAPONS;
  // (What was fused into something else goes on in its last form.)
  const form = s.evolvedForm(id) ?? keptForm(s, id);
  return form ? `✦${formInfo(id, form).name}` : WEAPONS[id].name;
}

/** The form weapon `id` goes on in beside a fused skill, if it does. */
function keptForm(s: Session, id: WeaponId): FormId | undefined {
  return [...s.loadout.remnants.values()].flat().find((r) => r.weapon === id)?.form;
}

/** How the run ended, as the end panel's title. */
export function endTitle(s: Session): string {
  const ring = s.arena.inside;
  const night = s.throne.record(s.xp.level);
  if (night) return nightTitle(night);
  const told = s.tale.record();
  if (told) return taleTitle(told, s.hasRetreated);
  const table = s.sand.record(s.elapsed);
  if (table) return sandTitle(table, s.hasRetreated);
  const watch = s.raid.record(s.elapsed);
  if (watch) return raidTitle(watch, s.hasRetreated);
  if (s.state === "won") return s.march.on ? "遠征完成！" : ring ? "擂台稱王！" : "勝利！";
  return s.hasRetreated ? "撤退" : ring ? "敗下陣來" : "陣亡";
}

/** Whoever fought, and by which way (流派). */
const heroTitle = ({ heroId, schoolId }: Session): string =>
  `${HEROES[heroId].name}${schoolId ? `「${SCHOOLS[schoolId].name}」` : ""}`;

/** What set the run apart from a plain one, or "". */
export function modeName(s: Session): string {
  if (s.mode.daily) return `每日挑戰 ${s.mode.daily.date}`;
  if (s.march.on) return "遠征";
  if (s.arena.inside) return "鏡中擂台";
  if (s.throne.on) return THRONE_NAME;
  if (s.tale.on) return TALES_NAME;
  if (s.sand.on) return SAND_NAME;
  if (s.raid.on) return RAID_NAME;
  const flags = s.mode.rank > 0 ? [rankName(s.mode.rank)] : [];
  return [...(s.endless ? ["無盡"] : []), ...flags].join("・");
}

/** The run in one line, as it stands under the end panel's title. */
export function summaryLine(s: Session): string {
  const mode = modeName(s);
  const night = s.throne.record(s.xp.level);
  if (night) return `${mode}　${nightLine(night)}`;
  const told = s.tale.record();
  if (told) return taleLine(told);
  const table = s.sand.record(s.elapsed);
  if (table) return sandLine(table);
  const watch = s.raid.record(s.elapsed);
  if (watch) return `${mode}　${raidLine(watch)}　等級 ${s.xp.level}　擊殺 ${s.kills}`;
  const clocked = clock(s.elapsed);
  const how = s.arena.inside ? `贏得 ${s.arena.won} 回合　用時 ${clocked}` : `存活 ${clocked}`;
  const kills = s.arena.inside ? "" : `　擊殺 ${s.kills}`;
  const school = s.schoolId ? `流派・${SCHOOLS[s.schoolId].name}　` : "";
  return `${mode && `${mode}　`}${school}${how}　等級 ${s.xp.level}${kills}`;
}

/** The rounds of 鏡中擂台. */
function ringLines(s: Session): string[] {
  const { arena } = s;
  if (!arena.inside) return [];
  const vows = vowText(arena);
  return [
    `贏得 ${arena.won} 回合　喝采 ${arena.crowd.cheers} 次${vows && `　自縛：${vows}`}`,
    ...(arena.path.length > 0 ? [`對手：${ringText(arena, s.state === "dead" && !s.hasRetreated)}`] : []),
  ];
}

/** How far the run got in 通天塔. */
export function towerText({ cleared, fell }: TowerRecord): string {
  return fell > 0 ? `通天塔 第 ${fell} 層（通過 ${cleared} 層）` : `通天塔 通過 ${cleared} 層`;
}

/** The way a march took: every stop it came to, and what waited there. */
function marchText({ path, fates }: March): string[] {
  const stops = path.map(({ name, kind }, k) => {
    const way = fates.taken.get(k);
    return `${name}（${way ? wayText(way) : STOPS[kind].name}）`;
  });
  return stops.length > 0 ? [`路線：${stops.join("→")}`] : [];
}

/** How a visit to another world went. */
export function riftText({ id, score, stars }: RiftRecord): string {
  return `異界・${RIFTS[id].name} ${"★".repeat(stars)}${"☆".repeat(3 - stars)}　${countText(id, score)}`;
}

/** 宿敵 on this field, and how it went. */
function rivalText({ found, beaten, won }: RivalRecord): string[] {
  if (!found) return [];
  const how = beaten ? "打倒" : won ? "敗給他" : "未分勝負";
  return [`宿敵：${rivalName(found)} Lv ${found.level}（${how}）`];
}

/** What the run brought back for the craftsman, if anything. */
function lootText({ iron, core, pieces }: Loot): string[] {
  const got = [
    ...(iron > 0 ? [`天鐵 ${iron}`] : []),
    ...(core > 0 ? [`塔心 ${core}`] : []),
    ...pieces.map(gearName),
  ];
  return got.length > 0 ? [`帶回：${got.join("、")}`] : [];
}

/** A piece worn, with its lines. */
function gearWords(piece: WornGear): string {
  const lines = (piece.affixes ?? []).map(affixText);
  return lines.length > 0 ? `${gearName(piece)}（${lines.join("；")}）` : gearName(piece);
}

/** 懸賞 the run fulfilled. */
function metLine({ bounties }: RunOutcome): string[] {
  return bounties.length > 0 ? [`懸賞：${bounties.map((b) => b.name).join("、")}`] : [];
}

/** A damage rate: whole and shortened from 10 up, one decimal below. */
export function dpsText(v: number): string {
  return v >= 10 ? shortNumber(v) : v.toFixed(1);
}

/** What the player ran on, which tells a phone's playtest from a desktop's. */
export interface RunDevice {
  version: string;
  width: number;
  height: number;
  touch: boolean;
}

/**
 * The run that just ended as plain text, to paste into a playtest note or a chat: how it went, the
 * build it ended with and the damage table. It holds nothing about the player.
 */
export function runRecord(s: Session, outcome: RunOutcome | null, device: RunDevice): string {
  const mode = modeName(s);
  const played = `${device.touch ? "觸控" : "鍵鼠"} ${device.width}×${device.height}`;
  const night = s.throne.record(s.xp.level);
  if (night) {
    const merit = outcome ? [`戰功 ${outcome.merit}`] : [];
    return [
      `《殘旗》${device.version}　${mode}　${nightTitle(night)}`,
      ...nightText(night),
      ...merit,
      played,
    ].join("\n");
  }
  const told = s.tale.record();
  if (told)
    return [
      `《殘旗》${device.version}　${endTitle(s)}`,
      `${taleLine(told)}　用時 ${clock(s.elapsed)}${outcome ? `　戰功 ${outcome.merit}` : ""}`,
      played,
    ].join("\n");
  const table = s.sand.record(s.elapsed);
  const watch = s.raid.record(s.elapsed);
  const merit = outcome ? `　戰功 ${outcome.merit}` : "";
  const apart = table ? sandText(table) : watch && raidText(watch);
  const lines = apart
    ? [
        `《殘旗》${device.version}　${mode}　${endTitle(s)}`,
        `${heroTitle(s)}　擊殺 ${s.kills}${merit}`,
        ...apart,
      ]
    : [
        `《殘旗》${device.version}　${endTitle(s)}`,
        `${heroTitle(s)}・${s.arena.inside ? mode : `${STAGES[s.stageId].name}${mode && `（${mode}）`}`}`,
        `存活 ${clock(s.elapsed)}　等級 ${s.xp.level}　擊殺 ${s.kills}${merit}`,
      ];
  if (s.march.on) lines.push(...marchText(s.march));
  lines.push(...ringLines(s));
  if (s.tower.record) lines.push(towerText(s.tower.record));
  lines.push(...s.rift.past.map(riftText));
  lines.push(...rivalText(s.vendetta.record(s.state === "dead" ? [] : null)));
  if (outcome) lines.push(...lootText(outcome.loot), ...metLine(outcome));
  if (s.mode.daily) lines.push(`詛咒：${dailyCurseText(dailyFor(s.mode.daily.date))}`);
  const weapons = [...s.weaponLevels()].map(([id, level]) => {
    const fusion = s.fusedSkill(id);
    if (fusion) {
      const kept = s.remnantsOf(id).map((r) => `＋${formInfo(r.weapon, r.form).name}`);
      return `◆${fusionDef(fusion).name}${kept.join("")}`;
    }
    const form = s.evolvedForm(id);
    return form ? `✦${formInfo(id, form).name}` : `${WEAPONS[id].name} ${level}`;
  });
  if (weapons.length > 0) lines.push(`武器：${weapons.join("、")}`);
  const passives = [...s.loadout.passives].map(([id, level]) =>
    s.loadout.isAwakened(id) ? `✧${PASSIVES[id].awakening.name}` : `${PASSIVES[id].name} ${level}`,
  );
  if (passives.length > 0) lines.push(`被動：${passives.join("、")}`);
  const army = s.army.list.map((x) => `${x.def.name}${"★".repeat(x.star)}`);
  // (Who stood on the table has been told.)
  if (army.length > 0 && !table) lines.push(`軍隊：${army.join("、")}`);
  if (s.loadout.blessings.length > 0)
    lines.push(`塔之恩賜：${s.loadout.blessings.map((b) => BLESSINGS[b].name).join("、")}`);
  if (s.boosts.gear.length > 0) lines.push(`裝備：${s.boosts.gear.map(gearWords).join("、")}`);
  if (s.boons.length > 0) lines.push(`秘能：${s.boons.map((b) => BOONS[b].name).join("、")}`);

  const total = s.meter.total;
  if (total > 0) {
    lines.push("傷害：");
    const rows = (
      [
        "weapon",
        "awaken",
        "secret",
        "risen",
        "trait",
        "mount",
        "soldier",
        "general",
        "omen",
        "ploy",
        "colossus",
      ] as const
    )
      .flatMap((kind) => s.meter.list(kind))
      .filter((r) => r.damage > 0)
      .toSorted((a, b) => b.damage - a.damage);
    for (const r of rows) {
      const share = Math.round((r.damage / total) * 100);
      lines.push(`  ${sourceName(s, r)}　${shortNumber(r.damage)}（${share}%）　DPS ${dpsText(dps(r))}`);
    }
  }
  lines.push(played);
  return lines.join("\n");
}
