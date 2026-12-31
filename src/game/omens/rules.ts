import type { OmenId } from "../../content/omens";
import { Ball } from "./ball";
import { Bubbles } from "./bubbles";
import { Dominoes } from "./dominoes";
import { Echo } from "./echo";
import { Eclipse } from "./eclipse";
import { Ghosts } from "./ghosts";
import { Giants } from "./giants";
import { Gold } from "./gold";
import { Gravity } from "./gravity";
import { Lava } from "./lava";
import { Meteors } from "./meteors";
import { Mirror } from "./mirror";
import { Mountain } from "./mountain";
import type { Omen } from "./Omen";
import { Silence } from "./silence";
import { Statues } from "./statues";
import { Twins } from "./twins";
import { Yinyang } from "./yinyang";

const MAKERS: Readonly<Record<OmenId, () => Omen>> = {
  mountain: () => new Mountain(),
  gravity: () => new Gravity(),
  ghosts: () => new Ghosts(),
  eclipse: () => new Eclipse(),
  gold: () => new Gold(),
  giants: () => new Giants(),
  twins: () => new Twins(),
  silence: () => new Silence(),
  meteors: () => new Meteors(),
  mirror: () => new Mirror(),
  echo: () => new Echo(),
  statues: () => new Statues(),
  lava: () => new Lava(),
  ball: () => new Ball(),
  dominoes: () => new Dominoes(),
  yinyang: () => new Yinyang(),
  bubbles: () => new Bubbles(),
};

/** The rules of omen `id`, fresh. */
export function createOmen(id: OmenId): Omen {
  return MAKERS[id]();
}
