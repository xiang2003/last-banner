import type { PixelArt } from "./icons";

const OUTLINE = 0x140d08;

/** 戰書: a folded letter under a wax seal. */
export const LETTER_ICON: PixelArt = {
  rows: [
    "kkkkkkkkkkkkkkk",
    "kpppppppppppppk",
    "kdpppppppppppdk",
    "kpdpppppppppdpk",
    "kppdppprpppdppk",
    "kpppdprrrpdpppk",
    "kppppprhrpppppk",
    "kpppppprpppppfk",
    "kppppppppppppfk",
    "kfffffffffffffk",
    "kkkkkkkkkkkkkkk",
  ],
  palette: { k: OUTLINE, p: 0xf2e2b8, d: 0xb89a64, f: 0xd8c290, r: 0xc2403a, h: 0xf0887a },
};

/** Two sheets: what the clipboard gets. */
export const COPY_ICON: PixelArt = {
  rows: [
    "kkkkkkkk...",
    "kwwwwwwk...",
    "kwiiiiwkkkk",
    "kwwwwkkkkkk",
    "kwiiikwwwwk",
    "kwwwwkwiiwk",
    "kwiiikwwwwk",
    "kwwwwkwiiwk",
    "kkkkkkwwwwk",
    "....kwwiiwk",
    "....kwwwwwk",
    "....kkkkkkk",
  ],
  palette: { k: OUTLINE, w: 0xd8d2c4, i: 0x8a8474 },
};
