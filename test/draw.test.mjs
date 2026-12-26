import { test } from "node:test";
import assert from "node:assert/strict";
import { fromDrawing } from "../src/core/draw.js";
import { parseRecipe } from "../src/core/recipe.js";
import { judge } from "../src/core/report.js";

const turn = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * 2 * Math.PI)), check = (line) => judge(parseRecipe(fromDrawing(line)));
test("shapes drawn by hand become tops that can be cut out", () => {
  const drawings = {
    round: turn(80, (a) => [200 + 90 * Math.cos(a), 300 + 80 * Math.sin(a)]),
    star: turn(100, (a) => { const r = 60 + 40 * Math.cos(5 * a); return [r * Math.cos(a), r * Math.sin(a)]; }),
    eight: turn(100, (a) => [100 * Math.sin(a), 60 * Math.sin(2 * a)]),
    unfinished: turn(80, (a) => [90 * Math.cos(a * 0.8), 90 * Math.sin(a * 0.8)]),
    scribble: turn(200, (a) => [80 * Math.sin(3 * a), 80 * Math.sin(4 * a + 0.5)]),
  };
  for (const [k, line] of Object.entries(drawings)) { const r = check(line); assert.ok(r.top, `${k}: ${r.problems}`); assert.ok(!r.problems.some((p) => /crosses|thin neck/.test(p)), `${k}: ${r.problems}`); }
});
test("a wobbly hand never makes an outline that crosses itself or breaks", () => {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 40; k++) { const w = [rnd() * 40, rnd() * 40, rnd() * 25], line = turn(90, (a) => { const r = 70 + w[0] * Math.sin(2 * a + k) + w[1] * Math.sin(3 * a) + w[2] * Math.sin(7 * a); return [r * Math.cos(a) + rnd() * 6, r * Math.sin(a) + rnd() * 6]; }), r = check(line); assert.ok(!r.problems.some((p) => /crosses|thin neck/.test(p)), `${k}: ${r.problems}`); }
});
test("a tap or nonsense is no drawing", () => {
  for (const bad of [null, [], [[1, 1]], Array(20).fill([5, 5]), Array(20).fill(["a", 2]), Array(20).fill([NaN, 1])]) assert.equal(fromDrawing(bad), null);
});
