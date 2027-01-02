import { ARMY, SOLDIERS, STAR_TRAITS, synergyDef, type SoldierId } from "../content/army";
import { affixBrief, affixText, linesAbout } from "../content/affixes";
import { affixArt } from "../content/affixIcons";
import { BLESSING_ICONS, BOOST_ICONS, CURSE_ICONS, DIE_FACES, JOKER_ICON } from "../content/cardIcons";
import { CORRUPTION } from "../content/endless";
import { WEAPON_COLORS } from "../content/evolutions";
import { FUSION_ICONS } from "../content/fusionIcons";
import { fusionDef } from "../content/fusions";
import type { PixelArt } from "../content/icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "../content/loadoutIcons";
import { STOPS } from "../content/march";
import { REST_ICONS, stopArt } from "../content/marchIcons";
import { MENU_ICONS, mainColour } from "../content/menuIcons";
import { TACTIC_ICONS } from "../content/sandIcons";
import { EDICT_ICONS } from "../content/throneIcons";
import { GUARDS, STAKES } from "../content/schools";
import { STAGES } from "../content/stages";
import { GAMBLE, PASSIVES, WEAPONS, type WeaponId } from "../content/upgrades";
import type { Stop } from "../game/march/Route";
import { wordsFor } from "../game/march/words";
import { fusionHint, REMNANT_POWER, remnantText, type Remnant } from "../game/fusion";
import { describeOffer, maxLevel, type Offer } from "../game/progression";
import type { Session } from "../game/Session";
import { LAND_TONES } from "../render/mapPaint";
import type { PortraitSource } from "../render/Portraits";
import { wearTone } from "./affixUi";
import { artImage, chip, portrait } from "./art";
import { el } from "./dom";
import { fateArt, fateWords } from "./fateCard";
import { legacyFoot } from "./legacyUi";
import { artOf, iconImage, offerIcon } from "./LoadoutBar";
import { synergyIcon, tierStyle } from "./SynergyPanel";
import { synergyChange } from "./synergyChange";
import { towerLines } from "./TowerHud";

/** Soldiers a merge takes away beyond the one it makes. */
const MERGED_AWAY = ARMY.mergeCount - 1;

/**
 * One card of a draft: a picture large enough to know it by, its name, and a line on what it does. What
 * can be counted (levels, soldiers toward a merge, heads toward a synergy) is shown in marks, not words.
 */
