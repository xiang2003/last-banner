import {
  CLASSES,
  FACTIONS,
  SOLDIERS,
  STAR_TRAITS,
  type FactionId,
  type SoldierDef,
  type SoldierId,
} from "../../content/army";
import { COLOSSI, COLOSSUS_IDS } from "../../content/colossi";
import { ENEMIES, type EnemyBehavior, type EnemyDef, type EnemyId } from "../../content/enemies";
import { EVOLUTIONS, formInfo, formsOf, type FormId } from "../../content/evolutions";
import { HARP_ICON } from "../../content/harpist";
import { HUD_ICONS, SYNERGY_ICONS, type PixelArt } from "../../content/icons";
import { PASSIVE_ICONS, WEAPON_ICONS } from "../../content/loadoutIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import { FESTIVAL_ICONS } from "../../content/festivalIcons";
import { GENERAL_ICONS } from "../../content/generalIcons";
import { GENERAL_IDS, GENERALS, generalName, type GeneralId } from "../../content/generals";
import { MOUNT_IDS, MOUNTS, mountName, type MountId } from "../../content/mounts";
import { OMEN_ICONS } from "../../content/omenIcons";
import { OMENS, OMEN_IDS, type OmenId } from "../../content/omens";
import { inWords } from "../../content/chronicle";
import { BAG_ICONS, PLOY_ICONS } from "../../content/ployIcons";
import { BAG_IDS, BAGS, PLOY_IDS, PLOYS, type BagId, type PloyId } from "../../content/ploys";
import { BOONS, SECRETS, type SecretDef } from "../../content/secrets";
import { stageEnemies } from "../../content/stageEnemies";
import { STAGE_IDS, stageDef, type StageId } from "../../content/stages";
import { TALES_NAME } from "../../content/tales";
import { opensAfter, WEAPONS, type WeaponId } from "../../content/upgrades";
import type { PloyTally } from "../../meta/ploys";
import type { Progress } from "../../meta/Progress";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, chip, portrait } from "../art";
import { el } from "../dom";
import { iconImage } from "../LoadoutBar";
import { heading, need } from "./parts";
import { fateExhibits } from "./fateShelf";
import { riftExhibits } from "./riftShelf";
import { taleExhibits } from "./taleShelf";
import type { Exhibit, Shelf } from "./Showcase";

/** The codex's books. */
export type BookId = "enemies" | "soldiers" | "forms" | "lore" | "seasons" | "songs";
export const BOOKS: readonly { id: BookId; name: string; art: PixelArt }[] = [
  { id: "enemies", name: "敵人", art: HUD_ICONS.skull },
  { id: "soldiers", name: "兵種", art: SYNERGY_ICONS.guardian },
  { id: "forms", name: "武器型態", art: WEAPON_ICONS.arcane },
  { id: "lore", name: "奇聞", art: OMEN_ICONS.eclipse },
  { id: "seasons", name: "時節", art: FESTIVAL_ICONS.lanterns },
  { id: "songs", name: "曲譜", art: HARP_ICON },
];

/** (時節 is in seasons.ts and 曲譜 in songbook.ts: there is something to do in those.) */
export function codexShelves(
  book: Exclude<BookId, "seasons" | "songs">,
  progress: Progress,
  portraits: PortraitSource,
): Shelf[] {
  if (book === "enemies") return enemyShelves(progress, portraits);
  if (book === "soldiers") return soldierShelves(progress, portraits);
  if (book === "forms") return formShelves(progress);
  return loreShelves(progress, portraits);
}

export const tally = (exhibits: readonly Exhibit[]) =>
  `${exhibits.filter((e) => !e.look?.includes("unknown")).length} / ${exhibits.length}`;

const questionMark = (face: HTMLElement) => face.append(artImage(MENU_ICONS.unknown, "camp-icon"));
const keyFound = (face: HTMLElement) => face.append(artImage(MENU_ICONS.key, "camp-icon"));

/** Somebody or something not met yet: a mark on the tile, and where to look for it. */
export function unknown(id: string, hint: string, extra: Partial<Exhibit> = {}): Exhibit {
  return {
    id,
    name: "？？？",
    look: "unknown",
    picture: questionMark,
    describe: (panel) => {
      heading(panel, "？？？", "", questionMark);
      el(panel, "div", "camp-text", hint);
    },
    ...extra,
  };
}

