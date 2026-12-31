import type { SchoolId } from "../../content/schools";
import { Anthem } from "./Anthem";
import { BloodFrenzy } from "./BloodFrenzy";
import { BonePlates } from "./BonePlates";
import { DraggedBomb } from "./DraggedBomb";
import { DrawnSword } from "./DrawnSword";
import { Feast } from "./Feast";
import { Flags } from "./Flags";
import { Forge } from "./Forge";
import { Guards } from "./Guards";
import { Mines } from "./Mines";
import { Penance } from "./Penance";
import { Petals } from "./Petals";
import { Requiem } from "./Requiem";
import { Resolve } from "./Resolve";
import { Sanctuary } from "./Sanctuary";
import type { SchoolHost, SchoolRule } from "./school";
import { Shade } from "./Shade";
import { Stakes } from "./Stakes";
import { Stitched } from "./Stitched";
import { Vanguard } from "./Vanguard";
import { Wheel } from "./Wheel";

/** What each school does, beyond what it changes about its hero. */
const RULES: Readonly<Record<SchoolId, new (host: SchoolHost) => SchoolRule>> = {
  guards: Guards,
  oath: Sanctuary,
  draw: DrawnSword,
  feast: Feast,
  flags: Flags,
  bones: BonePlates,
  stakes: Stakes,
  petals: Petals,
  mines: Mines,
  requiem: Requiem,
  vanguard: Vanguard,
  penance: Penance,
  blood: BloodFrenzy,
  forge: Forge,
  resolve: Resolve,
  stitched: Stitched,
  wheel: Wheel,
  shade: Shade,
  bomb: DraggedBomb,
  anthem: Anthem,
};

export const ruleOf = (id: SchoolId, host: SchoolHost): SchoolRule => new RULES[id](host);

export type { SchoolHost, SchoolRule } from "./school";
