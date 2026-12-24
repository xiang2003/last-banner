/**
 * The first run's hints, in the order they are usually needed. Each shows when it becomes relevant
 * (game/Tutorial.ts) and is remembered in the save once learned.
 */
export type LessonId = "move" | "gems" | "card" | "recruit" | "formation" | "arrows";

export interface Lesson {
  title: string;
  /** What to do, with a keyboard and mouse. */
  keys: string;
  /** The same on a touch screen. */
  touch: string;
  /** The same with a gamepad, where that is not what it is with keys. */
  pad?: string;
  /** Shown on the open draft's screen, above its cards, instead of over the battlefield. */
  draft?: boolean;
  /** Stays at least this long (seconds), so a hint done at once does not just flicker. */
  min: number;
  /** Counts as learned after this long on screen (seconds). A draft waits for its card. */
  max: number;
}

export const LESSONS: Readonly<Record<LessonId, Lesson>> = {
  move: {
    title: "移動",
    keys: "按 WASD 或方向鍵走動。攻擊會自動發動，你只要閃開敵人",
    touch: "按住畫面任何地方拖曳走動。攻擊會自動發動，你只要閃開敵人",
    pad: "推左搖桿走動。攻擊會自動發動，你只要閃開敵人",
    min: 1.5,
    max: 30,
  },
  gems: {
    title: "撿經驗寶石",
    keys: "敵人倒下會留下寶石，走近就會吸過來。集滿最上方的經驗條就升級",
    touch: "敵人倒下會留下寶石，走近就會吸過來。集滿最上方的經驗條就升級",
    min: 3,
    max: 15,
  },
  card: {
    title: "選一張強化",
    keys: "時間已暫停，慢慢看。點一張卡，或按卡片右上角的數字",
    touch: "時間已暫停，慢慢看。點一張卡就會拿到",
    pad: "時間已暫停，慢慢看。推左搖桿選一張，按 A 拿下",
    draft: true,
    min: 0,
    max: Infinity,
  },
  recruit: {
    title: "招募士兵",
    keys: "選一名士兵跟著你作戰。同兵種湊滿 3 名會合成升星",
    touch: "選一名士兵跟著你作戰。同兵種湊滿 3 名會合成升星",
    draft: true,
    min: 0,
    max: Infinity,
  },
  formation: {
    title: "切換陣形",
    keys: "按空白鍵：盾牆貼身保護你，散開則打得更遠、更快",
    touch: "點右下角的陣形按鈕：盾牆貼身保護你，散開則打得更遠、更快",
    pad: "按 A：盾牆貼身保護你，散開則打得更遠、更快",
    min: 1.5,
    max: 20,
  },
  arrows: {
    title: "畫面邊緣的箭頭",
    keys: "箭頭指向畫面外的目標：紅色是精英，金色是首領，小箭頭是寶箱",
    touch: "箭頭指向畫面外的目標：紅色是精英，金色是首領，小箭頭是寶箱",
    min: 6,
    max: 10,
  },
};

export const LESSON_IDS = Object.keys(LESSONS) as LessonId[];
