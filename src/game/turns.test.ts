import { describe, expect, it } from "vitest";
import { AFFIX_WEAPONS, bonusOf, TURN_RULES, TURNS, type Affix, type TurnId } from "../content/affixes";
import { formsOf } from "../content/evolutions";
import { FUSION_IDS, fusionDef } from "../content/fusions";
import { makeSwarm } from "../test-support/fixtures";
import { seededRng } from "../util/rng";
import { HonedSkill } from "./HonedSkill";
import { castOf, type TurnContext } from "./turns";
import { formed } from "./weapons/formed";

type Skill = Parameters<typeof formed>[0];

const DT = 1 / 30;
const CROWD = 70;

const linesOn = (affix: Affix) => bonusOf([{ affixes: [affix] }]).skills.get("whirl")!;
const turned = (id: TurnId) => linesOn({ kind: "turn", id, weapon: "whirl" });

/** What `skill` takes in some seconds from a wide crowd that stands still, the hero running in a circle. */
function dealt(skill: Skill, turn: TurnId | null): number {
  const { swarm, time } = makeSwarm({ capacity: 100 });
  let sum = 0;
  swarm.source = "skill";
  swarm.onDamage = (_kind, _id, amount) => (sum += amount);
  const crowd = Array.from({ length: CROWD }, (_, k) => {
    const r = 0.8 + 7 * Math.sqrt(k / CROWD);
    const [x, z] = [Math.cos(k * 2.399963) * r, Math.sin(k * 2.399963) * r];
    return { i: swarm.spawnAt(x, z, 1e7), x, z };
  });
  const ctx: TurnContext = {
    swarm,
    heroX: 0,
    heroZ: 0,
    now: 0,
    areaMul: 1,
    cooldownMul: 0.8,
    commonHp: 60,
    rng: seededRng(4),
  };
  const w = formed(skill);
  w.level = 5;
  const hands = { swarm, time, champion: () => ({ x: 1, z: 1 }) };
  const honed = turn && new HonedSkill(turned(turn), skill.fusion, hands);
  if (honed) honed.match([w], ctx);
  for (let t = 0; t < 12; t += DT) {
    ctx.now = time.value += DT;
    ctx.heroX = Math.cos(t) * 2;
    ctx.heroZ = Math.sin(t) * 2;
    swarm.update(DT, ctx.heroX, ctx.heroZ, 0.4, 0.5);
    if (honed) honed.wield(w, DT, ctx);
    else w.update(DT, ctx);
    for (const { i, x, z } of crowd) {
      swarm.x[i] = x;
      swarm.z[i] = z;
      swarm["vx"][i] = swarm["vz"][i] = 0;
    }
  }
  return sum;
}

/** From, to: what a turn makes of a skill's damage. (A trail has no soldier to follow: 軍魂 is worth less.) */
const about = (gain: number, low = 0.75, high = 1.35) => [1 + gain * low, 1 + gain * high] as const;

describe("質變 on every skill there is", () => {
  const skills: Skill[] = [
    ...AFFIX_WEAPONS.flatMap((id) => [{ id }, ...formsOf(id).map((form) => ({ id, form }))]),
    ...FUSION_IDS.map((fusion) => ({ id: fusionDef(fusion).needs.weapons[0], fusion })),
  ];
  const plain = new Map(skills.map((skill) => [skill, dealt(skill, null)]));
  const { storm, blaze, legion, volley } = TURN_RULES;
  const FAIR = {
    storm: about(storm.share),
    blaze: about(blaze.share, 0.55),
    legion: about(legion.power, 0.05, 2),
    volley: about(volley.casts * volley.power - 1, 0.55),
    // (Its width counts for more where the crowd is wide.)
    giant: [1.05, 2.5],
  } as const;

  it.each(Object.entries(FAIR))("%s is worth its share, in whatever form", (id, [from, to]) => {
    const turn = id as TurnId;
    const { not } = TURNS[turn] as { not?: readonly string[] };
    const odd = skills
      .filter((skill) => !not?.includes(skill.id))
      .map((skill) => ({
        form: skill.fusion ?? skill.form ?? skill.id,
        worth: dealt(skill, turn) / plain.get(skill)!,
      }))
      .filter(({ worth }) => !(worth > from && worth < to));
    expect(odd).toEqual([]);
  });

  it("the same turn on two pieces counts twice", () => {
    const [once, twice] = [1, 2].map((n) => {
      const lines = turned("volley");
      return { ...lines, turns: new Map([["volley", n]] as const) };
    });
    expect([castOf(once).casts, castOf(twice).casts]).toEqual([3, 5]);
    const inAll = (lines: typeof once) => castOf(lines).casts * castOf(lines).damage;
    const gain = volley.casts * volley.power - 1;
    expect(inAll(once)).toBeCloseTo(1 + gain);
    expect(inAll(twice)).toBeCloseTo(1 + 2 * gain);
    // Where nothing can be repeated, it is all in the one blow.
    expect(castOf(once, true).casts).toBe(1);
    expect(castOf(once, true).damage).toBeCloseTo(1 + gain);
  });
});
