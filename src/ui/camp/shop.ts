import {
  ARMORY_IDS,
  UNLOCK_IDS,
  armoryDef,
  unlockDef,
  type ArmoryId,
  type UnlockId,
} from "../../content/armory";
import { HERO_IDS, heroDef } from "../../content/heroes";
import { HUD_ICONS, SYNERGY_ICONS, type PixelArt } from "../../content/icons";
import { PASSIVE_ICONS } from "../../content/loadoutIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import type { Progress } from "../../meta/Progress";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, pips, portrait } from "../art";
import { el } from "../dom";
import { finished, heading, inMerit, need, price } from "./parts";
import type { Exhibit, Shelf } from "./Showcase";

/** What the shelves of the camp's shop need. */
export interface Shop {
  progress: Progress;
  portraits: PortraitSource;
  /** Runs a purchase, and shows what came of it (`next`: the tile to turn to). */
  buy: (purchase: () => boolean, next?: string) => void;
}

const ARMORY_ART: Readonly<Record<ArmoryId, PixelArt>> = {
  vigor: PASSIVE_ICONS.vigor,
  lodestone: PASSIVE_ICONS.magnet,
  muster: HUD_ICONS.wall,
  forge: MENU_ICONS.anvil,
  medics: PASSIVE_ICONS.medic,
  supply: MENU_ICONS.dice,
  arsenal: SYNERGY_ICONS.brawler,
  barracks: MENU_ICONS.tent,
  herald: PASSIVE_ICONS.warhorn,
};

/** 軍備: lines that are raised level by level. */
export function armoryShelves(shop: Shop): Shelf[] {
  return [{ exhibits: ARMORY_IDS.map((id) => armoryTile(shop, id)) }];
}

function armoryTile({ progress, buy }: Shop, id: ArmoryId): Exhibit {
  const def = armoryDef(id);
  const level = progress.armoryLevel(id);
  const max = def.costs.length;
  const cost = progress.armoryCost(id);
  const closed = def.needs !== undefined && !progress.unlocked.has(def.needs);
  const { merit } = progress.data;
  const picture = (face: HTMLElement) => face.append(artImage(ARMORY_ART[id], "camp-icon"));
  return {
    id,
    name: def.name,
    label: true,
    look: closed ? "locked" : cost === null ? "done" : cost <= merit ? "ready" : "",
    picture: (face) => {
      picture(face);
      if (closed) face.append(artImage(MENU_ICONS.lock, "camp-corner", "未開放"));
      pips(face, level, max);
    },
    describe: (panel) => {
      pips(heading(panel, def.name, `Lv ${level} / ${max}`, picture), level, max);
      const steps = el(panel, "div", "camp-steps");
      el(steps, "div", "camp-step", level > 0 ? def.describe(level) : "尚未強化");
      if (closed) return need(panel, `需要先解鎖「${unlockDef(def.needs!).name}」`);
      if (cost === null) return finished(panel, "已滿級");
      el(steps, "div", "camp-step next", def.describe(level + 1));
      price(panel, "強化", inMerit(cost, merit), () => buy(() => progress.buyArmory(id)));
    },
  };
}

/** What is sold there besides heroes. */
export const TOOL_ART: Partial<Record<UnlockId, PixelArt>> = {
  reroll: MENU_ICONS.dice,
  banish: MENU_ICONS.banish,
  hurry: MENU_ICONS.hurry,
  gallop: MENU_ICONS.gallop,
};
const FASTER: ReadonlySet<UnlockId> = new Set<UnlockId>(["hurry", "gallop"]);

/** 解鎖: heroes, draft tools and faster battles, bought once. */
export function unlockShelves(shop: Shop): Shelf[] {
  return [{ exhibits: UNLOCK_IDS.map((id) => unlockTile(shop, id)) }];
}

function unlockTile({ progress, portraits, buy }: Shop, id: UnlockId): Exhibit {
  const def = unlockDef(id);
  const hero = HERO_IDS.find((h) => heroDef(h).unlock === id);
  const have = progress.unlocked.has(id);
  const open = progress.unlockOpen(id);
  const { merit } = progress.data;
  const picture = (face: HTMLElement) => {
    if (hero) portrait(face, portraits, { kind: "hero", id: hero });
    else face.append(artImage(TOOL_ART[id]!, "camp-icon"));
  };
  const look = have ? "done" : !open ? "locked" : def.cost <= merit ? "ready" : "";
  const name = hero ? heroDef(hero).name : def.name;
  return {
    id,
    name,
    label: true,
    look: `${look} large`,
    faction: hero && heroDef(hero).emblem,
    picture: (face) => {
      picture(face);
      if (have) face.append(artImage(MENU_ICONS.tick, "camp-corner", "已解鎖"));
      else if (!open) face.append(artImage(MENU_ICONS.lock, "camp-corner", "未開放"));
    },
    describe: (panel) => {
      if (hero) panel.dataset.faction = heroDef(hero).emblem;
      heading(panel, name, hero ? "英雄" : FASTER.has(id) ? "隨時切換" : "每局可用", picture);
      el(panel, "div", "camp-text", def.text);
      if (have) return finished(panel, "已解鎖");
      if (!open) return need(panel, def.condition!.text);
      price(panel, "解鎖", inMerit(def.cost, merit), () => buy(() => progress.buyUnlock(id)));
    },
  };
}
