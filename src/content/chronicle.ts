/** What a run is remembered by: the moments worth a picture in its scroll (game/Chronicle.ts), and its words. */

export interface MomentDef {
  /** How much it is worth: a scroll has room for a few. */
  weight: number;
  /** It looks best so long after it began (s). */
  after: number;
  /** What is written beside it; `who` is whoever, or whatever, it is about. */
  says: (who: string) => string;
  /** The picture is of the place it happened at, and not of the hero. */
  there?: true;
  /** It is of a picture somebody has painted: all of that, and as it is. */
  whole?: true;
}

export const MOMENTS = {
  start: { weight: 100, after: 1.5, says: (who) => `${who}出陣` },
  boss: { weight: 52, after: 1.6, there: true, says: (who) => `${who}現身` },
  slain: { weight: 80, after: 0.3, there: true, says: (who) => `斬${who}` },
  duel: { weight: 74, after: 2.5, there: true, says: (who) => `與${who}單挑` },
  beaten: { weight: 84, after: 0.5, there: true, says: (who) => `單挑勝${who}` },
  joined: { weight: 66, after: 0.8, there: true, says: (who) => `收降${who}` },
  ride: { weight: 78, after: 1.2, says: (who) => `騎上${who}` },
  steed: { weight: 86, after: 1, there: true, says: (who) => `${who}來接` },
  colossus: { weight: 92, after: 1.1, there: true, says: (who) => `萬軍化身${who}` },
  rift: { weight: 88, after: 7, says: (who) => `走進${who}` },
  painted: { weight: 91, after: 2.1, whole: true, says: (share) => `畫成江山${share}` },
  omen: { weight: 60, after: 3.5, says: (who) => `天降${who}` },
  ploy: { weight: 73, after: 0.25, says: (who) => `識破${who}` },
  fusion: { weight: 72, after: 2.5, says: (who) => `悟得${who}` },
  evolve: { weight: 48, after: 2, says: () => "兵器進化" },
  rival: { weight: 70, after: 1.2, there: true, says: () => "宿敵攔路" },
  avenged: { weight: 90, after: 0.4, there: true, says: () => "雪恥" },
  legacy: { weight: 74, after: 0.8, there: true, says: (who) => `升起${who}的旗` },
  secret: { weight: 76, after: 0.6, there: true, says: () => "揭開秘密" },
  tower: { weight: 70, after: 4, says: () => "登通天塔" },
  feat: { weight: 82, after: 0, says: (many) => `一瞬斬敵${many}` },
  chain: { weight: 79, after: 0.2, there: true, says: (many) => `連環${many}響` },
  chord: { weight: 77, after: 0.3, says: (many) => `${many}弦齊鳴` },
  crowd: { weight: 71, after: 0.6, says: () => "滿堂喝采" },
  mirror: { weight: 91, after: 1.5, there: true, says: (who) => `${who}走出鏡面` },
  master: { weight: 93, after: 1.1, there: true, says: (who) => `${who}親自出馬` },
  art: { weight: 54, after: 1, there: true, says: (who) => who },
  snared: { weight: 62, after: 0.2, there: true, says: () => "一腳踩進陷坑" },
  bitten: { weight: 68, after: 0.2, there: true, says: () => "寶箱張開了嘴" },
  brink: { weight: 57, after: 0.1, says: () => "命懸一線" },
  lost: { weight: 100, after: 0.4, says: () => "旗倒於此" },
  won: { weight: 100, after: 0.9, says: (who) => (who ? `大敗${who}` : "奪下戰場") },
  chance: { weight: 75, after: 0, there: true, says: (who) => `路過${who}` },
  home: { weight: 100, after: 0, says: () => "收兵回營" },
  felled: { weight: 100, after: 0.5, says: (who) => `${who}倒下` },
  /** 沙盤推演: one sits down, a formation is broken, three become one of three stars, and all ten are. */
  seated: { weight: 100, after: 1.5, says: (who) => `${who}擺陣` },
  broken: { weight: 70, after: 0.4, says: (what) => `破${what}` },
  starred: { weight: 79, after: 1, says: (who) => `${who}三星成軍` },
  swept: { weight: 100, after: 0.9, says: () => "十陣盡破" },
  /** 夜襲營地: one keeps watch, a place is lost, their master falls, the fire takes one in, and how it ends. */
  keeps: { weight: 100, after: 1.5, says: (who) => `${who}守夜` },
  ruin: { weight: 62, after: 0.5, says: (what) => `${what}失守` },
  routed: { weight: 92, after: 0.6, says: () => "擒王退敵" },
  carried: { weight: 80, after: 0.8, says: () => "營火續命" },
  daybreak: { weight: 100, after: 1.4, says: () => "天亮火明" },
  firedead: { weight: 100, after: 0.7, says: () => "營火熄滅" },
  dawn: { weight: 100, after: 1.2, says: () => "天亮了" },
  risen: { weight: 100, after: 0, says: () => "寶座空了" },
  /** 英雄外傳: what happens in it, and how it ends. */
  page: { weight: 70, after: 0.35, there: true, says: (what) => what },
  told: { weight: 100, after: 1.2, says: (name) => `${name}・完` },
  untold: { weight: 100, after: 0.6, says: () => "故事未完" },
} as const satisfies Readonly<Record<string, MomentDef>>;
export type MomentId = keyof typeof MOMENTS;

