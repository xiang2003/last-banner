import { HUD_ICONS, type HudIconId } from "../content/icons";
import { artImage } from "./art";

/** One of the HUD's own icons as an image; the words it stands for go into `alt`. */
export function hudIcon(id: HudIconId, className: string, alt = ""): HTMLImageElement {
  return artImage(HUD_ICONS[id], className, alt);
}
