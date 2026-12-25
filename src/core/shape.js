// Turns a clean recipe into millimetres: the outline, the holes and the decoration.
import { smooth, svgPath, ellipse, box, loop } from "./geom.js";
import { strokes } from "./font.js";

const closed = (v) => (typeof v === "string" ? svgPath(v)[0].points : smooth(v));
const tidy = (p) => { const out = p.filter((q, i) => { const o = p[(i + p.length - 1) % p.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 1e-9; }); return out; };
function outline(recipe) {
  if (!recipe.mirror) return closed(recipe.outline);
  const p = recipe.outline, most = Math.max(...p.map((q) => Math.abs(q[0]))) * 1e-6, other = p.map(([x, ...r]) => [-x, ...r]).reverse().filter(([x]) => Math.abs(x) > most);
  return closed([...p, ...other]);
}
// Shape in millimetres with its top left corner at 0, 0. `scale` and `move` lead back to the recipe's own numbers.
export function measure(recipe) {
  const raw = tidy(outline(recipe)), b = box(raw), long = Math.max(b[2] - b[0], b[3] - b[1]), scale = recipe.size / (long || 1), to = ([x, y]) => [(x - b[0]) * scale, (y - b[1]) * scale];
  const holes = recipe.holes.map((h) => tidy(h.r ? ellipse(h.at, h.r, h.r) : closed(h.outline)).map(to));
  return { outer: raw.map(to), holes, scale, to, from: ([x, y]) => [x / scale + b[0], y / scale + b[1]], wide: (b[2] - b[0]) * scale, high: (b[3] - b[1]) * scale };
}
// The decoration as filled loops and lines, in millimetres. `balance` is where the stick goes.
export function decorate(recipe, shape, balance) {
  const k = shape.scale, out = [], at = (v) => (v === "balance" ? balance : shape.to(v)), rad = (d) => (d * Math.PI) / 180;
  const fill = (color, ...loops) => out.push({ color, loops: loops.map((l) => (loop(l).a < 0 ? [...l].reverse() : l)) });
  for (const a of recipe.art) {
    if (a.shape === "circle") fill(a.color, ellipse(at(a.at), a.r * k, a.r * k));
    if (a.shape === "oval") fill(a.color, ellipse(at(a.at), (a.size[0] * k) / 2, (a.size[1] * k) / 2, rad(a.turn)));
    if (a.shape === "box") { const [x, y] = at(a.at), c = Math.cos(rad(a.turn)), s = Math.sin(rad(a.turn)), w = (a.size[0] * k) / 2, h = (a.size[1] * k) / 2; fill(a.color, [[-w, -h], [w, -h], [w, h], [-w, h]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c])); }
    if (a.shape === "blob") fill(a.color, closed(a.points).map(shape.to));
    if (a.shape === "line") { const p = a.points, l = typeof p === "string" ? svgPath(p)[0] : { points: smooth(p, false), closed: false }; out.push({ color: a.color, line: (l.closed ? [...l.points, l.points[0]] : l.points).map(shape.to), width: a.width * k }); }
    if (a.shape === "text") {
      const h = a.height * k, w = h * 0.86 * [...a.text].reduce((n, c) => n + (c === " " ? 0.55 : 0.86), 0), [x, y] = at(a.at), c = Math.cos(rad(a.turn)), s = Math.sin(rad(a.turn)), put = (u, v) => [x + u * c + v * s, y + u * s - v * c];
      for (const t of strokes(a.text, w, h)) out.push({ color: a.color, line: [put(t.line[0], t.line[1]), put(t.line[2], t.line[3])], width: t.thick });
    }
    if (a.shape === "rings") a.colors.forEach((c, i) => fill(c, ellipse(balance, (a.r - ((a.r - a.inner) * i) / a.colors.length) * k, (a.r - ((a.r - a.inner) * i) / a.colors.length) * k)));
    if (a.shape === "wheel") for (let i = 0; i < a.slices; i++) { const n = Math.max(2, Math.ceil(72 / a.slices)), ring = (r, back) => Array.from({ length: n + 1 }, (_, j) => { const t = ((i + (back ? n - j : j) / n) / a.slices) * 2 * Math.PI; return [balance[0] + r * k * Math.cos(t), balance[1] + r * k * Math.sin(t)]; }); fill(a.colors[i % a.colors.length], [...ring(a.r), ...(a.inner ? ring(a.inner, true) : [balance])]); }
  }
  return out;
}
const n = (v) => Math.round(v * 100) / 100;
export const pathOf = (l, end = true) => `M${l.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}${end ? "Z" : ""}`;
export const cutPath = (shape) => [shape.outer, ...shape.holes].map((l) => pathOf(l)).join("");
// SVG text of the coloured face, clipped to the card. Only numbers and checked colours go in.
export function faceSvg(recipe, shape, art, id = "c") {
  const d = cutPath(shape), draw = art.map((a) => (a.loops ? `<path d="${a.loops.map((l) => pathOf(l)).join("")}" fill="${a.color}"/>` : `<path d="${pathOf(a.line, false)}" fill="none" stroke="${a.color}" stroke-width="${n(a.width)}" stroke-linecap="round" stroke-linejoin="round"/>`)).join("");
  return `<clipPath id="${id}"><path d="${d}" clip-rule="evenodd"/></clipPath><g clip-path="url(#${id})"><path d="${d}" fill="${recipe.color}" fill-rule="evenodd"/>${draw}</g>`;
}
