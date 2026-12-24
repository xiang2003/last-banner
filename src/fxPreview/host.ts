import { BALANCE } from "../content/balance";
import { ENEMY_INDEX } from "../content/enemies";
import { Gems } from "../game/Gems";
import { Hazards } from "../game/Hazards";
import type { OmenHost } from "../game/omens/Omen";

/** What a gallery's battlefield has of a run by itself. */
export type FieldParts = Omit<OmenHost, "hazards" | "gems" | "stillWeapons" | "arms" | "send">;

/** The rest of what an omen or a stratagem asks of the run it comes over. */
export function hostOn(parts: FieldParts): OmenHost {
  const { swarm } = parts;
  return {
    ...parts,
    hazards: new Hazards(),
    gems: new Gems({
      capacity: 200,
      magnetSpeed: BALANCE.xp.magnetSpeed,
      collectRadius: BALANCE.xp.collectRadius,
    }),
    stillWeapons: () => undefined,
    // One of each kind of attack.
    arms: () => ["fireball", "axe", "lance", "whirl", "frost", "holy", "gale", "quake"],
    send: (kind, x, z, hp) => swarm.uid[swarm.spawnAt(x, z, hp, ENEMY_INDEX[kind])] ?? -1,
  };
}
