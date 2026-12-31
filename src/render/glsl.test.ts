import { expect, it } from "vitest";

/** Functions GLSL ES 3.0 has already: a shader that writes its own of the same name is not compiled. */
const BUILT_IN = new Set(
  (
    "radians degrees sin cos tan asin acos atan sinh cosh tanh asinh acosh atanh pow exp log exp2 log2 sqrt " +
    "inversesqrt abs sign floor trunc round roundEven ceil fract mod modf min max clamp mix step smoothstep " +
    "isnan isinf length distance dot cross normalize faceforward reflect refract matrixCompMult outerProduct " +
    "transpose determinant inverse lessThan greaterThan equal notEqual any all not texture dFdx dFdy fwidth"
  ).split(" "),
);
const FUNCTION = /\b(?:float|int|bool|void|[iu]?vec[234]|mat[234]) (\w+)\([^)]*\) \{/g;

it("no shader writes a function of its own under a name GLSL has already", () => {
  const sources = import.meta.glob<string>("../**/*.ts", { query: "?raw", import: "default", eager: true });
  const named = Object.entries(sources).flatMap(([path, code]) =>
    [...code.matchAll(FUNCTION)].map(([, name]) => ({ path, name })),
  );
  expect(named.length).toBeGreaterThan(10);
  expect(named.filter(({ name }) => BUILT_IN.has(name))).toEqual([]);
});
