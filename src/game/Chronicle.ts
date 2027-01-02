import { FATE_WAYS, sceneDef, sceneOf } from "../content/fates";
import {
  inWords,
  MOMENTS,
  shareInWords,
  type Ending,
  type MomentDef,
  type MomentId,
} from "../content/chronicle";
import { ARENA, REFLECTION_NAME } from "../content/arena";
import { SOLDIERS } from "../content/army";
import { ART_IDS, LAND_ARTS } from "../content/throne";
import { COLOSSI, COLOSSUS_IDS } from "../content/colossi";
import { ENEMIES, ENEMY_IDS } from "../content/enemies";
import { POST_IDS, POSTS } from "../content/raid";
import { ARRAYS } from "../content/sand";
import { FUSION_IDS, fusionDef } from "../content/fusions";
import { GENERAL_IDS, generalName } from "../content/generals";
import type { Deed } from "../content/novel";
import { HERO_IDS, HEROES } from "../content/heroes";
import { MOUNT_IDS, mountName } from "../content/mounts";
import { OMEN_IDS, OMENS } from "../content/omens";
import { PLOY_IDS, PLOYS } from "../content/ploys";
import { RIFT_IDS, RIFTS } from "../content/rifts";
import { HARP } from "../content/harpist";
import { KEG } from "../content/sapper";
import type { CueName } from "./cues";
import type { Session } from "./Session";

/** A moment of the run that is over, with its picture. */
export interface Scene<P> {
  id: MomentId;
  title: string;
  /** On the run's clock (s). */
  at: number;
  weight: number;
  picture: P;
  /** It is a painting already. */
  drawn?: true;
}

/** A place on the field. */
export interface Spot {
  x: number;
  z: number;
}

/** A moment whose picture is still to be taken: `when` is on the clock that never stands still. */
type Due = Omit<Scene<never>, "picture"> & { when: number; spot: Spot | null };

/** So many pictures are kept while the run goes on, and so many are in its scroll. */
const KEPT = 24;
const SHOWN = 8;
/** Of two moments this near to each other only the better one is shown (s). */
const APART = 9;
/** The same once more is worth this much less. */
const AGAIN = 14;
/** Later than this a picture would be of something else (s). */
const LATE = 1.2;
/** So many falling within this time (s) are a feat; the next one has to be so much greater. */
const FEAT = 24;
const BLOW = 0.5;
const GREATER = 1.25;
/** The hero is on the brink below this share of their life, and well again above that one. */
const BRINK = 0.12;
const WELL = 0.4;

/** What a cue tells of: which moment, and who it is about (null: nothing worth a word). */
const TOLD: Partial<Record<CueName, (value: number, slain: string) => [MomentId, string] | null>> = {
  bossArrive: (k) => ["boss", ENEMIES[ENEMY_IDS[k]].name],
  bossDeath: (k) => ["slain", ENEMIES[ENEMY_IDS[k]].name],
  duelBegin: (k) => ["duel", generalName(GENERAL_IDS[k])],
  generalJoin: (k) => ["joined", generalName(GENERAL_IDS[k])],
  mountUp: (k) => ["ride", mountName(MOUNT_IDS[k])],
  steedCall: (k) => ["steed", mountName(MOUNT_IDS[k])],
  colossusRise: (k) => ["colossus", COLOSSI[COLOSSUS_IDS[k]].name],
  riftEnter: (k) => ["rift", RIFTS[RIFT_IDS[k]].name],
  scrollSeal: (share) => (share >= 5 ? ["painted", shareInWords(share)] : null),
  omenBegin: (k) => ["omen", OMENS[OMEN_IDS[k]].name],
  ploySeen: (k) => ["ploy", PLOYS[PLOY_IDS[k]].name],
  fuse: (k) => ["fusion", fusionDef(FUSION_IDS[k]).name],
  evolve: () => ["evolve", ""],
  rivalWakes: () => ["rival", ""],
  rivalFell: () => ["avenged", ""],
  legacyRaised: (k) => ["legacy", HEROES[HERO_IDS[k]].name],
  secretSolve: () => ["secret", ""],
  towerEnter: () => ["tower", ""],
  arenaCheer: () => ["crowd", ""],
  arenaCall: (round) => (round >= ARENA.rounds ? ["mirror", REFLECTION_NAME] : null),
  kegChain: (many) => (many >= KEG.feat ? ["chain", inWords(many)] : null),
  heroDeath: () => ["lost", ""],
  victory: (_, slain) => ["won", slain],
  throneMaster: (k) => ["master", ENEMIES[ENEMY_IDS[k]].name],
  throneArt: (k) => ["art", LAND_ARTS[ART_IDS[k]].name],
  throneSnare: () => ["snared", ""],
  throneBite: () => ["bitten", ""],
  throneDawn: () => ["dawn", ""],
  bridgeFalls: () => ["page", "橋斷水急"],
  lampFull: () => ["page", "重燃一燈"],
  duelCut: (k) => ["page", `勝第${inWords(k + 1)}人`],
  forgeBlow: (n) => ["page", `第${inWords(n)}鎚`],
  fireJoined: () => ["page", "弟兄歸隊"],
  gateFalls: () => ["page", "大門倒下"],
  wagerWon: () => ["page", "再翻一倍"],
  trailKeg: () => ["page", "火藥開路"],
  fuseEnd: () => ["page", "城門飛起"],
  petalRing: (n) => ["page", `連舞${inWords(n)}步`],
  tuneDone: (n) => ["page", `彈成${inWords(n)}音`],
  fateDone: (k) => ["chance", sceneDef(sceneOf(FATE_WAYS[k])).name],
  sandBroken: (wave) => ["broken", ARRAYS[wave - 1].name],
  raidFalls: (k) => ["ruin", POSTS[POST_IDS[k]].place],
  raidBroken: () => ["routed", ""],
  raidCarried: () => ["carried", ""],
  raidDawn: () => ["daybreak", ""],
  raidOut: () => ["firedead", ""],
};