/** What an enemy does, in a word. */
const WAYS: Readonly<Record<EnemyBehavior, string>> = {
  chase: "近身",
  shooter: "遠程",
  charger: "衝鋒",
  lancer: "突刺",
  summoner: "召喚",
  scripted: "首領",
};

/** Each enemy on the battlefield it is first met on. */
function enemyShelves({ data }: Progress, portraits: PortraitSource): Shelf[] {
  const met = new Set(data.codex.enemies);
  const placed = new Set<EnemyId>();
  return STAGE_IDS.map((stage) => {
    const ids = stageEnemies(stage).filter((id) => !placed.has(id));
    for (const id of ids) placed.add(id);
    const { name } = stageDef(stage);
    const exhibits = ids.map((id) =>
      met.has(id) ? enemyTile(id, stage, portraits) : unknown(id, `出沒於${name}`),
    );
    return { title: name, count: tally(exhibits), look: `stage-${stage}`, exhibits };
  });
}

function enemyTile(id: EnemyId, stage: StageId, portraits: PortraitSource): Exhibit {
  const def: EnemyDef = ENEMIES[id];
  const picture = (face: HTMLElement) => portrait(face, portraits, { kind: "enemy", id });
  return {
    id,
    name: def.name,
    look: def.boss ? "boss" : def.elite ? "elite" : "",
    picture,
    describe: (panel) => {
      const rank = def.boss ? "首領" : def.elite ? "菁英" : "";
      // An aide with a brain of its own is no master.
      const way = def.behavior === "scripted" && !def.boss ? "施術" : WAYS[def.behavior];
      const sub = [stageDef(stage).name, rank, way].filter((w, k, all) => w && all.indexOf(w) === k);
      heading(panel, def.name, sub.join("・"), picture);
      const chips = el(panel, "div", "camp-chips");
      chip(chips, PASSIVE_ICONS.vigor, `生命 ×${def.hpMul}`, "一般敵人為 1");
      chip(chips, SYNERGY_ICONS.brawler, `傷害 ${def.contactDamage}`, "碰撞傷害");
      const speed = ((def.speedMin + def.speedMax) / 2).toFixed(1);
      chip(chips, PASSIVE_ICONS.swift, `速度 ${speed}`, "移動速度");
    },
  };
}

/** The recruits, faction by faction. */
function soldierShelves({ data }: Progress, portraits: PortraitSource): Shelf[] {
  const met = new Set(data.codex.soldiers);
  const all = Object.keys(SOLDIERS) as SoldierId[];
  return (Object.keys(FACTIONS) as FactionId[]).map((faction) => {
    const exhibits = all
      .filter((id) => SOLDIERS[id].faction === faction)
      .map((id) => {
        if (met.has(id)) return soldierTile(id, portraits);
        const after = (SOLDIERS[id] as SoldierDef).opensAfter ?? FACTIONS[faction].opensAfter;
        const closed = after && !data.cleared.includes(after);
        return unknown(id, closed ? `在${stageDef(after).name}獲勝後可以招募` : "招募後記入圖鑑", {
          faction,
        });
      });
    return { title: FACTIONS[faction].name, count: tally(exhibits), exhibits };
  });
}

function soldierTile(id: SoldierId, portraits: PortraitSource): Exhibit {
  const def: SoldierDef = SOLDIERS[id];
  const picture = (face: HTMLElement) => portrait(face, portraits, { kind: "soldier", id });
  return {
    id,
    name: def.name,
    faction: def.faction,
    picture,
    describe: (panel) => {
      panel.dataset.faction = def.faction;
      const words = heading(panel, def.name, "", picture);
      const chips = el(words, "div", "camp-chips");
      chip(chips, SYNERGY_ICONS[def.faction], FACTIONS[def.faction].name, "陣營");
      chip(chips, SYNERGY_ICONS[def.class], CLASSES[def.class].name, "職業");
      el(panel, "div", "camp-text", def.blurb);
      STAR_TRAITS[id].forEach((trait, k) => {
        const row = el(panel, "div", "camp-trait");
        el(row, "span", "camp-trait-star", "★".repeat(k + 2));
        const text = el(row, "div", "");
        el(text, "b", "", trait.name);
        el(text, "span", "", trait.text);
      });
    },
  };
}

