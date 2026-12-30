import type { Prize, TableId } from "../../content/den";
import type { SoundSink } from "../../feel/Feel";
import type { MoveVector } from "../../game/Input";
import type { Luck } from "../../meta/den";
import type { Progress } from "../../meta/Progress";
import type { PortraitSource } from "../../render/Portraits";
import type { DenView } from "../../render/den/DenView";

/** What a round came to. */
export interface Result {
  /** What the stake has become (戰功). */
  worth: number;
  luck?: Partial<Luck>;
  /** What is to be said of it: a few words, and pictures before them. */
  title: string;
  faces?: readonly HTMLElement[];
  /** What it was worth besides, whatever had been asked for (戰功, paid already). */
  extra?: number;
}

/** The den, as one of its tables sees it. */
export interface House {
  readonly progress: Progress;
  readonly portraits: PortraitSource;
  readonly view: DenView;
  readonly sound?: SoundSink;
  /** What is asked for, and the stake on the table. */
  readonly prize: Prize;
  readonly stake: number;
  /** He says something. */
  say(text: string): void;
  /** The round is over. */
  done(result: Result): void;
  /** Another bet was chosen: what it needs has changed. */
  changed(): void;
  /** Where the stick of a gamepad is pushed (null: none is in use). */
  stick(): MoveVector | null;
  /** Something to be looked at over the table, until one has seen enough of it. */
  sheet(fill: (card: HTMLElement) => void): void;
}

/** One of the den's tables, as it is played: what one bets on, and how a round goes. */
export interface Play {
  readonly id: TableId;
  /** What one bets on, and what is to be seen of a round while it is on. */
  readonly root: HTMLElement;
  /** What the bet pays at the most (times the stake): the house takes no stake it could not pay out. */
  readonly pays: number;
  /** Whether one may bet at all just now. */
  readonly ready: boolean;
  /** A round is on. */
  readonly busy: boolean;
  /** What the button that begins a round says, and what it is good for while one is on (nothing: null). */
  readonly verb: string;
  readonly mid: string | null;
  /** Whether a stick steers something just now. */
  readonly steers?: boolean;
  /** One looks at the table, which is not up yet. */
  peek?(): void;
  /** One comes to the table, or leaves it (whatever is on is played out at once). */
  enter(): void;
  leave(): void;
  begin(): void;
  /** The big button in the middle of a round. */
  push(): void;
  /** Every frame. */
  update(dt: number): void;
  /** A key; true: it meant something here. */
  key(code: string, down: boolean): boolean;
  /** A finger on the picture (in shares of it from its top left corner). */
  touch?(what: "down" | "move" | "up", x: number, y: number): void;
}
