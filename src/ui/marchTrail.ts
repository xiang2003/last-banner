import { STOPS } from "../content/march";
import { stopArt } from "../content/marchIcons";
import type { Stop } from "../game/march/Route";
import { artImage } from "./art";
import { el } from "./dom";

/** The stops a march came to, in a row; `fell`: the last of them is where it ended. */
export function marchTrail(row: HTMLElement, path: readonly Stop[], fell: boolean): void {
  row.replaceChildren();
  path.forEach((stop, k) => {
    const mark = el(row, "span", `trail-stop is-${stop.kind}`);
    mark.title = `${stop.name}・${STOPS[stop.kind].name}`;
    mark.classList.toggle("fell", fell && k === path.length - 1);
    const art = stopArt(stop);
    mark.append(artImage(art, "march-icon"));
    mark.style.setProperty("--dots", String(art.rows[0].length));
  });
}