export function draftCard(
  parent: HTMLElement,
  offer: Offer,
  index: number,
  session: Session,
  portraits: PortraitSource,
  /** Levels it gives (a skill's card: one). */
  levels = 1,
): HTMLButtonElement {
  const d = describeOffer(offer);
  const card = el(parent, "button", `ui-card ${looks(offer)}`);
  const art = el(card, "span", "ui-card-art");
  if (offer.kind === "fate" || offer.kind === "onward")
    art.append(artImage(fateArt(offer, session.march.fates.now!.scene), "ui-card-icon"));
  else picture(art, offer, portraits);
  el(card, "span", "ui-card-key key", offer.kind === "stake" ? "空白" : String(index + 1));
  const words = el(card, "span", "ui-card-words");
  const soldier = soldierOn(offer);
  el(words, "span", "ui-card-title", soldier ? SOLDIERS[soldier.id].name : d.title);

  if (soldier) {
    card.dataset.faction = SOLDIERS[soldier.id].faction;
    if (soldier.star > 1) el(art, "span", "ui-card-stars", "★".repeat(soldier.star));
  }
  const news = ribbon(offer, session.loadout.roster.picked);
  if (news) el(art, "span", "ui-card-ribbon", news);

  if (offer.kind === "stake") {
    el(art, "span", "ui-card-odds", `${Math.round(offer.joker * 100)}%`).title = "翻到鬼牌的機會";
    el(words, "span", "ui-card-text", d.text);
  } else if (offer.kind === "recruit") recruitWords(card, words, offer, session, d.text);
  else if (offer.kind === "fate" || offer.kind === "onward") fateWords(words, offer);
  else if (offer.kind === "road") roadWords(card, words, offer.stop);
  else {
    const steps = climb(offer, levels);
    if (steps) {
      const { from, to, max } = steps;
      marks(words, from, to, max, "ui-card-levels").title = `等級 ${to} / ${max}`;
    }
    if (offer.kind === "curse")
      chip(words, MENU_ICONS.medal, `+${Math.round(CORRUPTION.merit * 100)}%`, "本局的戰功", "ui-card-pay");
    if (offer.kind === "tower") el(words, "span", "ui-card-tag", d.tag);
    if (offer.kind === "tower" && d.lines) towerLines(words, d.lines);
    el(words, "span", "ui-card-text", d.text);
    if (offer.kind === "inherit") {
      if (d.lines) towerLines(words, d.lines);
    } else if (d.note && offer.kind !== "blessing") el(words, "span", "ui-card-note", d.note);
    if (offer.kind === "fuse") remnantRow(words, offer.kept);
    // A merge that a promotion completes takes soldiers away; an heirloom may be one more of its kind.
    if (offer.kind === "promote" && offer.star > offer.from + 1)
      synergies(words, offer.id, -MERGED_AWAY * (offer.star - offer.from - 1), session);
    else if (offer.kind === "inherit" && offer.what === "soldier" && offer.before === 0)
      synergies(words, offer.id, 1, session);
    if (offer.kind === "inherit") legacyFoot(words, d.note);
  }
  gearRow(words, offer, session);
  if (offer.kind === "weapon" || offer.kind === "passive") fusionRow(words, offer, session);
  return card;
}

/** 蓋牌, turned over: what was under it, and the die that said how much of it. */
export function turnedCard(
  parent: HTMLElement,
  { pips, prize }: Gamble,
  index: number,
  session: Session,
  portraits: PortraitSource,
): HTMLButtonElement {
  let card: HTMLButtonElement;
  if (prize) card = draftCard(parent, prize, index, session, portraits, GAMBLE.levels[pips - 1]);
  else {
    card = el(parent, "button", "ui-card of-gamble");
    el(card, "span", "ui-card-art");
    const words = el(card, "span", "ui-card-words");
    el(words, "span", "ui-card-title", "落空");
    el(words, "span", "ui-card-text", `下一張蓋著的牌至少升 ${GAMBLE.levels[GAMBLE.consolation - 1]} 級`);
  }
  card.classList.add("turned", ...(pips === 6 ? ["best"] : []));
  card
    .querySelector(".ui-card-art")!
    .append(artImage(DIE_FACES[pips - 1], prize ? "ui-card-die" : "ui-card-icon"));
  return card;
}

/** 加注, turned over: the skill that joins those on the table, or the joker. */
export function turnedStake(
  parent: HTMLElement,
  { card: skill }: Stake,
  index: number,
  session: Session,
  portraits: PortraitSource,
): HTMLButtonElement {
  let card: HTMLButtonElement;
  if (skill) card = draftCard(parent, skill, index, session, portraits);
  else {
    card = el(parent, "button", "ui-card of-joker");
    el(card, "span", "ui-card-art").append(artImage(JOKER_ICON, "ui-card-icon"));
    const words = el(card, "span", "ui-card-words");
    el(words, "span", "ui-card-title", "鬼牌");
    el(words, "span", "ui-card-text", `桌上的牌全部沒收；下一局先開 ${STAKES.consoled} 張`);
  }
  card.classList.add("turned");
  return card;
}

/** The skills a card is about. */
function skillsOn(offer: Offer): readonly WeaponId[] {
  if (offer.kind === "weapon" || offer.kind === "evolve") return [offer.id];
  if (offer.kind === "inherit" && offer.what === "weapon") return [offer.id];
  return offer.kind === "fuse" ? fusionDef(offer.id).needs.weapons : [];
}