/** How a run ended, for the last lines and the seal (`mark`: on the outside of the scroll). */
export type Ending = "won" | "lost" | "home";

type Epilogues = Readonly<Record<Ending, { seal: string; mark: string; lines: readonly string[] }>>;

export const EPILOGUES: Epilogues = {
  won: { seal: "大捷", mark: "捷", lines: ["殘旗所向，萬軍辟易", "旗在，城就在", "一人出陣，千軍歸心"] },
  lost: {
    seal: "殘旗",
    mark: "殘",
    lines: ["旗倒之處，自有後人", "一人之力，亦動千軍", "來日再來，取回此旗"],
  },
  home: { seal: "收兵", mark: "歸", lines: ["留得殘旗，明日再來", "知進知退，方為良將"] },
};

/** The same for a night on the throne, as it looks from there. */
export const NIGHT_EPILOGUES: Epilogues = {
  won: {
    seal: "夜獵",
    mark: "獵",
    lines: ["王座之前，英雄止步", "一夜之間，旗落無聲", "萬軍所指，一人難回"],
  },
  lost: { seal: "天明", mark: "明", lines: ["天光乍破，英雄未倒", "一夜萬軍，留他不住"] },
  home: { seal: "離座", mark: "離", lines: ["寶座猶溫，人已離去", "夜還未盡，先行退場"] },
};

/** And for a story out of a hero's own past. */
export const TALE_EPILOGUES: Epilogues = {
  won: {
    seal: "傳世",
    mark: "傳",
    lines: ["舊事成書，旗在其中", "一頁翻過，餘音未了", "故人已遠，此事猶新"],
  },
  lost: { seal: "未完", mark: "未", lines: ["墨跡未乾，且待來日", "此處擱筆，改日再說"] },
  home: { seal: "闔卷", mark: "闔", lines: ["書頁闔上，燈還亮著", "往事不急，改日再翻"] },
};

/** And for a fight that was only thought through, on a tray of sand. */
export const TABLE_EPILOGUES: Epilogues = {
  won: {
    seal: "運籌",
    mark: "籌",
    lines: ["運籌帷幄，決勝千里", "十陣盡破，沙上無敵", "旗未出帳，勝負已分"],
  },
  lost: { seal: "覆盤", mark: "覆", lines: ["沙上先敗，陣前少輸", "一子落錯，滿盤皆動"] },
  home: { seal: "收盤", mark: "收", lines: ["燭火未熄，棋子先收", "今夜到此，明日再推"] },
};

/** And for a night by the fire of the camp. */
export const WATCH_EPILOGUES: Epilogues = {
  won: {
    seal: "守明",
    mark: "守",
    lines: ["長夜將盡，營火猶明", "五更已過，旗還立著", "火在人在，此處是家"],
  },
  lost: { seal: "火熄", mark: "熄", lines: ["火熄之處，餘溫尚在", "今夜失守，來日重燃"] },
  home: { seal: "撤營", mark: "撤", lines: ["火種帶著，先走一步", "營可再立，人在就好"] },
};

const DIGITS = "〇一二三四五六七八九";
const PLACES = ["", "十", "百", "千"];

/** A number below ten thousand in words, without the zeros in front. */
function small(n: number): string {
  let out = "";
  let gap = false;
  for (let place = 3; place >= 0; place--) {
    const digit = Math.floor(n / 10 ** place) % 10;
    if (digit === 0) {
      gap = out !== "";
      continue;
    }
    out += (gap ? "零" : "") + DIGITS[digit] + PLACES[place];
    gap = false;
  }
  return out;
}

/** 1204 → 一千二百零四. */
export function inWords(n: number): string {
  const whole = Math.max(0, Math.floor(n));
  if (whole === 0) return "零";
  const high = Math.floor(whole / 10_000);
  const low = whole % 10_000;
  const zero = high > 0 && low > 0 && low < 1000 ? "零" : "";
  const words = (high > 0 ? `${inWords(high)}萬` : "") + zero + small(low);
  // (Ten is 十, not 一十, where nothing stands before it.)
  return words.startsWith("一十") ? words.slice(1) : words;
}

/** A share (%) as one says it: 80 → 八成, 77 → 七成五. */
export function shareInWords(share: number): string {
  const whole = Math.floor(share / 10);
  if (whole === 0) return "半成";
  return `${inWords(whole)}成${share % 10 >= 5 ? "五" : ""}`;
}

/** 200 → 三分二十秒, 241 → 四分零一秒. */
export function clockInWords(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${inWords(s)}秒`;
  const rest = s % 60;
  const zero = rest > 0 && rest < 10 ? "零" : "";
  return `${inWords(s / 60)}分${rest > 0 ? `${zero}${inWords(rest)}秒` : ""}`;
}

/** What a scroll of that battlefield is called. */
export function scrollTitle(field: string): string {
  return field.includes("之") ? `決戰${field}` : `${field}之戰`;
}

/** 二〇二六年十二月廿四日. */
export function dateInWords(date: Date): string {
  const year = [...String(date.getFullYear())].map((d) => DIGITS[Number(d)]).join("");
  const day = date.getDate();
  const days = day > 20 && day < 30 ? `廿${DIGITS[day - 20]}` : inWords(day);
  return `${year}年${inWords(date.getMonth() + 1)}月${days}日`;
}
