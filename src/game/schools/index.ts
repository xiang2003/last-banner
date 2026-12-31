import type { SchoolId } from "../../content/schools";
import { BonePlates } from "./BonePlates";
import { DrawnSword } from "./DrawnSword";
import { Feast } from "./Feast";
import { Flags } from "./Flags";
import { Guards } from "./Guards";
import { Mines } from "./Mines";
import { Petals } from "./Petals";
import { Requiem } from "./Requiem";
import { Sanctuary } from "./Sanctuary";
import type { SchoolHost, SchoolRule } from "./school";
import { Stakes } from "./Stakes";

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
};

export const ruleOf = (id: SchoolId, host: SchoolHost): SchoolRule => new RULES[id](host);

export type { SchoolHost, SchoolRule } from "./school";
