import type { StopKind } from "./march";
import type { OmenId } from "./omens";
import type { StageId } from "./stages";

/**
 * 奇遇 on the way of a march: a small scene, two or three things one can do, and what comes of them, some
 * of it stops later. Which scene lies where is drawn with the map (game/march/Route), what it does is in
 * game/march/Fates and the session, how it looks in render/fateScenes. Words and numbers are here.
 */
export const FATE = {
  /** So many of them lie on a map, on these stops of the way (counted from 0; never two in a row). */
  stops: 3,
  layers: [1, 2, 4, 5],
  /** Whom one meets is in the middle of the field; the hero stands here, and their soldiers behind them (m). */
  hero: { x: -1.7, z: 1.2 },
  army: { x: -2.6, z: 3.3 },
  /** What hurts leaves at least this much of the hero's life. */
  spares: 0.1,
  /** A guest comes so long after the hero (s), one of the last battle's so long after its master. */
  guestAt: 14,
  lastAt: 6,
  /** When an omen that was called down begins, and when the hero is told of what else falls due (s). */
  omenAt: 5,
  toldAt: 3,
} as const;

/** What the enemies of a stop are, of what they would be. */
export interface Foes {
  hp?: number;
  hurt?: number;
  crowd?: number;
}

/** What a choice brings. */
export type Boon =
  | { kind: "skill" | "recruit" | "chest" | "iron"; n: number }
  /** A soldier's star, all of one's life, the fallen back in their ranks, one of 塔之恩賜. */
  | { kind: "star" | "heal" | "raise" | "blessing" }
  /** More of the greatest life for the rest of the march (or less), and what it costs right now. */
  | { kind: "life" | "hurt"; share: number }
  /** What the hero has left of their life becomes what they lack. */
  | { kind: "swap" }
  | ({ kind: "foes"; stops: number } & Foes)
  /** Something that falls due later. */
  | { kind: "vow"; id: VowId }
  /** It comes to blows, here and now. */
  | { kind: "fight"; as: Extract<StopKind, "battle" | "elite"> };

export interface End {
  /** So often, of all the ends a choice can have. */
  share: number;
  words: string;
  boons: readonly Boon[];
}

export interface Choice {
  id: string;
  name: string;
  /** What can be told before. */
  text: string;
  ends: readonly End[];
  /** What comes of it is not told before. */
  sealed?: true;
}

export interface SceneDef {
  name: string;
  /** What one sees. */
  text: string;
  /** Only in these lands (everywhere else too, where there are none). */
  lands?: readonly StageId[];
  choices: readonly Choice[];
}

/** What happens when a promise falls due. */
export type Deed =
  /** One of the field's own: its giant, or whoever calls and shields the others. */
  | { kind: "guest"; who: "giant" | "aide"; count: number }
  | { kind: "omen"; id: OmenId }
  | { kind: "chests"; n: number }
  | ({ kind: "foes" } & Foes)
  /** The giant that was let go comes to carry the hero. */
  | { kind: "beast" }
  /** Falling once is not the end. */
  | { kind: "light" };

export interface VowDef {
  /** What is seen of it when it is made. */
  hint: string;
  /** At the next field that is fought over, some stops later, or at the last battle. */
  when: "next" | "later" | "last";
  ends: readonly { share: number; says: string; deeds: readonly Deed[] }[];
}

/** 種子 takes so many stops to grow. */
export const GROWS = 3;

const vow = (hint: string, when: VowDef["when"], says: string, ...deeds: Deed[]): VowDef => ({
  hint,
  when,
  ends: [{ share: 1, says, deeds }],
});

