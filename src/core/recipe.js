// Reads what a chatbot wrote and turns it into a clean recipe, or a list of things to fix.
import { LETTERS } from "./font.js";
import { svgPath } from "./geom.js";
import { STICKS, COINS } from "./physics.js";
export class RecipeError extends Error { constructor(problems) { super(problems.join("\n")); this.problems = problems; } }
export const ART = ["circle", "oval", "box", "blob", "line", "text", "rings", "wheel"];
export const LIMITS = { points: 160, holes: 6, art: 60, size: [40, 170] };
const PALETTE = ["#e8432e", "#ffd166", "#1f8a70"];

// Every whole { ... } in the text, newest first: a copied chat starts with the request, and the example in it is not the answer.
// Small ones are left out, because an AI may quote a piece of its recipe afterwards. An object that never ends means the answer was cut off.
function objects(text) {
  const all = []; let start = -1, depth = 0, quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === "\\") i++; else if (c === '"') quoted = false; continue; }
    if (depth && c === '"') quoted = true;
    else if (c === "{") { if (depth || /^\{\s*["\u201c\u201d]/.test(text.slice(i, i + 80))) { if (!depth++) start = i; } }
    else if (c === "}" && depth && !--depth) all.push(text.slice(start, i + 1));
  }
  const keys = (t) => { try { return Object.keys(JSON.parse(t)); } catch { return []; } }, most = all.reduce((a, t) => (t.length > a.length ? t : a), ""), like = keys(most);
  // An answer that was cut off hides the ones after it, so look for a later recipe that is whole.
  if (depth && like.length) for (let at = text.lastIndexOf("{"), tries = 0; at > start && tries < 400; at = text.lastIndexOf("{", at - 1), tries++) {
    for (let end = text.lastIndexOf("}"), k = 0; end > at && k < 6; end = text.lastIndexOf("}", end - 1), k++) { const t = text.slice(at, end + 1); if (keys(t).filter((k) => like.includes(k)).length > 2) return { whole: [t], cut: false }; }
  }
  return { whole: all.filter((t) => t.length > most.length * 0.3 || keys(t).filter((k) => like.includes(k)).length > 2).reverse(), cut: depth > 0 && all.length > 0 && text.length - start > 40 };
}
function readJson(input) {
  if (input && typeof input === "object") return input;
  const text = String(input ?? "");
  if (text.length > 200000) throw new RecipeError(["That is far too long to be a spinning top."]);
  const { whole, cut } = objects(text), tries = [text, ...(cut ? [] : [...whole, ...[...text.matchAll(/```[a-z]*\s*([\s\S]*?)```/gi)].map((m) => m[1]).reverse(), text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)])];
  for (const t of tries) for (const fix of [(x) => x, (x) => x.replace(/[\u201c\u201d]/g, '"').replace(/,(\s*[}\]])/g, "$1")]) {
    try { const v = JSON.parse(fix(t.trim())); if (v && typeof v === "object") return v; } catch { /* try the next one */ }
  }
  throw new RecipeError([/\{\s*["\u201c\u201d]/.test(text) ? "The answer is cut off or has a typing mistake in it. Ask your AI to send the whole recipe again as one JSON code block." : "There is no spinning top in this text. If your AI asked you something, answer it there first. Then copy its whole answer, with the part between { and }."]);
}
const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v).replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, " ").trim().slice(0, max) : "");

