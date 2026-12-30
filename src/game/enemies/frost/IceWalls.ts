import { BALANCE } from "../../../content/balance";
import { LOOK_COLORS } from "../../../content/enemyArts";
import { WALL } from "../../../content/lands/frost/ways";
import { claim, find, type FrostStep } from "./step";

/** A block of ice that stands on the field. */
export interface Block {
  readonly x: number;
  readonly z: number;
  /** The way the wall stands (radians); 0 is along x. */
  readonly way: number;
  readonly born: number;
  /** When it has melted. */
  until: number;
  /** Who called it (uid), and how hard they hit. */
  readonly by: number;
  readonly might: number;
}

/** It melts within so long (s) once whoever called it has fallen. */
export const MELTS = 0.6;
/** More than this do not stand at once: the oldest go first. */
const MOST = 24;
const REACH = WALL.radius + BALANCE.hero.radius;
/** Its splinters lie so far about (m). */
const LIE = 1.3;

/** 霜語薩滿's walls: whoever walks into a block breaks it, is hurt and slowed. In time they melt. */
export class IceWalls {
  readonly blocks: Block[] = [];

  /** A wall rises, its middle at (x, z), for enemy `i`. */
  rise(c: FrostStep, i: number, x: number, z: number, way: number): void {
    const { swarm: s, now, hazards } = c;
    const [dirX, dirZ] = [Math.cos(way), Math.sin(way)];
    const half = ((WALL.blocks - 1) / 2) * WALL.apart;
    for (let k = 0; k < WALL.blocks; k++) {
      const off = k * WALL.apart - half;
      this.blocks.push({
        x: x + dirX * off,
        z: z + dirZ * off,
        way,
        born: now,
        until: now + WALL.stands,
        by: s.uid[i],
        might: s.mightOf(i),
      });
    }
    if (this.blocks.length > MOST) this.blocks.splice(0, this.blocks.length - MOST);
    // (Not drawn: the blocks are. It tells whoever looks for a way that there is none.)
    claim(
      c,
      i,
      () =>
        hazards.warning(now, WALL.stands, {
          shape: "line",
          x: x - dirX * half,
          z: z - dirZ * half,
          dirX,
          dirZ,
          length: half * 2,
          width: WALL.radius,
          unseen: true,
        }),
      WALL.stands,
    );
    hazards.cues?.emit("iceWall", x, z, half + WALL.radius, way);
  }

  /** Before anybody moves: who has walked into one, and which have melted. */
  update(c: FrostStep): void {
    const { blocks } = this;
    const { swarm: s, now, hazards } = c;
    for (let k = blocks.length - 1; k >= 0; k--) {
      const b = blocks[k];
      const i = find(c, b.by);
      if (i < 0) {
        // (Not even his body is there: a new run has begun.)
        blocks.splice(k, 1);
        continue;
      }
      if (!s.isAlive(i)) b.until = Math.min(b.until, now + MELTS);
      if (now >= b.until) {
        blocks.splice(k, 1);
        hazards.cues?.emit("iceMelt", b.x, b.z, WALL.radius);
      } else if (Math.hypot(c.hx - b.x, c.hz - b.z) < REACH) {
        blocks.splice(k, 1);
        const spot = { shape: "circle", x: b.x, z: b.z, look: "frost", color: LOOK_COLORS.frost } as const;
        hazards.strike(now, 0, WALL.shards * b.might, { ...spot, radius: WALL.radius + 0.1 });
        hazards.zone(now, WALL.chilled, WALL.chill, { ...spot, radius: LIE, unseen: true });
        hazards.cues?.emit("iceBreak", b.x, b.z, LIE, WALL.chilled);
      }
    }
  }
}
