import { HUD_ICONS, type PixelArt } from "./icons";

const OUTLINE = 0x140d08;
const STONE = { k: OUTLINE, g: 0xa8a4b4, h: 0x767084, y: 0xffd878 };

/** What the menus and cards show in place of words. */
export const MENU_ICONS = {
  /** 更新日誌. */
  scroll: {
    rows: [
      ".oooooooooo.",
      "opppppppppdo",
      "opppppppppdo",
      ".opiiiiipo..",
      ".opppppppo..",
      ".opiiiiipo..",
      ".opppppppo..",
      ".opiiipppo..",
      ".opppppppooo",
      ".oppppppppdo",
      "..oooooooooo",
    ],
    palette: { o: 0x5a3a1c, p: 0xf0dcae, d: 0xc9a86a, i: 0x8a6a40 },
  },
  /** 懸賞: a paper with a face on it, pinned up. */
  wanted: {
    rows: [
      "ooooorooooo",
      "opppprppppo",
      "oppkkkkkppo",
      "opkkkkkkkpo",
      "opkpkkkpkpo",
      "opkkkkkkkpo",
      "oppkkkkkppo",
      "oppkpkpkppo",
      "opppppppppo",
      "opxxxxxxxpo",
      "opppppppppo",
      "opoopopoopo",
      "oo..o.o..oo",
    ],
    palette: { o: 0x5a3a1c, p: 0xf0dcae, r: 0xe04040, k: 0x3a2416, x: 0xb0532e },
  },
  /** 戰功. */
  medal: {
    rows: [
      ".kkk...kkk.",
      ".krbk.kbrk.",
      "..krbkbrk..",
      "...krbrk...",
      "...kkkkk...",
      "..kyyyyyk..",
      ".kyywwyyok.",
      ".kyywyyyok.",
      ".kyyyyyyok.",
      "..kyyyook..",
      "...kkkkk...",
    ],
    palette: { k: OUTLINE, r: 0xd83a3a, b: 0xe8e2cf, y: 0xf2c84a, w: 0xfff0b8, o: 0xb8801e },
  },
  lock: {
    rows: [
      "...kkkkk...",
      "..kgggggk..",
      ".kggkkkggk.",
      ".kgk...kgk.",
      ".kgk...kgk.",
      "kkkkkkkkkkk",
      "kyyyyyyyyyk",
      "kyyyykyyyok",
      "kyyyykyyyok",
      "kyyyyyyyook",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, g: 0xc9c4d4, y: 0xe8b84a, o: 0xa8741e },
  },
  tick: {
    rows: [
      ".........kk",
      "........kgk",
      ".......kggk",
      "......kggk.",
      "kk...kggk..",
      "kgk.kggk...",
      "kggkggk....",
      ".kgggk.....",
      "..kgk......",
      "...k.......",
    ],
    palette: { k: OUTLINE, g: 0x8be06a },
  },
  /** 無盡. */
  infinity: {
    rows: [
      "..kkk...kkk..",
      ".kpppk.kpppk.",
      "kppkppkppkppk",
      "kpk.kpppk.kpk",
      "kppkppkppkppk",
      ".kpppk.kpppk.",
      "..kkk...kkk..",
    ],
    palette: { k: OUTLINE, p: 0xd49aff },
  },
  /** A 戰旗階級. */
  flag: {
    rows: [
      "kkk........",
      "kwkkkkkkkk.",
      "kwkrrrrrrrk",
      "kwkrryrrrk.",
      "kwkryyyrk..",
      "kwkrryrrrk.",
      "kwkrrrrrrrk",
      "kwkkkkkkkk.",
      "kwk........",
      "kwk........",
      "kkk........",
    ],
    palette: { k: OUTLINE, w: 0x9a6a36, r: 0xd83a3a, y: 0xffd878 },
  },
  /** 重抽. */
  dice: {
    rows: [
      ".kkkkkkkkk.",
      "kwwwwwwwwwk",
      "kwrwwwwwrwk",
      "kwwwwwwwwwk",
      "kwwwwwwwwwk",
      "kwwwwrwwwwk",
      "kwwwwwwwwgk",
      "kwwwwwwwwgk",
      "kwrwwwwwrgk",
      "kwwwwgggggk",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, w: 0xf0ead8, g: 0xb8b09a, r: 0xc83a3a },
  },
  /** 放逐: a card struck out. */
  banish: {
    rows: [
      ".kkkkkkkkk.",
      ".kbbbbbbbk.",
      ".krbbbbbrk.",
      ".kbrbbbrbk.",
      ".kbbrbrbbk.",
      ".kbbbrbbbk.",
      ".kbbrbrbbk.",
      ".kbrbbbrbk.",
      ".krbbbbbrk.",
      ".kbbbbbbbk.",
      ".kkkkkkkkk.",
    ],
    palette: { k: OUTLINE, b: 0xd8c8a4, r: 0xd83a3a },
  },
  /** 1.5 倍速… */
  hurry: {
    rows: [
      ".kkk.kkk.....",
      "kgggkkggk....",
      ".kgggkkggk...",
      "..kgggkkggk..",
      "...kgggkkggk.",
      "....kgggkkggk",
      "...khhhkkhhk.",
      "..khhhkkhhk..",
      ".khhhkkhhk...",
      "khhhkkhhk....",
      ".kkk.kkk.....",
    ],
    palette: { k: OUTLINE, g: 0xffd878, h: 0xd89a3a },
  },
  /** …and 2 倍速. */
  gallop: {
    rows: [
      ".kkk.kkk.kkk.....",
      "kgggkkggkkggk....",
      ".kgggkkggkkggk...",
      "..kgggkkggkkggk..",
      "...kgggkkggkkggk.",
      "....kgggkkggkkggk",
      "...khhhkkhhkkhhk.",
      "..khhhkkhhkkhhk..",
      ".khhhkkhhkkhhk...",
      "khhhkkhhkkhhk....",
      ".kkk.kkk.kkk.....",
    ],
    palette: { k: OUTLINE, g: 0xffd878, h: 0xd89a3a },
  },
  tent: {
    rows: [
      ".....k.....",
      "....kyk....",
      "....krk....",
      "...krwrk...",
      "...krwrk...",
      "..krwwwrk..",
      "..krwkwrk..",
      ".krwwkwwrk.",
      ".krwkkkwrk.",
      "krwwkkkwwrk",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, y: 0xffd878, r: 0xc84a3a, w: 0xe8dcc0 },
  },
  campfire: {
    rows: [
      ".....r.....",
      "....rr.....",
      "....rrr..r.",
      "..r.rorr.r.",
      "..rrroorrr.",
      ".rroooyorr.",
      ".rooyyyyor.",
      "..royyyor..",
      ".kkkyyykkk.",
      "kbbbkkkbbbk",
      "kkkbbbbbkkk",
      "..kkkkkkk..",
    ],
    palette: { k: OUTLINE, r: 0xd8432a, o: 0xf59a34, y: 0xffe28a, b: 0x8a5a34 },
  },
  anvil: {
    rows: [
      ".......kkk.",
      ".kkkkkkkok.",
      ".kookkkkok.",
      ".kkkk..kkk.",
      "kkkkkkkkkk.",
      "kgggggggggk",
      ".khhhhhhhk.",
      "..kkhhhkk..",
      "...khhhk...",
      "..kgggggk..",
      "..kkkkkkk..",
    ],
    palette: { ...STONE, o: 0xd8862e },
  },
  trophy: {
    rows: [
      "..kkkkkkk..",
      "kkkyywyykkk",
      "kykyywyykyk",
      "kykyywyykyk",
      ".kkyywyykk.",
      "..kyyyyok..",
      "...kyyok...",
      "....kok....",
      "....kyk....",
      "...kyyyk...",
      "..kkkkkkk..",
    ],
    palette: { k: OUTLINE, y: 0xf2c84a, w: 0xfff0b8, o: 0xb8801e },
  },
  key: {
    rows: [
      "..kkkk.......",
      ".kyyyyk......",
      "kyykkyykkkkkk",
      "kyk..kyyyyyyk",
      "kyykkyykkykyk",
      ".kyyyyk.kykyk",
      "..kkkk..kkkkk",
    ],
    palette: { k: OUTLINE, y: 0xf2c84a },
  },
  /** 通天塔, on the pointer toward it as well. */
  tower: {
    rows: [
      "....aa....",
      "...abba...",
      "..abbbba..",
      "..gggggg..",
      "...scss...",
      "...scss...",
      "..gggggg..",
      "..sscsss..",
      "..sslsss..",
      "..sllsss..",
      ".sssllsss.",
      "kkkkkkkkkk",
    ],
    palette: { a: 0x8f78e0, b: 0x5f49a8, g: 0xe2b04a, s: 0xcfc6e0, c: 0xa89fc0, l: 0xbfe4ff, k: 0x6d6584 },
  },
  /** 每日挑戰. */
  calendar: {
    rows: [
      ".kk.....kk.",
      "kkkkkkkkkkk",
      "krrrrrrrrrk",
      "krrrrrrrrrk",
      "kkkkkkkkkkk",
      "kwwwwwwwwwk",
      "kwgwgwgwgwk",
      "kwwwwwwwwwk",
      "kwgwgwrwwwk",
      "kwwwwwwwwwk",
      "kkkkkkkkkkk",
    ],
    palette: { k: OUTLINE, r: 0xd83a3a, w: 0xf0ead8, g: 0x9a94a4 },
  },
  eye: {
    rows: [
      "....kkkkk....",
      "..kkwwwwwkk..",
      ".kwwwbbbwwwk.",
      "kwwwbddhbwwwk",
      "kwwwbdddbwwwk",
      "kwwwbdddbwwwk",
      ".kwwwbbbwwwk.",
      "..kkwwwwwkk..",
      "....kkkkk....",
    ],
    palette: { k: OUTLINE, w: 0xf0ead8, b: 0x4a9ae0, d: 0x16324a, h: 0xffffff },
  },
  moon: {
    rows: [
      "....kkkk...",
      "..kkyyyk...",
      ".kyyykk..k.",
      ".kyyk...kwk",
      "kyyyk....k.",
      "kyyyk......",
      "kyyyyk....k",
      ".kyyyykkkyk",
      ".kdyyyyyydk",
      "..kkdddddk.",
      "....kkkkk..",
    ],
    palette: { k: OUTLINE, y: 0xf6e6a0, d: 0xc8a860, w: 0xffffff },
  },
  /** Stands in for a portrait whose model is still on the way. */
  figure: {
    rows: [
      "............",
      "....ffff....",
      "...ffffff...",
      "...ffffff...",
      "...ffffff...",
      "....ffff....",
      "...ffffff...",
      ".ffffffffff.",
      "ffffffffffff",
      "ffffffffffff",
      "ffffffffffff",
      "ffffffffffff",
    ],
    palette: { f: OUTLINE },
  },
  /** An entry of the codex not met yet. */
  pad: {
    rows: [
      "..kkkkkkkk..",
      ".kggggggggk.",
      "kggwggggrggk",
      "kgwwwggbgygk",
      "kggwggggcggk",
      "kggggggggggk",
      "kggkkkkkkggk",
      "kgk......kgk",
      ".k........k.",
    ],
    palette: {
      k: OUTLINE,
      g: 0x8a86a0,
      w: 0xf0ead8,
      r: 0xffc048,
      b: 0x62a8f0,
      y: 0xf07a50,
      c: 0x7ad86a,
    },
  },
  // A scroll laid open, with a mountain and the sun on it.
  painting: {
    rows: [
      "ww........ww",
      "rwkkkkkkkkwr",
      "rwppppppppwr",
      "rwpspppmppwr",
      "rwppppmmmpwr",
      "rwpmpmmmmmwr",
      "rwmmmmmmmmwr",
      "rwppppppppwr",
      "rwkkkkkkkkwr",
      "ww........ww",
    ],
    palette: { k: OUTLINE, r: 0x8a4a26, w: 0xe8d8b0, p: 0xf2e4bc, s: 0xc83a28, m: 0x4a5a78 },
  },
  // An arrow into a tray: keep it here.
  install: {
    rows: [
      "...kkkk...",
      "...kwwk...",
      "...kwwk...",
      ".kkkwwkkk.",
      ".kwwwwwwk.",
      "..kwwwwk..",
      "kkkkwwkkkk",
      "ktkkkkkktk",
      "kttttttttk",
      "kkkkkkkkkk",
    ],
    palette: { k: OUTLINE, w: 0x9fe07a, t: 0xc8a060 },
  },
  unknown: {
    rows: [
      "..kkkkk..",
      ".kgggggk.",
      "kggkkkggk",
      "kggk.kggk",
      ".kk..kggk",
      "....kggk.",
      "...kggk..",
      "...kggk..",
      "...kkkk..",
      "...kggk..",
      "...kkkk..",
    ],
    palette: { k: OUTLINE, g: 0xb0a8bc },
  },
} as const satisfies Record<string, PixelArt>;