export function parseRecipe(input) {
  const raw = readJson(input), problems = [], obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null), none = (v) => v === undefined || v === null;
  const num = (v, what, min, max, usual) => {
    if (none(v)) { if (usual === undefined) problems.push(`${what} is missing.`); return usual ?? min; }
    const n = typeof v === "object" || v === "" || typeof v === "boolean" ? NaN : Number(v);
    if (!Number.isFinite(n) || n < min || n > max) { problems.push(`${what} should be a number from ${min} to ${max}.`); return usual ?? min; }
    return Number(n.toPrecision(7));
  };
  const color = (v, what, usual) => { if (none(v)) return usual; if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase(); if (typeof v === "string" && /^#[0-9a-f]{3}$/i.test(v)) return `#${[...v.slice(1)].map((c) => c + c).join("")}`.toLowerCase(); problems.push(`${what} should look like "#e09f3e".`); return usual; };
  const one = (v, what, all, usual) => { if (none(v)) return usual; const t = text(v, 30).toLowerCase(); if (all.includes(t)) return t; problems.push(`${what} should be one of: ${all.join(", ")}.`); return usual; };
  const spot = (v, what) => { if (!Array.isArray(v) || v.length < 2) { problems.push(`${what} should be [x, y].`); return [0, 0]; } return [num(v[0], what, -1e5, 1e5), num(v[1], what, -1e5, 1e5)]; };
  const place = (v, what) => (v === "balance" ? v : spot(v, what));
  // A list of points, or the text of an SVG path. A point may carry the word "corner".
  const line = (v, what, min) => {
    if (typeof v === "string") { const r = svgPath(v.trim()); if (typeof r === "string") { problems.push(`${what} ${r}`); return []; } if (!r.length || r[0].points.length < min) { problems.push(`${what} is too short.`); return []; } if (r.length > 1) problems.push(`${what} should be one single line, with one M. Put holes in "holes".`); return v.trim(); }
    if (!Array.isArray(v) || v.length < min) { problems.push(`${what} should be a list of at least ${min} points like [10, 20], or an SVG path.`); return []; }
    if (v.length > LIMITS.points) { problems.push(`${what} can have at most ${LIMITS.points} points. The line between them is curved, so far fewer are enough.`); return []; }
    const bad = problems.length, out = []; for (const [i, p] of v.entries()) { const q = spot(p, `${what}, point ${i + 1},`); if (problems.length > bad) break; if (out.length && out.at(-1)[0] === q[0] && out.at(-1)[1] === q[1]) continue; out.push(p.length > 2 && text(p[2], 10).toLowerCase() === "corner" ? [...q, "corner"] : q); }
    return out;
  };
  const many = (key, most) => { const l = raw[key] ?? []; if (!Array.isArray(l)) { problems.push(`"${key}" should be a list.`); return []; } if (l.length > most) problems.push(`"${key}" can hold at most ${most}.`); return l.slice(0, most); };

  const recipe = { name: text(raw.name, 40) || "A spinning thing", line: text(raw.line, 120), outline: none(raw.outline) ? (problems.push('The recipe needs an "outline": the points around the edge of the shape, such as [[0, 0], [60, 0], [30, 50]].'), []) : line(raw.outline, '"outline"', raw.mirror === true ? 2 : 3) };
  recipe.mirror = raw.mirror === true && Array.isArray(recipe.outline);
  recipe.size = num(raw.size, '"size", in millimetres,', ...LIMITS.size, 100);
  recipe.color = color(raw.color, '"color"', "#ffd9a0");
  recipe.holes = many("holes", LIMITS.holes).map((h, i) => { const o = obj(h), w = `Hole ${i + 1}`; return o && !none(o.r) ? { at: spot(o.at, `${w}: "at"`), r: num(o.r, `${w}: "r"`, 0.01, 1e5) } : { outline: line(o ? o.outline : h, w, 3) }; });
  recipe.art = many("art", LIMITS.art).map((a, i) => {
    const o = obj(a); if (!o) { problems.push(`Art ${i + 1} should look like { "shape": "circle", "at": [10, 10], "r": 3, "color": "#1d1d1d" }.`); return null; }
    const shape = one(o.shape, `Art ${i + 1}: "shape"`, ART, null), w = `Art ${i + 1} (${shape ?? "?"})`; if (!shape) { if (none(o.shape)) problems.push(`Art ${i + 1} needs a "shape": ${ART.join(", ")}.`); return null; }
    const p = { shape }, c = () => { p.color = color(o.color, `${w}: "color"`, "#2a2230"); }, big = (key, usual) => num(o[key], `${w}: "${key}"`, 0.01, 1e5, usual), size = () => { if (!Array.isArray(o.size) || o.size.length < 2) { problems.push(`${w}: "size" should be [width, height].`); return [1, 1]; } return o.size.slice(0, 2).map((v) => num(v, `${w}: "size"`, 0.01, 1e5)); };
    if (shape === "circle") { p.at = place(o.at, `${w}: "at"`); p.r = big("r"); c(); }
    if (shape === "oval" || shape === "box") { p.at = place(o.at, `${w}: "at"`); p.size = size(); p.turn = num(o.turn, `${w}: "turn"`, -360, 360, 0); c(); }
    if (shape === "blob") { p.points = line(o.points, `${w}: "points"`, 3); c(); }
    if (shape === "line") { p.points = line(o.points, `${w}: "points"`, 2); p.width = big("width"); c(); }
    if (shape === "text") { p.at = place(o.at, `${w}: "at"`); p.height = big("height"); p.turn = num(o.turn, `${w}: "turn"`, -360, 360, 0); p.text = [...text(o.text, 60).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")].filter((l) => l === " " || LETTERS.includes(l)).join("").trim().slice(0, 16); if (!p.text) problems.push(`${w}: "text" needs at least one letter from A to Z.`); c(); }
    if (shape === "rings" || shape === "wheel") {
      p.r = big("r"); p.inner = num(o.inner, `${w}: "inner"`, 0, 1e5, 0); if (p.inner >= p.r) problems.push(`${w}: "inner" should be smaller than "r".`);
      const l = o.colors; if (!none(l) && (!Array.isArray(l) || !l.length || l.length > 12)) problems.push(`${w}: "colors" should be a list of 1 to 12 colors.`);
      p.colors = (Array.isArray(l) && l.length ? l.slice(0, 12) : PALETTE).map((v) => color(v, `${w}: "colors"`, "#2a2230"));
      if (shape === "wheel") p.slices = Math.round(num(o.slices, `${w}: "slices"`, 1, 48, p.colors.length * Math.max(1, Math.round(6 / p.colors.length))));
    }
    return p;
  }).filter(Boolean);
  recipe.stick = one(raw.stick, '"stick"', Object.keys(STICKS), "pencil");
  recipe.layers = Math.round(num(raw.layers, '"layers"', 1, 4, 2));
  recipe.card = num(raw.card, '"card", in grams per square metre,', 100, 900, 300);
  if (!none(raw.stick_length)) recipe.stick_length = num(raw.stick_length, '"stick_length", in millimetres,', 40, 190, 80);
  if (!none(raw.height)) recipe.height = num(raw.height, '"height", in millimetres,', 8, 60, 25);
  if (!none(raw.coin) && raw.coin !== false) recipe.coin = one(raw.coin, '"coin"', Object.keys(COINS), null);
  if (!recipe.coin) delete recipe.coin;
  if (problems.length) throw new RecipeError(problems.slice(0, 12));
  return recipe;
}