export const VOWS = {
  owner: vow("劍是有主人的", "next", "墳裡的主人來討劍了！", { kind: "guest", who: "giant", count: 1 }),
  grudge: vow("牠記住了你的味道", "next", "斷了角的巨獸追上來了！", {
    kind: "guest",
    who: "giant",
    count: 1,
  }),
  stones: vow("它動了一下", "next", "石像追到了這裡！", { kind: "guest", who: "aide", count: 2 }),
  mirror: vow("他也是你", "next", "樹林裡走出一個和你一樣的人", { kind: "omen", id: "mirror" }),
  stars: vow("天上在聽", "next", "天上那一位回信了", { kind: "omen", id: "meteors" }),
  wrath: vow("祂都看見了", "next", "神像要你安靜一會兒", { kind: "omen", id: "silence" }),
  tree: vow(`${GROWS} 站之後才會知道`, "later", "你種的樹長成了，樹下有三口箱子", { kind: "chests", n: 3 }),
  turncoat: {
    hint: "到最後一戰才知道他是誰",
    when: "last",
    ends: [
      { share: 0.6, says: "逃兵替你打開了後門", deeds: [{ kind: "foes", hp: 0.75 }] },
      { share: 0.4, says: "你收留的逃兵，站到了對面！", deeds: [{ kind: "guest", who: "aide", count: 1 }] },
    ],
  },
  beast: vow("也許還會再見", "last", "那頭巨獸回來了", { kind: "beast" }),
  torches: vow("他們記得", "last", "救過的村人舉著火把來了", { kind: "foes", hurt: 0.75 }),
  light: vow("一半的火在你這裡", "last", "孩子的燈還亮著：倒下一次，它會照你回來", { kind: "light" }),
  foretold: vow("最後一戰", "last", "他說過的地方，就是這裡", { kind: "foes", hurt: 0.75 }),
  plan: vow("最後一戰", "last", "佈陣和信上寫的一模一樣", { kind: "foes", hp: 0.8 }),
} as const satisfies Readonly<Record<string, VowDef>>;
export type VowId = keyof typeof VOWS;

const skill = (n: number): Boon => ({ kind: "skill", n });
const recruit = (n: number): Boon => ({ kind: "recruit", n });
const chest = (n: number): Boon => ({ kind: "chest", n });
const iron = (n: number): Boon => ({ kind: "iron", n });
const life = (share: number): Boon => ({ kind: "life", share });
const hurt = (share: number): Boon => ({ kind: "hurt", share });
const foes = (stops: number, of: Foes): Boon => ({ kind: "foes", stops, ...of });
const promise = (id: VowId): Boon => ({ kind: "vow", id });
const STAR: Boon = { kind: "star" };
const HEAL: Boon = { kind: "heal" };
const RAISE: Boon = { kind: "raise" };
const CLASH: Boon = { kind: "fight", as: "elite" };

/** A choice with one end. */
const act = (id: string, name: string, text: string, words: string, ...boons: Boon[]): Choice => ({
  id,
  name,
  text,
  ends: [{ share: 1, words, boons }],
});

/** 三尊石像: what there is behind the right one, and behind the others. */
export const STATUES = {
  right: { words: "石像讓開一步。箱子上的灰有三百年厚", boons: [chest(2), skill(2)] },
  wrong: { words: "石像搖了搖頭。三百年來，這是它第一次動", boons: [skill(2), promise("stones")] },
} as const satisfies Readonly<Record<string, Omit<End, "share">>>;

const statue = (id: string, name: string): Choice => ({ id, name, text: "", ends: [], sealed: true });

