import { HUD_ICONS, type HudIconId } from "../content/icons";
import { drawPixelArt } from "../render/markers";

const urls = new Map<HudIconId, string>();

/** One of the HUD's own icons as an image; the words it stands for go into `alt`. */
export function hudIcon(id: HudIconId, className: string, alt = ""): HTMLImageElement {
  let url = urls.get(id);
  if (!url) urls.set(id, (url = drawPixelArt(HUD_ICONS[id]).toDataURL()));
  const img = document.createElement("img");
  img.className = className;
  img.src = url;
  img.alt = alt;
  img.draggable = false;
  return img;
}
