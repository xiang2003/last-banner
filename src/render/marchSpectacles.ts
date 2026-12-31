import type { MarchCue } from "../game/march/marchCues";
import type { Spectacle } from "./spectacles";
import { MARK } from "./vfx/Marks";
import { TONES } from "./vfx/palette";
import { SPARK, sparkLook } from "./vfx/Sparks";

/** The moments of 遠征 on the field; spread into SPECTACLES. The map itself is ui/MarchMap's. */

const DUST = sparkLook({
  shape: SPARK.puff,
  color: 0xd8c4a0,
  endColor: 0x8a7658,
  life: 0.7,
  size: 0.3,
  endSize: 0.7,
  drag: 2.4,
  solid: true,
});
const EMBER = sparkLook({ color: 0xffe0a0, endColor: TONES.fire.base, life: 1.1, size: 0.2, gravity: -2 });

export const MARCH_SPECTACLES: Record<MarchCue, Spectacle> = {
  marchHorn: {
    play(fx, x, z) {
      // The call goes out over the field, and whoever it passes falls.
      for (let k = 0; k < 3; k++)
        fx.mark(MARK.shock, x, z, 11, 1, TONES.holy, {
          from: 0.05,
          param: 0.05,
          alpha: 0.5 - k * 0.12,
          delay: k * 0.24,
        });
    },
  },
  marchArrive: {
    play(fx, x, z) {
      fx.mark(MARK.shock, x, z, 3.2, 0.5, TONES.earth, { from: 0.2, param: 0.12, alpha: 0.6 });
      fx.rim(DUST, 22, x, z, 1, 2.6, 1.2);
    },
  },
  marchCamp: {
    play(fx, x, z) {
      fx.rise(EMBER, 18, x, z, 1.4, 1.8, 0.7, true);
    },
  },
  fateMeet: {
    play(fx, x, z) {
      fx.rim(DUST, 12, x, z, 0.8, 1.8, 1);
    },
  },
  fateDone: {
    play(fx, x, z) {
      fx.rise(EMBER, 14, x, z, 1.1, 1.8, 0.7, true);
    },
  },
  fateDue: {
    play(fx, x, z) {
      // A bell nobody rang: two thin rings, and sparks that rise with them.
      for (let k = 0; k < 2; k++)
        fx.mark(MARK.shock, x, z, 5, 1.1, TONES.wind, {
          from: 0.1,
          param: 0.06,
          alpha: 0.45 - k * 0.15,
          delay: k * 0.3,
        });
      fx.rise(EMBER, 16, x, z, 1.6, 2, 0.8, true);
    },
  },
};
