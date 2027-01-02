import { HARP_ICON } from "../../content/harpist";
import { ARENA_ICON } from "../../content/arenaIcons";
import { DEN_ICON } from "../../content/denIcons";
import { HERO_IDS, type HeroId } from "../../content/heroes";
import type { PixelArt } from "../../content/icons";
import { CHANCE_ICON } from "../../content/marchIcons";
import { MENU_ICONS } from "../../content/menuIcons";
import { SONGS, type SongId } from "../../content/music";
import { RIFT_ICONS } from "../../content/riftIcons";
import type { RiftId } from "../../content/rifts";
import { CHAPTERS, keyText, SHEETS } from "../../content/songs/book";
import { RAID_ICON } from "../../content/raidIcons";
import { SAND_ICON } from "../../content/sandIcons";
import { STAGE_IDS, stageDef, type StageId } from "../../content/stages";
import { THRONE_ICON } from "../../content/throneIcons";
import type { Reading } from "../../audio/music/Sequencer";
import type { PortraitSource } from "../../render/Portraits";
import { artImage, chip, portrait } from "../art";
import { button, el } from "../dom";
import { tally, unknown } from "./codex";
import { finished, heading } from "./parts";
import { scoreRoll } from "./scoreRoll";
import type { Shop } from "./shop";
import type { Exhibit, Shelf } from "./Showcase";

/** What plays in the camp while somebody leafs through the songbook (null: what always does). */
export interface Player {
  readonly song: SongId | null;
  play(id: SongId | null): void;
  /** Where in it one is. */
  reading(): Reading | null;
}

const ELSEWHERE: Partial<Record<SongId, PixelArt>> = {
  arena: ARENA_ICON,
  throne: THRONE_ICON,
  tower: MENU_ICONS.tower,
  camp: MENU_ICONS.campfire,
  den: DEN_ICON,
  fate: CHANCE_ICON,
  sand: SAND_ICON,
  raid: RAID_ICON,
};
const isStage = (id: string): id is StageId => STAGE_IDS.some((stage) => stage === id);
const isHero = (id: string): id is HeroId => HERO_IDS.some((hero) => hero === id);

/** 曲譜: the songs that have been heard. One plays when it is touched, and the camp can keep it. */
export function songShelves(shop: Shop, player: Player, portraits: PortraitSource): Shelf[] {
  const heard = new Set<string>(shop.progress.data.songs);
  return CHAPTERS.map(({ name, songs }) => {
    const exhibits = songs.map((id) =>
      heard.has(id)
        ? sheet(shop, player, portraits, id)
        : unknown(`song:${id}`, `在這裡聽得到：${SHEETS[id].at}`),
    );
    return { title: name, count: tally(exhibits), exhibits };
  });
}

function sheet(shop: Shop, player: Player, portraits: PortraitSource, id: SongId): Exhibit {
  const { name, at, note } = SHEETS[id];
  const { progress, buy } = shop;
  const kept = progress.tune === id;
  const picture = (face: HTMLElement) => {
    if (isStage(id)) portrait(face, portraits, { kind: "enemy", id: stageDef(id).finalBoss });
    else if (isHero(id)) portrait(face, portraits, { kind: "hero", id });
    else face.append(artImage(ELSEWHERE[id] ?? RIFT_ICONS[id as RiftId], "camp-icon"));
  };
  return {
    id: `song:${id}`,
    name: `〈${name}〉${at}`,
    look: kept ? "along" : "",
    picture,
    describe: (panel) => {
      heading(panel, `〈${name}〉`, at, picture);
      const chips = el(panel, "div", "camp-chips");
      chip(chips, HARP_ICON, keyText(id), "調");
      chip(chips, MENU_ICONS.hurry, `${SONGS[id].bpm} 拍`, "一分鐘幾拍");
      el(panel, "div", "camp-text", note);
      const on = player.song === id;
      const row = el(panel, "div", "camp-pair");
      button(row, on ? "menu-button camp-buy" : "menu-button primary camp-buy", on ? "停" : "聽", () =>
        buy(() => {
          player.play(on ? null : id);
          return true;
        }),
      );
      // (The camp's own song is what it plays unless told otherwise.)
      if (kept) finished(row, "營火邊放這首");
      else button(row, "menu-button camp-buy", "營火邊放這首", () => buy(() => progress.keepTune(id)));
      if (on) scoreRoll(panel, () => player.reading());
    },
  };
}