/** Three forms to every weapon; one not evolved yet is its weapon in the dark. */
function formShelves({ data }: Progress): Shelf[] {
  const met = new Set<FormId>(data.codex.forms);
  const exhibits = (Object.keys(EVOLUTIONS) as WeaponId[]).flatMap((weapon) => {
    const after = opensAfter(weapon);
    const closed = after && !data.cleared.includes(after);
    const hint = closed
      ? `在${stageDef(after).name}獲勝後，升級時會出現`
      : "武器滿級後，用魂晶選擇一種型態進化";
    return formsOf(weapon).map((form): Exhibit => {
      const { name, blurb } = formInfo(weapon, form);
      const known = met.has(form);
      const picture = (face: HTMLElement) =>
        face.append(iconImage(known ? `f:${weapon}:${form}` : `w:${weapon}`, "camp-icon", ""));
      return {
        id: `${weapon}:${form}`,
        name: known ? name : "？？？",
        look: known ? "" : "unknown",
        picture,
        describe: (panel) => {
          heading(panel, known ? name : "？？？", `${WEAPONS[weapon].name}・進化型態`, picture);
          el(panel, "div", "camp-text", known ? blurb : hint);
        },
      };
    });
  });
  return [{ title: "武器型態", count: tally(exhibits), exhibits }];
}

function loreShelves(progress: Progress, portraits: PortraitSource): Shelf[] {
  const { data } = progress;
  const omens = OMEN_IDS.map((id) =>
    data.omens.includes(id) ? omenTile(id) : unknown(`omen:${id}`, "出征途中偶爾降臨"),
  );
  const { played } = data.ploys;
  const ploys = PLOY_IDS.map((id) =>
    played[id] ? ployTile(id, played[id]) : unknown(`ploy:${id}`, "敵方的無臉軍師，一局會用兩三條計"),
  );
  const bags = BAG_IDS.map((id) =>
    data.ploys.bags.includes(id)
      ? bagTile(id)
      : unknown(`bag:${id}`, "識破計策就得到一只錦囊，需要的時候它會自己打開"),
  );
  const colossi = COLOSSUS_IDS.map((id) => {
    if (data.colossi.includes(id)) return colossusTile(id, portraits);
    return unknown(`colossus:${id}`, `軍勢集滿時，隊伍以${FACTIONS[id].name}居多就會化身成它`, {
      faction: id,
    });
  });
  const mounts = MOUNT_IDS.map((id) =>
    data.mounts.includes(id)
      ? mountTile(id, portraits)
      : unknown(`mount:${id}`, "打倒菁英巨獸，趁牠跪著時走過去，就能騎上牠"),
  );
  const generals = GENERAL_IDS.map((id) =>
    data.generals.includes(id)
      ? generalTile(id, portraits)
      : unknown(`general:${id}`, "打倒小頭目，趁他跪著時站進光圈，他就會歸順"),
  );
  const secrets = SECRETS.map((s) => secretTile(s, progress));
  const rifts = riftExhibits(progress, unknown);
  const fates = fateExhibits(progress, unknown);
  const tales = taleExhibits(progress, portraits, unknown);
  return [
    { title: "天降異象", count: tally(omens), exhibits: omens },
    { title: "三十六計", count: tally(ploys), exhibits: ploys },
    { title: "錦囊", count: tally(bags), exhibits: bags },
    { title: "萬軍化身", count: tally(colossi), exhibits: colossi },
    { title: "坐騎", count: tally(mounts), exhibits: mounts },
    { title: "降將", count: tally(generals), exhibits: generals },
    { title: "戰場秘密", count: tally(secrets), exhibits: secrets },
    { title: "異界裂縫", count: tally(rifts), exhibits: rifts },
    { title: "路上奇遇", count: tally(fates), exhibits: fates },
    { title: TALES_NAME, count: tally(tales), exhibits: tales },
  ];
}

function omenTile(id: OmenId): Exhibit {
  const { name, text } = OMENS[id];
  const picture = (face: HTMLElement) => face.append(artImage(OMEN_ICONS[id], "camp-icon"));
  return {
    id: `omen:${id}`,
    name,
    picture,
    describe: (panel) => {
      heading(panel, name, "天降異象", picture);
      el(panel, "div", "camp-text", text);
    },
  };
}

