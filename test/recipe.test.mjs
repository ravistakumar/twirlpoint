import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parseRecipe, RecipeError, ART } from "../src/core/recipe.js";
import { chatPrompt, changePrompt, fixPrompt, EXAMPLE } from "../src/core/prompt.js";
import { judge, brief } from "../src/core/report.js";
import { measure, decorate, faceSvg } from "../src/core/shape.js";
import { sheets, plan } from "../src/web/sheet.js";

const square = [[0, 0, "corner"], [100, 0, "corner"], [100, 100, "corner"], [0, 100, "corner"]], good = { name: "Square", outline: square };
const check = (r) => judge(parseRecipe(r));

test("finds the recipe inside a chatty answer", () => {
  assert.equal(parseRecipe(`Sure! Here it is:\n\`\`\`json\n${EXAMPLE}\n\`\`\`\nEnjoy!`).name, "Dizzysaurus"); assert.ok(check(EXAMPLE).works);
});
test("reading a recipe twice changes nothing", () => { for (const f of fs.readdirSync(new URL("../examples", import.meta.url))) { const r = parseRecipe(fs.readFileSync(new URL(`../examples/${f}`, import.meta.url), "utf8")); assert.deepEqual(parseRecipe(JSON.parse(JSON.stringify(r))), r); } });
test("a square balances in its middle, drawn as points, as a path or as half of it", () => {
  for (const r of [good, { outline: "M0 0H100V100H0Z" }, { mirror: true, outline: [[0, 0], [50, 0, "corner"], [50, 100, "corner"], [0, 100]] }]) { const j = check(r); assert.ok(j.works, j.problems.join()); assert.ok(Math.hypot(j.at[0] - 50, j.at[1] - 50) < 1e-6); assert.equal(Math.round(j.shape.wide), 100); }
});
test("every piece of art in the guide can be drawn", () => {
  for (const shape of ART) { const r = parseRecipe({ ...good, art: [{ shape, at: [50, 50], r: 10, size: [10, 5], points: [[10, 10], [40, 10], [40, 40]], width: 2, height: 8, text: "Hé!" }] }), s = measure(r), a = decorate(r, s, [50, 50]); assert.ok(a.length, shape); assert.doesNotMatch(faceSvg(r, s, a), /NaN|undefined/); }
});
test("mistakes are explained, never crash", () => {
  for (const bad of ["", "hello", "{", '{"outline":', null, undefined, 7, [], {}, { outline: [] }, { outline: "x" }, { outline: "M0 0 L" }, { outline: [null, 1, 2] }, { ...good, art: [null] }, { ...good, art: [{ shape: "gun" }] }, { ...good, art: Array(61).fill({ shape: "circle", at: [0, 0], r: 1 }) }, { outline: Array(9999).fill([1, 2]) }, { ...good, size: 1e9 }, { ...good, size: "big" }, { ...good, stick: "spear" }, { ...good, coin: "bitcoin" }, { ...good, color: "red;}" }, { outline: `M0 0${"L1 1".repeat(1600)}` }, { ...good, holes: [{}] }]) {
    assert.throws(() => parseRecipe(bad), (e) => e instanceof RecipeError && e.problems.length > 0 && e.problems.every((p) => typeof p === "string" && p), JSON.stringify(bad)?.slice(0, 60));
  }
});
test("strange shapes get an explanation", () => {
  const says = (r, what) => { const j = check(r); assert.equal(j.works, false); assert.match(j.problems.join("\n"), what); assert.ok(brief(j)); };
  says({ outline: [[0, 0, "corner"], [80, 80, "corner"], [80, 0, "corner"], [0, 80, "corner"]] }, /crosses itself near \(40, 40\)/);
  says({ outline: [[5, 5], [5, 5], [5, 5], [6, 6]] }, /wider/); says({ outline: [[0, 0], [100, 0], [50, 0]] }, /wider/); says({ outline: [[7, 7], [7, 7], [7, 7]] }, /wider/);
  says({ ...good, holes: [{ at: [100, 50], r: 10 }] }, /not completely inside/); says({ ...good, holes: [{ at: [30, 30], r: 10 }, { at: [40, 30], r: 10 }] }, /touches hole 1/);
  says({ ...good, holes: [{ at: [50, 50], r: 20 }] }, /balance point is at \(50, 50\), and there is no card there/);
  says({ outline: [[0, 0, "corner"], [45, 0, "corner"], [45, 48, "corner"], [105, 48, "corner"], [105, 0, "corner"], [150, 0, "corner"], [150, 100, "corner"], [105, 100, "corner"], [105, 51, "corner"], [45, 51, "corner"], [45, 100, "corner"], [0, 100, "corner"]], stick: "toothpick" }, /thin neck/);
  says({ outline: [[0, 0, "corner"], [100, 0, "corner"], [100, 20, "corner"], [0, 20, "corner"]], size: 50, layers: 1, card: 100, stick: "pencil" }, /balance point|times a minute/);
});
test("wild input is quick, and ends in an answer", () => {
  let rand = 5; const r = () => (rand = (rand * 16807) % 2147483647) / 2147483647, t = Date.now();
  for (let i = 0; i < 150; i++) {
    const n = 3 + Math.floor(r() * 150), k = 10 ** (r() * 9 - 4), outline = Array.from({ length: n }, (_, j) => { const a = (j / n) * 2 * Math.PI, q = 0.3 + r(); return [k * q * Math.cos(a), k * q * Math.sin(a), ...(r() < 0.5 ? ["corner"] : [])]; });
    try { const j = check({ outline, stick: ["pencil", "toothpick", "skewer"][i % 3], coin: i % 2 ? "us penny" : undefined, size: 40 + r() * 130 }); assert.equal(j.works, !j.problems.length); if (j.works) assert.ok(j.at.every(Number.isFinite) && j.height > 0); } catch (e) { assert.ok(e instanceof RecipeError, e.stack); }
  }
  let deep = "["; deep = deep.repeat(5000); assert.throws(() => parseRecipe(`{"outline":${deep}`), RecipeError);
  assert.ok(Date.now() - t < 20000, `${Date.now() - t} ms`);
});
test("the printed sheet has true sizes, escapes text and mirrors the back", () => {
  const recipe = parseRecipe({ ...good, name: "<img src=x>", size: 80, coin: "us penny" }), report = judge(recipe), html = sheets(recipe, report, []);
  assert.doesNotMatch(html, /<img/); assert.match(html, /&lt;img src=x&gt;/); assert.match(html, /width="80.8mm"/); assert.match(html, /translate\(80 0\) scale\(-1 1\)/);
  assert.equal(plan({ wide: 90, high: 170 }), "beside"); assert.equal(plan({ wide: 170, high: 80 }), "above"); assert.equal(plan({ wide: 170, high: 170 }), "two");
});
test("the prompts carry the wish, the guide and the top", () => {
  assert.match(chatPrompt("a llama"), /a llama[^]*THE RECIPE[^]*Dizzysaurus/);
  assert.match(changePrompt("add a hat", parseRecipe(EXAMPLE)), /add a hat[^]*Dizzysaurus/);
  assert.match(fixPrompt(["the tail flops"], "{ broken"), /the tail flops[^]*\{ broken/);
});
