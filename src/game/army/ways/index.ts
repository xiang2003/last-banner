import type { SoldierId } from "../../../content/army";
import { AntlerArcher } from "./AntlerArcher";
import { FuryBrute } from "./FuryBrute";
import { HornRider } from "./HornRider";
import { LeafHanger } from "./LeafHanger";
import { ShaftDigger } from "./ShaftDigger";
import { StagRider } from "./StagRider";
import { TuskRider } from "./TuskRider";
import type { Way } from "./Way";
import { WindPlayer } from "./WindPlayer";

const WAYS: Partial<Record<SoldierId, () => Way>> = {
  antlerArcher: () => new AntlerArcher(),
  stagRider: () => new StagRider(),
  leafSeer: () => new LeafHanger(),
  windHarpist: () => new WindPlayer(),
  orcBrute: () => new FuryBrute(),
  boarRider: () => new TuskRider(),
  dwarfMiner: () => new ShaftDigger(),
  ramRider: () => new HornRider(),
};

/** How a new soldier of `type` fights, if not like everybody else. */
export function wayOf(type: SoldierId): Way | null {
  return WAYS[type]?.() ?? null;
}