/** 詞墜: what the equipment worn makes of the card's skill. */
function gearRow(words: HTMLElement, offer: Offer, { boosts }: Session): void {
  const lines = linesAbout(boosts.gear, skillsOn(offer));
  if (lines.length === 0) return;
  const row = el(words, "span", "ui-card-gear");
  row.title = `裝備詞墜\n${lines.map(affixText).join("\n")}`;
  for (const a of lines) {
    const line = el(row, "span", a.kind === "turn" ? "ui-card-turn" : "");
    wearTone(line, a);
    line.append(artImage(affixArt(a).art, "chip-icon"));
    el(line, "span", "", affixBrief(a));
  }
}

/** The classes that colour a card. */
function looks(offer: Offer): string {
  const kind = `of-${offer.kind}`;
  if (offer.kind === "passive" && offer.level >= PASSIVES[offer.id].levels.length) return `${kind} awaken`;
  if (offer.kind === "recruit" && offer.star > 1) return `${kind} merge`;
  if (offer.kind === "road") return `${kind} is-${offer.stop.kind}`;
  return kind;
}

/** The soldier a card is about, with the stars it would have. */
function soldierOn(offer: Offer): { id: SoldierId; star: number } | null {
  if (offer.kind === "recruit" || offer.kind === "promote") return { id: offer.id, star: offer.star };
  if (offer.kind === "inherit" && offer.what === "soldier") return { id: offer.id, star: offer.after };
  return null;
}

/** The few words over the corner of the picture: something that was not there before. */
function ribbon(offer: Offer, picked: boolean): string {
  switch (offer.kind) {
    case "weapon":
      return offer.level === 1 ? "新武器" : "";
    case "passive":
      if (offer.level >= PASSIVES[offer.id].levels.length) return "覺醒";
      return offer.level === 1 ? "新能力" : "";
    case "recruit":
      return offer.isNew ? "新兵種" : offer.star > 1 ? (picked ? "升星" : "合成") : "";
    case "inherit":
      return offer.before === 0 ? (offer.what === "soldier" ? "入隊" : "學會") : "";
    case "endless":
      return `×${offer.stacks}`;
    case "fuse":
      return fusionDef(offer.id).needs.weapons.length > 1 ? "雙技融合" : "";
    case "gamble":
      return "蓋牌";
    case "road":
      return STOPS[offer.stop.kind].name;
    default:
      return "";
  }
}

const hex = (color: number) => `#${color.toString(16).padStart(6, "0")}`;

function picture(art: HTMLElement, offer: Offer, portraits: PortraitSource): void {
  const soldier = soldierOn(offer);
  if (soldier) {
    portrait(art, portraits, { kind: "soldier", ...soldier }, "ui-card-portrait");
    return;
  }
  if (offer.kind === "road") {
    roadPicture(art, offer.stop, portraits);
    return;
  }
  if (offer.kind === "tower" && offer.go) {
    for (const id of offer.floor.bosses) portrait(art, portraits, { kind: "enemy", id }, "ui-card-portrait");
    return;
  }
  const icon = offerIcon(offer)?.icon;
  const drawing = icon ? artOf(icon) : plainArt(offer);
  art.append(artImage(drawing, "ui-card-icon"));
  // Weapons and what becomes of them glow in their own colour, the others in their picture's.
  const weapon = offer.kind === "evolve" || offer.kind === "weapon" ? offer.id : null;
  if (offer.kind === "fuse" || offer.kind === "curse") return;
  art.style.setProperty("--faction", hex(weapon ? WEAPON_COLORS[weapon] : mainColour(drawing)));
}