/** A stratagem that was played: its tell is written here once it has been seen through. */
function ployTile(id: PloyId, { times, seen }: PloyTally): Exhibit {
  const { no, name, text, tell } = PLOYS[id];
  const picture = (face: HTMLElement) => face.append(artImage(PLOY_ICONS[id], "camp-icon"));
  return {
    id: `ploy:${id}`,
    name,
    picture: (face) => {
      picture(face);
      if (seen > 0) face.append(artImage(MENU_ICONS.tick, "camp-corner", "識破過"));
    },
    describe: (panel) => {
      heading(panel, name, `第${inWords(no)}計・識破 ${seen} / ${times}`, picture);
      el(panel, "div", "camp-text", text);
      if (seen > 0) el(panel, "div", "camp-text riddle", `「${tell}」`);
      else need(panel, "識破一次，這裡就會記下它的破綻");
    },
  };
}

function bagTile(id: BagId): Exhibit {
  const { no, name, when, text } = BAGS[id];
  const picture = (face: HTMLElement) => face.append(artImage(BAG_ICONS[id], "camp-icon"));
  return {
    id: `bag:${id}`,
    name,
    picture,
    describe: (panel) => {
      heading(panel, name, `第${inWords(no)}計・錦囊`, picture);
      const words = el(el(panel, "div", "camp-trait"), "div", "");
      el(words, "b", "", when);
      el(words, "span", "", text);
    },
  };
}

/** The giant an army of `id` became. */
function colossusTile(id: FactionId, portraits: PortraitSource): Exhibit {
  const { name, move, text } = COLOSSI[id];
  const picture = (face: HTMLElement) => portrait(face, portraits, { kind: "colossus", id });
  return {
    id: `colossus:${id}`,
    name,
    faction: id,
    picture,
    describe: (panel) => {
      panel.dataset.faction = id;
      heading(panel, name, `${FACTIONS[id].name}的化身`, picture);
      const row = el(panel, "div", "camp-trait");
      const words = el(row, "div", "");
      el(words, "b", "", move);
      el(words, "span", "", text);
    },
  };
}

/** A giant that was ridden, in the player's colours. */
function mountTile(id: MountId, portraits: PortraitSource): Exhibit {
  const { trait, text } = MOUNTS[id];
  const picture = (face: HTMLElement) => portrait(face, portraits, { kind: "mount", id });
  return {
    id: `mount:${id}`,
    name: mountName(id),
    picture,
    describe: (panel) => {
      heading(panel, mountName(id), "坐騎", picture);
      const row = el(panel, "div", "camp-trait");
      const words = el(row, "div", "");
      el(words, "b", "", trait);
      el(words, "span", "", text);
    },
  };
}

/** A beaten mini-boss who has served, in the player's colours. */
function generalTile(id: GeneralId, portraits: PortraitSource): Exhibit {
  const { creed, text, move, moveText } = GENERALS[id];
  const picture = (face: HTMLElement) => portrait(face, portraits, { kind: "general", id });
  return {
    id: `general:${id}`,
    name: generalName(id),
    picture,
    describe: (panel) => {
      heading(panel, generalName(id), "降將", picture);
      const brings = el(panel, "div", "camp-trait");
      brings.append(artImage(GENERAL_ICONS[id], "camp-icon"));
      const words = el(brings, "div", "");
      el(words, "b", "", creed);
      el(words, "span", "", text);
      const blow = el(el(panel, "div", "camp-trait"), "div", "");
      el(blow, "b", "", move);
      el(blow, "span", "", moveText);
    },
  };
}

/** A secret found says how, and what it gives; a hidden one leaves a riddle once its battlefield is won. */
function secretTile(secret: SecretDef, { data }: Progress): Exhibit {
  const id = `secret:${secret.id}`;
  const stage = stageDef(secret.stage).name;
  const look = `stage-${secret.stage}`;
  if (!data.secrets.includes(secret.id)) {
    const won = data.cleared.includes(secret.stage);
    return unknown(id, "", {
      look: `unknown ${look}`,
      describe: (panel) => {
        heading(panel, "？？？", stage, questionMark);
        if (won) el(panel, "div", "camp-text riddle", secret.riddle);
        else need(panel, `在${stage}獲勝後，這裡會留下一句謎語`);
      },
    });
  }
  const boon = BOONS[secret.boon];
  return {
    id,
    name: secret.name,
    look,
    picture: keyFound,
    describe: (panel) => {
      heading(panel, secret.name, stage, keyFound);
      el(panel, "div", "camp-text", secret.how);
      const row = el(panel, "div", "camp-trait");
      const words = el(row, "div", "");
      el(words, "b", "", boon.name);
      el(words, "span", "", boon.text);
    },
  };
}
