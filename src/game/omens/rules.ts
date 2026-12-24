import type { OmenId } from "../../content/omens";
import { Ball } from "./ball";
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
};

/** The rules of omen `id`, fresh. */
export function createOmen(id: OmenId): Omen {
  return MAKERS[id]();
}