/** The best of `scenes`, in the order they happened: the first and the last, and between them what counts most. */
export function pickScenes<P>(scenes: readonly Scene<P>[], most = SHOWN): Scene<P>[] {
  if (scenes.length === 0) return [];
  const picked = new Set([scenes[0], scenes.at(-1)!]);
  const best = scenes.toSorted((a, b) => b.weight - a.weight);
  for (const apart of [APART, APART / 3])
    for (const scene of best) {
      if (picked.size >= most) break;
      // Nothing twice, and nothing of the same breath.
      const other = [...picked].every((p) => p.title !== scene.title && Math.abs(p.at - scene.at) >= apart);
      if (other) picked.add(scene);
    }
  return scenes.filter((scene) => picked.has(scene));
}

/**
 * Watches a run for what is worth a picture, and has it taken when it looks best. It only looks on: the game
 * is the same without it.
 */
export class Chronicle<P> {
  private scenes: Scene<P>[] = [];
  private due: Due[] = [];
  private readonly times = new Map<MomentId, number>();
  private low = false;
  /** The boss that fell last. */
  private slain = "";
  /** How many had fallen at each moment of the last BLOW, the most within one just now, and in the best. */
  private fallen: { time: number; kills: number }[] = [];
  private blow = 0;
  private best = 0;
  private told = false;
  /** 五音: the most strings that have made a chord so far. */
  private strings = 0;
  /** How the run ended, once it has. */
  ending: Ending | null = null;
  /** Everything there was a word for, as it happened: what 殘旗演義 is written from. */
  readonly deeds: Deed[] = [];

  /**
   * `take` takes a picture of a place on the field (null: of the hero), or of the `whole` of what was painted;
   * `done` is called when the run is over and the last one taken.
   */
  /** Told of every moment as it happens. */
  onNote: ((id: MomentId, title: string) => void) | null = null;

  constructor(
    private readonly session: Session,
    private readonly take: (spot: Spot | null, whole: boolean) => P,
    private readonly done?: () => void,
  ) {}

  begin(): void {
    this.scenes = [];
    this.due = [];
    this.times.clear();
    this.low = this.told = false;
    this.strings = HARP.major.strings - 1;
    this.slain = "";
    this.fallen = [];
    this.blow = this.best = 0;
    this.ending = null;
    this.deeds.length = 0;
    const { heroId, sand, raid } = this.session;
    this.note(sand.on ? "seated" : raid.on ? "keeps" : "start", HEROES[heroId].name);
  }

