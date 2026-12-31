import { STOPS } from "../content/march";
import { sceneDef, type SceneId } from "../content/fates";
import { SCENE_ICONS } from "../content/fateIcons";
import { stopArt } from "../content/marchIcons";
import type { Stop } from "../game/march/Route";
import { artImage } from "./art";
import { el } from "./dom";

/** What one did about whom one met, in words ("scene/choice"). */
export function wayText(way: string): string {
  const [scene, choice] = way.split("/") as [SceneId, string];
  const { name, choices } = sceneDef(scene);
  return `${name}：${choices.find((c) => c.id === choice)!.name}`;
}

/**
 * The stops a march came to, in a row; `fell`: the last of them is where it ended; `ways`: what was done
 * about whom one met, by the stop's place on the path.
 */
export function marchTrail(
  row: HTMLElement,
  path: readonly Stop[],
  fell: boolean,
  ways: ReadonlyMap<number, string>,
): void {
  row.replaceChildren();
  path.forEach((stop, k) => {
    const mark = el(row, "span", `trail-stop is-${stop.kind}`);
    const way = ways.get(k);
    mark.title = `${stop.name}・${way ? wayText(way) : STOPS[stop.kind].name}`;
    mark.classList.toggle("fell", fell && k === path.length - 1);
    const art = stop.scene ? SCENE_ICONS[stop.scene] : stopArt(stop);
    mark.append(artImage(art, "march-icon"));
    mark.style.setProperty("--dots", String(art.rows[0].length));
  });
}
