import type { UnlockId } from "../content/armory";
import { SPEEDS } from "../content/speeds";
import type { Settings } from "./Settings";

/** 倍速: the speed the battle goes at, as the player picked it among those bought in the camp. */
export class Pace {
  constructor(
    private readonly settings: Settings,
    /** Is this bought? */
    private readonly has: (id: UnlockId) => boolean,
  ) {}

  /** Is there more than one speed to pick from? */
  get open(): boolean {
    return SPEEDS.some(({ unlock }) => unlock !== undefined && this.has(unlock));
  }

  /** The speed picked, if it may be had (1: as ever). */
  get rate(): number {
    const { speed } = this.settings.data;
    const picked = SPEEDS.find(({ rate }) => rate === speed);
    return picked && (!picked.unlock || this.has(picked.unlock)) ? speed : 1;
  }

  /** On to the next faster one; after the fastest comes the usual. It is kept for the next battle too. */
  next(): number {
    const { rate } = this;
    const faster = SPEEDS.find((s) => s.rate > rate && s.unlock !== undefined && this.has(s.unlock));
    const speed = faster?.rate ?? 1;
    this.settings.update({ speed });
    return speed;
  }
}