  /** Something happened (every cue comes by here). */
  hear(name: CueName, x = 0, z = 0, value = 0): void {
    const { throne, heroId, tale, sand } = this.session;
    if (name === "taleWon") this.note("told", tale.def.name);
    else if (tale.on && (name === "taleLost" || name === "heroDeath")) this.note("untold", "");
    else if (name === "victory" && sand.on) this.note("swept", "");
    else if (name === "sandMerge") this.starred(value);
    else if (name === "duelWon") this.note("beaten", generalName(this.session.challenge.id), { x, z });
    // (Whoever sits on the throne has won by it.)
    else if (name === "heroDeath" && throne.on) this.note("felled", HEROES[heroId].name);
    else {
      const told = TOLD[name]?.(value, this.slain);
      if (told) this.note(...told, { x, z });
      if (name === "bossDeath") this.slain = ENEMIES[ENEMY_IDS[value]].name;
      // (He leaves no body, and nobody falls after him.)
      if (name === "arenaCall" && value >= ARENA.rounds) this.slain = REFLECTION_NAME;
      // (She plays all the time: only a greater chord than any before is worth a picture.)
      if (name === "harpChord" && value > this.strings) {
        this.strings = value;
        this.note("chord", inWords(value), { x, z });
      }
    }
    if (name === "heroDeath") this.ending = throne.on ? "won" : "lost";
    else if (name === "victory" || name === "taleWon") this.ending = "won";
    else if (name === "taleLost" || name === "throneDawn" || name === "raidOut") this.ending = "lost";
    else if (name === "raidDawn") this.ending = "won";
  }

  /** 沙盤推演: three have become one. (Of two stars nobody speaks.) */
  private starred(star: number): void {
    const { sand, time } = this.session;
    const last = sand.board.pieces.findLast((p) => p.star >= 3);
    if (star >= 3 && last && !this.due.some(({ id, when }) => id === "starred" && when > time))
      this.note("starred", SOLDIERS[last.type].name);
  }

  /** The run is over, one way or another. */
  finish(): void {
    if (this.ending) return;
    this.ending = "home";
    this.note(this.session.throne.on ? "risen" : "home", "");
  }

  /** Once a frame, when it has been drawn. */
  update(): void {
    const { time, hero } = this.session;
    const share = hero.hp / hero.maxHp;
    if (this.ending) this.low = true;
    else if (!this.low && share > 0 && share < BRINK) this.note("brink", "");
    this.low = share < BRINK || (this.low && share < WELL);
    this.count();
    if (this.due.some(({ when }) => when <= time)) {
      // (A picture taken in another world is of nothing that happened on the field, and the other way round.)
      const away = this.session.rift.inside;
      for (const { when, spot, ...scene } of this.due)
        if (when <= time && time - when < LATE && away === (scene.id === "rift" || scene.id === "painted"))
          this.keep({ ...scene, picture: this.take(spot, scene.drawn === true) });
      this.due = this.due.filter(({ when }) => when > time);
    }
    if (!this.ending || this.told || this.due.length > 0) return;
    this.told = true;
    this.done?.();
  }

  /** Whether many have fallen at one blow: told when no more do. */
  private count(): void {
    const { time, kills } = this.session;
    this.fallen.push({ time, kills });
    while (time - this.fallen[0].time > BLOW) this.fallen.shift();
    const now = kills - this.fallen[0].kills;
    if (now >= this.blow) this.blow = now;
    else if (now < this.blow * 0.8) {
      if (this.blow >= Math.max(FEAT, this.best * GREATER)) {
        this.best = this.blow;
        this.note("feat", inWords(this.blow));
      }
      this.blow = now;
    }
  }

  /** What the run's scroll shows. */
  get story(): Scene<P>[] {
    return pickScenes(this.scenes);
  }

  private note(id: MomentId, who: string, at: Spot | null = null): void {
    const { weight, after, says, there, whole }: MomentDef = MOMENTS[id];
    const times = this.times.get(id) ?? 0;
    this.times.set(id, times + 1);
    const { elapsed, time } = this.session;
    // (Of the great blows only the greatest is kept, and every formation is harder than the one before.)
    const again = id === "feat" ? 0 : id === "broken" ? -times : AGAIN * times;
    const title = says(who);
    this.onNote?.(id, title);
    this.deeds.push({ id, who, at: elapsed });
    this.due.push({
      id,
      title,
      at: elapsed,
      weight: weight - again,
      when: time + after,
      spot: there ? at : null,
      ...(whole && { drawn: true }),
    });
  }

  private keep(scene: Scene<P>): void {
    // (Of the great blows only the greatest.)
    if (scene.id === "feat") this.scenes = this.scenes.filter(({ id }) => id !== "feat");
    this.scenes.push(scene);
    if (this.scenes.length <= KEPT) return;
    // The least of them goes (never the first, nor the one just taken).
    const least = this.scenes.slice(1, -1).toSorted((a, b) => a.weight - b.weight)[0];
    this.scenes = this.scenes.filter((s) => s !== least);
  }
}
