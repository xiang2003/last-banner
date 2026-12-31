/** Moments of 異界裂縫, for the looks and sounds (CueName takes them in). */
export type RiftCue =
  /** It tears open beside the hero (value = where it leads, its place in RIFT_IDS), and closes. */
  | "riftOpen"
  | "riftClose"
  /** The hero steps in (value = the same), and is back on the field (value = the stars won). */
  | "riftEnter"
  | "riftLeave"
  /** Another star (value = how many now). */
  | "riftStar"
  /** 小人國: a foot comes down; size = how wide, value = how many it has flattened. */
  | "riftTread"
  /** 倒轉獵場: one of them is caught (value = how many it counts for); one of gold comes. */
  | "riftCatch"
  | "riftGold"
  /** 王的夢境: a flame is stolen; he is about to step out of the dark (size = how wide); his blow lands. */
  | "riftFlame"
  | "riftLeap"
  | "riftBlow"
  /** 滾雪球: it rolls on (size = how big it is); one more sticks to it; a fire goes out under it. */
  | "riftRoll"
  | "riftStick"
  | "riftMelt"
  /** 棋盤王國: the pieces land; one is taken; the king is; the hero is, and flies back. */
  | "riftHop"
  | "riftTake"
  | "riftKing"
  | "riftCaught"
  /** 鬼影迷宮: a light is picked up, a big one is, a ghost is eaten (a hero caught is as on the board). */
  | "riftDot"
  | "riftBeacon"
  | "riftBite"
  /** 換你當王: his blow lands (size = how wide); one of them is hit and flies; one of them has struck him. */
  | "riftCrash"
  | "riftFelled"
  | "riftSting"
  /** 八陣圖: gates change places; they stand open (size = how wide); through the right one (value = how many
   * formations by now); the wrong one, or too late. */
  | "riftSlide"
  | "riftGong"
  | "riftBreak"
  | "riftShut"
  /** 皮影戲: the hero hops; it lands on a head, or knocks a lantern (size = how high, value = how many in a
   * row); the house shouts for it (the same). (Knocked over is as on the board.) */
  | "riftSpring"
  | "riftHead"
  | "riftLantern"
  | "riftCheer"
  /** 鼓陣: a beat (size = how far the crowd reaches, value = which of the bar), and the rim between two. */
  | "drumBeat"
  | "drumRim"
  /** One of the five sounds (value = which); in time under the hero's feet (size = how far it carries, value =
   * how many in a row); from the fourth in a row on (the same); the last of all (the same). */
  | "drumTone"
  | "drumHit"
  | "drumCheer"
  | "drumEnd"
  /** A note is missed; one to be held begins; the drums play one for the hero to repeat (value = which of the
   * four); the last roll goes on. */
  | "drumMiss"
  | "drumHold"
  | "drumCall"
  | "drumRoll"
  /** 水墨江山: the brush goes over white paper; what it went round is painted (size = how wide, value = how
   * many cells); one who was in there is a splash of colour (value = which); one the hero ran into spills
   * (size = how wide); one has washed so much that nothing is left of it, or the sun dries it. */
  | "scrollStroke"
  | "scrollFill"
  | "scrollBloom"
  | "scrollSpill"
  | "scrollGone"
  /** With the stars the picture comes to life: cranes, a dragon, the sun. */
  | "scrollCranes"
  | "scrollDragon"
  | "scrollSun"
  /** The brush is laid down, and the picture gets its seal (value = how much of it there is, %). */
  | "scrollSeal"
  /** 彈珠台 (value, where nothing else is said = how many hits in a row): the crossbow lets go; the cage runs hard into
   * the rim (value = how hard, m/s); a drum, a lion (size = how big), a shield, one of the crowd is hit. */
  | "pinShoot"
  | "pinRail"
  | "pinDrum"
  | "pinLion"
  | "pinShield"
  | "pinKnock"
  /** All shields are down and the wave runs (size = how wide the table is); they are up again. */
  | "pinWave"
  | "pinRise"
  /** Over an arrow; a flipper swings (value = which); the gate lights up (size = how wide, to each side); through
   * it (value = how often by now); between the flippers (value = the same). */
  | "pinArrow"
  | "pinFlip"
  | "pinLit"
  | "pinJackpot"
  | "pinDrain";