/** A stop of the march: whoever waits there in person, or its mark, before the colour of the land. */
function roadPicture(art: HTMLElement, stop: Stop, portraits: PortraitSource): void {
  art.style.setProperty("--faction", `rgb(${LAND_TONES[stop.stage].join(" ")})`);
  if (stop.duel) portrait(art, portraits, { kind: "general", id: stop.duel }, "ui-card-portrait");
  else if (stop.kind === "boss")
    portrait(art, portraits, { kind: "enemy", id: STAGES[stop.stage].finalBoss }, "ui-card-portrait");
  else art.append(artImage(stopArt(stop), "ui-card-icon"));
}

/** Where a road leads: what waits there, and what there is to be won. */
function roadWords(card: HTMLElement, words: HTMLElement, stop: Stop): void {
  const { who, text, gain } = wordsFor(stop);
  card.style.setProperty("--land", `rgb(${LAND_TONES[stop.stage].join(" ")})`);
  el(words, "span", "ui-card-land", STAGES[stop.stage].name);
  const line = el(words, "span", "ui-card-text");
  if (who !== STOPS[stop.kind].name) el(line, "b", "", who);
  line.append(text);
  el(words, "span", "ui-card-gain", gain);
}

/** Cards that are nothing the loadout bar shows. */
function plainArt(offer: Offer): PixelArt {
  switch (offer.kind) {
    case "curse":
      return CURSE_ICONS[offer.id];
    case "endless":
      return BOOST_ICONS[offer.id];
    case "blessing":
      return BLESSING_ICONS[offer.id];
    case "heal":
      return PASSIVE_ICONS.medic;
    case "gamble":
      return WEAPON_ICONS.dice;
    case "stake":
      return JOKER_ICON;
    case "refuse":
      return WEAPON_ICONS.shield;
    case "rest":
      return REST_ICONS[offer.id];
    case "edict":
      return EDICT_ICONS[offer.id];
    case "tactic":
      return TACTIC_ICONS[offer.id];
    default:
      // Away from the tower.
      return PASSIVE_ICONS.swift;
  }
}

/** The level a weapon or a passive goes from and to, and the last there is. */
function climb(offer: Offer, by = 1): { from: number; to: number; max: number } | null {
  if (offer.kind === "weapon" || offer.kind === "passive")
    return { from: Math.max(0, offer.level - by), to: offer.level, max: maxLevel(offer) };
  if (offer.kind !== "inherit" || offer.what === "soldier") return null;
  const { levels } = offer.what === "weapon" ? WEAPONS[offer.id] : PASSIVES[offer.id];
  return { from: offer.before, to: offer.after, max: levels.length };
}

/** `of` marks: `from` of them full, those up to `to` new (or, when `to` is less, about to go out). */
function marks(parent: HTMLElement, from: number, to: number, of: number, className: string): HTMLElement {
  const row = el(parent, "span", `pips ${className}`);
  for (let k = 0; k < Math.max(of, from, to); k++) {
    const state = k < Math.min(from, to) ? " on" : k < to ? " new" : k < from ? " gone" : "";
    el(row, "span", `pip${state}`);
  }
  return row;
}

type Recruit = Extract<Offer, { kind: "recruit" }>;
type Gamble = Extract<Offer, { kind: "gamble" }>;
type Stake = Extract<Offer, { kind: "stake" }>;

/** A recruit: how near it brings the next star, what it does for the two synergies, and a merge's trait. */
function recruitWords(
  card: HTMLElement,
  words: HTMLElement,
  { id, star }: Recruit,
  session: Session,
  text: string,
): void {
  const traits = STAR_TRAITS[id];
  const { roster } = session.loadout;
  const row = el(words, "span", "ui-card-merge");
  if (roster.picked) guardWords(row, star, roster.list().length);
  else {
    const mates = roster.list().filter((e) => e.type === id && e.star === 1).length;
    marks(row, mates, mates + 1, ARMY.mergeCount, "round");
    el(row, "span", "", "→ ★★");
    row.title = `同兵種湊滿 ${ARMY.mergeCount} 名，合成一名更高星的`;
  }
  card.title = traits.map((t, k) => `${"★".repeat(k + 2)} ${t.name}：${t.text}`).join("\n");
  el(words, "span", "ui-card-text", text);
  if (star > 1) {
    const gained = el(words, "span", "ui-card-note");
    el(gained, "b", "", traits[star - 2].name);
    gained.append(traits[star - 2].text);
  }
  // A merge takes soldiers away (three become one), so the counts can drop; one of the guards counts for
  // several from the first, and stays when he is raised.
  const heads = roster.picked ? (star > 1 ? 0 : roster.heads) : 1 - MERGED_AWAY * (star - 1);
  synergies(words, id, heads, session);
}