export const SCENES = {
  bridge: {
    name: "斷橋",
    text: "橋只剩一半，另一半在水底。對岸的火光還亮著。",
    lands: ["swamp", "forest", "citadel", "frost"],
    choices: [
      act(
        "wade",
        "涉水過去",
        "水很冷，但沒人料到你從這裡上岸",
        "你上岸時渾身發抖。守軍還在盯著那座橋",
        hurt(0.25),
        skill(4),
        foes(1, { hp: 0.8 }),
      ),
      act(
        "mend",
        "修好它",
        "天亮以前，一根一根接回去",
        "橋修好了。跟著你過橋的，比來的時候多",
        recruit(3),
        RAISE,
      ),
      act("ford", "找淺灘", "淺灘有人守著", "淺灘上的人也在等你", CLASH),
    ],
  },
  grave: {
    name: "無名塚",
    text: "墳上沒有名字，只插著一把劍。劍柄是溫的。",
    lands: ["graveyard", "citadel", "frost", "forest"],
    choices: [
      act(
        "pull",
        "拔出劍",
        "借用一晚，主人應該不會介意",
        "劍很輕，像是有人在另一頭幫你提著",
        skill(5),
        promise("owner"),
      ),
      act(
        "earth",
        "添一抔土",
        "沒有名字，就替他記得",
        "風停了一下。之後的路上，總有人替你擋掉一點什麼",
        skill(2),
        life(0.1),
        foes(3, { hurt: 0.85 }),
      ),
    ],
  },
  deserter: {
    name: "逃兵",
    text: "穿著敵軍衣甲的人從草裡站起來，雙手舉得比頭還高。",
    choices: [
      act(
        "keep",
        "讓他跟著",
        "多一個人，多一雙眼睛",
        "他說他會報答你。說的時候，他看著地上",
        recruit(2),
        STAR,
        promise("turncoat"),
      ),
      act(
        "free",
        "放他走",
        "他會把話帶回去",
        "他跑了幾步，回頭鞠了一個躬，又繼續跑",
        skill(3),
        foes(2, { hp: 0.85, hurt: 0.85 }),
      ),
    ],
  },
  gamblers: {
    name: "老兵的賭局",
    text: "三個老兵圍著一只破碗，碗裡兩顆骰子。「少一個人，坐。」",
    choices: [
      {
        id: "stake",
        name: "押上半條命",
        text: "一把定輸贏",
        ends: [
          { share: 0.5, words: "兩顆都是六。他們把碗也送給了你", boons: [skill(9)] },
          { share: 0.5, words: "一點，一點。他們請你喝了一碗，算是安慰", boons: [hurt(0.5), skill(1)] },
        ],
      },
      act("watch", "只看不賭", "看別人輸，學得最快", "看了一夜，你學會三種騙術，和一種認輸", skill(4)),
      act("flip", "掀桌", "骰子灌了鉛", "骰子落地以前，三把刀都出了鞘", chest(1), CLASH),
    ],
  },
  beast: {
    name: "落坑的巨獸",
    text: "陷坑裡卡著一頭巨獸。牠不叫，只看著你手上的刀。",
    choices: [
      act(
        "free",
        "砍斷繩網",
        "牠會不會記得，沒有人知道",
        "牠爬出坑，聞了聞你的手，往霧裡走了",
        skill(3),
        promise("beast"),
      ),
      act(
        "horn",
        "鋸下一根角",
        "磨成粉，抵得上十年壽命",
        "牠第一次叫了出來。整片山谷都聽見了",
        life(0.18),
        skill(2),
        promise("grudge"),
      ),
    ],
  },
  village: {
    name: "燒著的村子",
    text: "茅草燒得正旺，井邊只剩一只漏水的桶。",
    lands: ["citadel", "forest", "abyss", "graveyard", "swamp"],
    choices: [
      act(
        "save",
        "救火",
        "一桶一桶，來回四十趟",
        "天亮時火熄了。村人站成一排，沒有人說話",
        hurt(0.3),
        recruit(3),
        promise("torches"),
      ),
      act(
        "pass",
        "穿過濃煙",
        "敵人以為你會停下來",
        "你沒有回頭。後來你常常夢到那口井",
        skill(4),
        foes(1, { hp: 0.8 }),
      ),
    ],
  },
  seer: {
    name: "算命的瞎子",
    text: "瞎子把籤筒推過來：「這條路，我看你走過三次了。」",
    choices: [
      {
        id: "draw",
        name: "抽一支籤",
        text: "三種籤，一樣多",
        ends: [
          { share: 1 / 3, words: "上上籤。瞎子愣住了：「我沒放過這一種」", boons: [chest(3), skill(1)] },
          { share: 1 / 3, words: "中籤。「平平安安，就是辛苦一點」", boons: [skill(4)] },
          { share: 1 / 3, words: "下籤。「今晚會很熱鬧」", boons: [skill(3), foes(1, { crowd: 1.35 })] },
        ],
      },
      act(
        "ask",
        "問死在哪裡",
        "知道了，就躲得過",
        "他說了一個地名。你把它寫在手心，握緊",
        life(-0.1),
        skill(4),
        promise("foretold"),
      ),
    ],
  },
  twin: {
    name: "水裡的自己",
    text: "水面上的你慢了半拍，而且看起來沒那麼累。",
    lands: ["swamp", "frost", "heaven", "forest"],
    choices: [
      act(
        "swap",
        "和他交換",
        "你剩多少，他就缺多少",
        "走上岸的是誰，你決定不去想",
        { kind: "swap" },
        skill(5),
      ),
      act(
        "drag",
        "拉他上岸",
        "他學會的，你也會",
        "他甩乾水，走進樹林，沒有回頭",
        chest(2),
        skill(1),
        promise("mirror"),
      ),
    ],
  },
  seed: {
    name: "最後一顆種子",
    text: "老農把種子放進你手心：「今年的，也是最後一顆。」",
    lands: ["forest", "frost", "swamp", "graveyard"],
    choices: [
      act(
        "plant",
        "種下去",
        "等得到，就是你的",
        "你澆了半壺水。老農說，樹記得的事比人久",
        skill(2),
        promise("tree"),
      ),
      act("boil", "煮了它", "吃飽了才有力氣走", "湯很淡。老農把碗舔得很乾淨", HEAL, life(0.12), skill(2)),
    ],
  },
  flag: {
    name: "逆風的旗",
    text: "山頂立著一面舊旗。風往東吹，旗往西飄。",
    lands: ["citadel", "graveyard", "heaven", "frost"],
    choices: [
      act(
        "carry",
        "扛起來走",
        "看見旗的都會來，兩邊都是",
        "旗比看起來重。走了一里，後面多了腳步聲",
        recruit(3),
        skill(1),
        foes(3, { crowd: 1.25 }),
      ),
      act(
        "turn",
        "插到對面山頭",
        "讓他們去那裡找",
        "當晚，山的另一邊全是火把",
        skill(3),
        foes(2, { hp: 0.85, hurt: 0.85 }),
      ),
    ],
  },
  ferry: {
    name: "渡口",
    text: "船夫伸出手。他不收錢，收「你還捨得的東西」。",
    lands: ["graveyard", "swamp", "heaven"],
    choices: [
      act(
        "years",
        "給他十年壽命",
        "十年很長，路更長",
        "他把十年折好，放進懷裡。船輕得沒有吃水",
        life(-0.12),
        STAR,
        skill(4),
      ),
      act(
        "row",
        "替他划一夜",
        "他很久沒睡了",
        "天亮時你滿手是泡。船夫第一次睡著了",
        hurt(0.2),
        RAISE,
        skill(4),
      ),
    ],
  },
  inn: {
    name: "最後一盞燈",
    text: "老闆娘說，往前一百里，沒有第二盞燈了。",
    choices: [
      act("sleep", "睡到天亮", "床是乾的", "沒有夢。這比什麼都難得", HEAL, RAISE, skill(2)),
      act(
        "tale",
        "聽人說書",
        "他講的是你，只是高了一個頭",
        "故事裡的你用了一招，你還沒學過。現在學會了",
        skill(4),
      ),
      act("round", "請全場一輪", "酒是會說話的", "早上點名多了四個人，誰也不記得是怎麼答應的", recruit(4)),
    ],
  },
  star: {
    name: "落下來的石頭",
    text: "坑還在冒煙。石頭上刻著你的名字，寫錯了一個字。",
    lands: ["abyss", "heaven", "frost", "forest"],
    choices: [
      act("chip", "敲一塊帶走", "鐵匠會高興的", "石頭很沉，像是不想離開", iron(3), skill(3)),
      {
        id: "touch",
        name: "把手放上去",
        text: "還是燙的",
        ends: [
          { share: 0.6, words: "你忽然想起許多沒學過的事", boons: [chest(3)] },
          { share: 0.4, words: "天上有東西應了一聲", boons: [skill(3), promise("stars")] },
        ],
      },
    ],
  },
  lantern: {
    name: "提燈的孩子",
    text: "孩子提著燈站在路口，說在等一個人，等很久了。",
    lands: ["graveyard", "forest", "swamp", "frost"],
    choices: [
      act(
        "wait",
        "陪他等",
        "反正天還沒亮",
        "沒有人來。孩子把燈裡的火分了你一半",
        HEAL,
        skill(1),
        promise("light"),
      ),
      act("home", "送他回家", "那條路上不太平", "孩子走在前面，一點也不怕", STAR, CLASH),
    ],
  },
  forge: {
    name: "最後一爐火",
    text: "老鐵匠說，爐火只夠再打一件，打完他就要走了。",
    lands: ["citadel", "abyss", "graveyard"],
    choices: [
      act("blade", "打刀", "把你手上的都磨一遍", "他試了試刀口，搖搖頭，又磨了一遍", chest(2), skill(1)),
      act("mail", "打甲", "穿著走完剩下的路", "甲比看起來輕。他說裡面摻了一點別的", life(0.2), skill(1)),
      act("scrap", "把廢鐵帶走", "營地用得上", "「拿去吧，」他說，「我也搬不動了」", iron(4), skill(2)),
    ],
  },
  statues: {
    name: "三尊石像",
    text: "箱子在其中一尊身後。三尊都開口了，只有一尊說真話。",
    lands: ["heaven", "citadel", "graveyard", "forest"],
    choices: [statue("left", "左邊那尊"), statue("middle", "中間那尊"), statue("right", "右邊那尊")],
  },
  courier: {
    name: "沒拆的信",
    text: "信使倒在路邊，手裡還握著信。蠟印沒有破。",
    choices: [
      act(
        "read",
        "拆開來看",
        "他們怎麼佈陣，都在上面",
        "最後一行寫著：「別讓他看到這封信」",
        skill(3),
        promise("plan"),
      ),
      act(
        "swap",
        "換一封假的",
        "你的字很像他們的",
        "他們照著信，走錯了三座山",
        skill(3),
        foes(2, { hp: 0.85, hurt: 0.85 }),
      ),
    ],
  },
  shrine: {
    name: "缺手的神像",
    text: "破廟的神像少了一隻手，供桌上的飯還冒著熱氣。",
    lands: ["swamp", "heaven", "forest", "graveyard"],
    choices: [
      {
        id: "eat",
        name: "吃了它",
        text: "餓的人沒有罪吧",
        ends: [
          { share: 0.5, words: "很好吃。神像好像在笑", boons: [HEAL, skill(4)] },
          {
            share: 0.5,
            words: "很好吃。你走出去時，門自己關上了",
            boons: [HEAL, skill(3), promise("wrath")],
          },
        ],
      },
      act("mend", "把手找回來", "在廟後的草裡，找一整天", "手接回去的時候，神像握了你一下", {
        kind: "blessing",
      }),
    ],
  },
} as const satisfies Readonly<Record<string, SceneDef>>;
export type SceneId = keyof typeof SCENES;

export const SCENE_IDS = Object.keys(SCENES) as SceneId[];
export const sceneDef = (id: SceneId): SceneDef => SCENES[id];
export const vowDef = (id: VowId): VowDef => VOWS[id];

/** Whether `id` can lie in the land of `stage`. */
export function liesIn(id: SceneId, stage: StageId): boolean {
  const { lands } = sceneDef(id);
  return !lands || lands.includes(stage);
}

/** Every way there is through every scene, as the codex keeps them: "scene/choice". */
/** Whom one of these ways is about ("scene/choice"). */
export const sceneOf = (way: string) => way.split("/")[0] as SceneId;
export const waysOf = (id: SceneId): string[] => sceneDef(id).choices.map((c) => `${id}/${c.id}`);
export const FATE_WAYS: readonly string[] = SCENE_IDS.flatMap(waysOf);
