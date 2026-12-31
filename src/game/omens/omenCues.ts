/** Moments of 天降異象, for the looks and sounds (CueName takes them in). */
export type OmenCue =
  /** An omen is announced, its rules set in (value = its place in OMEN_IDS), and all is as before again. */
  | "omenComing"
  | "omenBegin"
  | "omenEnd"
  /** 不動如山: the gathered might breaks loose; size = its radius, value = how much of it (0–1). */
  | "omenQuake"
  /** 顛倒重力: a body comes down on the others; size = how wide. */
  | "omenFall"
  /** 亡者倒戈: a ghost rises (value 1: a fallen soldier's, against the hero). */
  | "omenGhost"
  /** 日蝕: an enemy steps into the light and sees the hero. */
  | "omenSeen"
  /** 黃金雨: an enemy eats a nugget; value = how many it has in it now. */
  | "omenEaten"
  /** 黃金雨, 巨人之夢: treasure bursts out of the fallen; size = how wide, value = how many pieces. */
  | "omenTreasure"
  /** 巨人之夢: an enemy begins to grow; a giant's foot comes down (size = its radius). */
  | "omenGiant"
  | "omenStep"
  /** 雙生命運: an enemy has lost its twin. */
  | "omenAlone"
  /** 靜默: the hero runs into the crowd; size = how far it reaches, value = how many it throws. */
  | "omenRam"
  /** 鏡中之我: the reflection raises a weapon; it breaks (size = how far the
   *  shards fly, value = where the mirror stands, as its z). */
  | "omenGlass"
  | "omenShatter"
  /** 時光殘影: one who fell stands up again. */
  | "omenRise"
  /** 木頭人: a beat of the count (value = 0, 1, 2); the eye opens; it strikes one who moved; it strikes the hero. */
  | "omenCount"
  | "omenLook"
  | "omenJudged"
  | "omenCaught"
  /** 岩漿地板: an island rises, and goes under (size = its radius); somebody burns. */
  | "omenIsle"
  | "omenSink"
  | "omenSear"
  /** 蹴鞠: the ball comes down (size = how far it crashes), is kicked (value = heading; size 1: by an enemy),
   *  comes back from the edge, rolls on fast (value = heading), and bowls somebody over. */
  | "omenBall"
  | "omenKick"
  | "omenBounce"
  | "omenRoll"
  | "omenBowl"
  /** 骨牌: a tile topples (value = the how manieth of its row). */
  | "omenTile"
  /** 陰陽: the hero gets into another part of it (size 1: an eye; value 1: the dark half); an enemy is torn. */
  | "omenHalf"
  | "omenTorn"
  /** 泡影: a bubble closes round somebody, or round those of two (size = its radius); one bursts (value 1: the
   *  hero has run into it). */
  | "omenBubble"
  | "omenPop";