/** 親衛: which of the few places he takes, or the star he gains. */
function guardWords(row: HTMLElement, star: number, taken: number): void {
  if (star > 1) el(row, "span", "", `${"★".repeat(star - 1)} → ${"★".repeat(star)}`);
  else {
    marks(row, taken, taken + 1, GUARDS.most, "round");
    el(row, "span", "", "親衛");
  }
  row.title = `最多 ${GUARDS.most} 種兵；再招募同一種，直接升一星`;
}

/**
 * The soldier's faction and class: how many heads each has and would have (`delta` more soldiers of its
 * kind), and in words the effect that brings, costs, or comes nearer.
 */
function synergies(words: HTMLElement, type: SoldierId, delta: number, { army }: Session): void {
  const def = SOLDIERS[type];
  const list = el(words, "span", "ui-card-synergies");
  for (const id of [def.faction, def.class] as const) {
    const now = army.synergyCount(id);
    const change = synergyChange(id, now, now + delta);
    const row = el(list, "span", `ui-card-synergy ${change.kind}`);
    row.title = `${synergyDef(id).name} ${now} → ${now + delta}（${change.label}）`;
    const badge = el(row, "span", `ui-card-badge ${tierStyle(id, change.tier)}`);
    badge.append(synergyIcon(id, "ui-card-badge-img"));
    const effect = el(row, "span", "ui-card-effect");
    marks(effect, now, now + delta, change.goal, "heads");
    el(effect, "span", "", change.text);
  }
}

/** What a soul crystal's draft asks for: a form for `weapon`, or a 殘響 for the skill it was fused into. */
export function evolveTitle(session: Session, weapon: WeaponId): string {
  const fusion = session.fusedSkill(weapon);
  if (fusion) {
    const { name } = WEAPONS[weapon];
    return `魂晶殘響！選一種${name}的型態，與${fusionDef(fusion).name}一起施放（${REMNANT_POWER}）`;
  }
  return `魂晶共鳴！${WEAPONS[weapon].name} 進化——選擇一種型態`;
}

/** 殘響: what goes on beside the fused skill. */
function remnantRow(words: HTMLElement, kept: readonly Remnant[] = []): void {
  const row = el(words, "span", "ui-card-remnant");
  for (const { weapon, form } of kept) row.append(iconImage(`f:${weapon}:${form}`, "chip-icon", ""));
  el(row, "span", "", remnantText(kept));
}

/** Which fused skill the card leads to: what else it takes, and what comes of them. */
function fusionRow(
  words: HTMLElement,
  offer: Extract<Offer, { kind: "weapon" | "passive" }>,
  session: Session,
): void {
  const hint = fusionHint(offer, session.loadout);
  if (!hint) return;
  const row = el(words, "span", hint.completes ? "ui-card-fusion complete" : "ui-card-fusion");
  row.title = hint.text;
  for (const { kind, id, level, max } of hint.others) {
    const part = el(row, "span", level >= max ? "ui-card-part ready" : "ui-card-part");
    part.append(iconImage(`${kind === "weapon" ? "w" : "p"}:${id}`, "chip-icon", ""));
    if (level < max) el(part, "span", "", `${level}/${max}`);
  }
  el(row, "span", "ui-card-arrow", "▸");
  row.append(artImage(FUSION_ICONS[hint.id], "chip-icon"));
  el(row, "span", "", fusionDef(hint.id).name);
}