/** The same drawing in other colours. */
export function recoloured(art: PixelArt, palette: Readonly<Record<string, number>>): PixelArt {
  return { rows: art.rows, palette: { ...art.palette, ...palette } };
}

/** The colour a drawing has most of, the outline and white aside: what stands behind it is tinted so. */
export function mainColour({ rows, palette }: PixelArt): number {
  const seen = new Map<number, number>();
  for (const cell of rows.join("")) {
    const colour = palette[cell];
    if (colour === undefined) continue;
    const [r, g, b] = [colour >> 16, (colour >> 8) & 255, colour & 255];
    // Greys say nothing: they count only when there is nothing else.
    const weight = Math.max(r, g, b) - Math.min(r, g, b) > 40 ? 1 : 0.01;
    if (Math.max(r, g, b) > 60) seen.set(colour, (seen.get(colour) ?? 0) + weight);
  }
  return [...seen].toSorted((a, b) => b[1] - a[1])[0]?.[0] ?? 0x8a8494;
}

/** The ranks above the fifth (黑旗). */
export const BLACK_FLAG = recoloured(MENU_ICONS.flag, { r: 0x5a4c70, y: 0xff8a5a });

/** Over an elite's guards (黑旗): theirs, not the hero's, so dark iron with a red device. */
export const GUARD_SHIELD = recoloured(HUD_ICONS.wall, { b: 0x565c70, y: 0xe06a4a });
