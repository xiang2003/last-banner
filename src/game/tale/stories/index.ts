import type { HeroId } from "../../../content/heroes";
import type { Story } from "../story";
import { Bridge } from "./bridge";
import { Duels } from "./duels";
import { Forge } from "./forge";
import { Fuse } from "./fuse";
import { Petals } from "./petals";
import { Road } from "./road";
import { Sleepless } from "./sleepless";
import { Strings } from "./strings";
import { Vigil } from "./vigil";
import { Wager } from "./wager";

const STORIES: Record<HeroId, () => Story> = {
  commander: () => new Bridge(),
  paladin: () => new Vigil(),
  blademaster: () => new Duels(),
  thane: () => new Forge(),
  banner: () => new Road(),
  lich: () => new Sleepless(),
  gambler: () => new Wager(),
  sapper: () => new Fuse(),
  dancer: () => new Petals(),
  harpist: () => new Strings(),
};

export const createStory = (id: HeroId): Story => STORIES[id]();
