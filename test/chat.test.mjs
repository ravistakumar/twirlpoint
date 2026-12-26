import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { parseRecipe } from "../src/core/recipe.js";
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), first = read("examples/banana.json"), second = read("examples/cat.json"), request = `Make me one. An example:\n${first}\nNow yours.`;
test("a whole copied chat opens the answer, not the example in the request", () => {
  const want = parseRecipe(second); assert.notDeepEqual(want, parseRecipe(first));
  for (const reply of [second, "```json\n" + second + "\n```", `${second}\nI like the "name" part { it is good }. Change it with {"name": "Bob"}!`]) assert.deepEqual(parseRecipe(`${request}\nHere you go:\n${reply}`), want);
});
test("a chat whose answer was cut off never opens the example", () => { assert.throws(() => parseRecipe(`${request}\nHere you go:\n${second.slice(0, second.length / 2)}`), /cut off/); });
test("a good answer after a cut-off one is found", () => { assert.deepEqual(parseRecipe(`${request}\nHere you go:\n${second.slice(0, second.length / 2)}\n\nPlease fix that.\n\n${second}\nThere!`), parseRecipe(second)); });
test("ordinary chat with a bracket in it is not called a broken recipe", () => { assert.throws(() => parseRecipe("I can make {it} funny. Shall I?"), (e) => !/cut off/.test(e.message)); });
