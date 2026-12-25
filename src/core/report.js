// Finds the balance point of a top and says whether it will spin.
import { plate, crossing, within, room, edge, neck, onCard } from "./geom.js";
import { STICKS, COINS, stick, solve, coinFix, collar, reach, rpm } from "./physics.js";
import { measure } from "./shape.js";
import { LIMITS } from "./recipe.js";

export const PAPER_WEIGHT = 160; // the two printed sheets of 80 g/m² that are glued on, front and back
const FAMILIES = [["us penny", "us nickel", "us quarter"], ["euro 1 cent", "euro 2 cent", "euro 5 cent"], ["uk 1p", "uk 2p"]];

function weigh(recipe, shape, flat) {
  const s = stick(recipe.stick, recipe.stick_length), weight = (recipe.layers * recipe.card + PAPER_WEIGHT) / 1000, height = recipe.height ?? null, need = collar(s), off = room(shape, flat.at) < need;
  const coin = off && recipe.coin ? coinFix({ shape, flat, weight, coin: COINS[recipe.coin], stick: s, height }) : null;
  const at = coin ? null : flat.at, first = solve({ flat, reach: reach(shape, at ?? flat.at), weight, coin, stick: s, height }), b = coin ? solve({ flat, reach: reach(shape, first.at), weight, coin, stick: s, height }) : first;
  return { ...b, stick: s, weight, coin, off: off && !coin, room: room(shape, b.at) };
}

export function judge(recipe) {
  const problems = [], notes = [], shape = measure(recipe), say = (q) => shape.from(q).map((v) => Math.round(v * 10) / 10).join(", "), base = { name: recipe.name, works: false, problems, notes, shape };
  const all = [shape.outer, ...shape.holes];
  if (all.reduce((n, l) => n + l.length, 0) > 6000) { problems.push("The outline has too many tiny pieces. Use fewer points."); return base; }
  if (shape.outer.length < 3 || !Number.isFinite(shape.scale) || !(Math.min(shape.wide, shape.high) >= 8)) { problems.push(`The shape is only ${Math.max(0, Math.round(Math.min(shape.wide, shape.high))) || 0} mm across at its narrowest. Give it a wider outline.`); return base; }
  const x = crossing(shape.outer); if (x) problems.push(`The outline crosses itself near (${say(x)}). List the points in order around the edge, once, without doubling back.`);
  shape.holes.forEach((h, i) => {
    const w = `Hole ${i + 1}`; if (h.length < 3) { problems.push(`${w} has no size.`); return; }
    if (crossing(h)) problems.push(`The edge of hole ${i + 1} crosses itself.`);
    if (crossing(shape.outer, h) || !within(shape.outer, h[0])) problems.push(`${w} is not completely inside the outline. Move it, make it smaller, or draw the gap as part of the outline.`);
    else for (let j = 0; j < i; j++) if (crossing(shape.holes[j], h) || within(shape.holes[j], h[0]) || within(h, shape.holes[j][0])) problems.push(`Hole ${i + 1} touches hole ${j + 1}. Make them one hole or move them apart.`);
  });
  if (problems.length) return base;
  const flat = plate(shape); if (!(flat.area > 80)) { problems.push("There is hardly any card in this shape. Make it wider."); return base; }
  const t = weigh(recipe, shape, flat), at = t.at, need = collar(t.stick);

  if (t.off) {
    const gone = !onCard(shape, at), near = edge(shape, at), where = `The balance point is at (${say(at)}), and there is ${gone ? `no card there: the nearest edge is ${Math.max(1, Math.round(near.far))} mm away` : `only ${near.far.toFixed(1)} mm of card around it, and the stick needs ${need.toFixed(1)} mm`}.`;
    const works = FAMILIES.map((f) => f.find((c) => coinFix({ shape, flat, weight: t.weight, coin: COINS[c], stick: t.stick, height: recipe.height ?? null }))).filter(Boolean);
    const thin = !gone && ["toothpick", "skewer"].find((k) => near.far >= collar(STICKS[k]));
    const ways = [];
    if (works.length) ways.push(`add "coin": "${works[0]}"${works.length > 1 ? ` (or ${works.slice(1).map((c) => `"${c}"`).join(" or ")})` : ""}, and twirlpoint works out where to tape it so that the balance point moves onto the card`);
    if (thin) ways.push(`use "stick": "${thin}", which needs less card around it`);
    ways.push(gone ? "change the outline so that there is card at the balance point, with about 10 mm to spare all around" : "make the shape wider there");
    problems.push(`${where}${recipe.coin ? ` A coin of the kind "${recipe.coin}" doesn't solve it here.` : ""} To fix it, ${ways.join("; or ")}.`);
  } else if (recipe.coin) notes.push(t.coin ? "coin" : "nocoin");

  const wide = recipe.layers > 1 ? 5 : 8, thinnest = neck(shape, wide);
  if (thinnest) problems.push(`There is a thin neck near (${say(thinnest.at)}), about ${thinnest.wide.toFixed(1)} mm wide on paper. It will flop or tear. Make it at least ${wide} mm wide, which is ${Math.round((wide / shape.scale) * 10) / 10} in the recipe's numbers.`);

  const w = { need: rpm(t.need), easy: rpm(t.easy), good: rpm(t.good) }, level = t.need <= t.easy ? "easy" : t.need <= t.good ? "twist" : "no";
  if (!t.off && level === "no") {
    const tries = [], test = (change, words) => { const r = { ...recipe, ...change }, s = measure(r), f = plate(s), q = weigh(r, s, f); if (!q.off && q.need <= q.good) tries.push(words); };
    for (const k of Object.keys(STICKS)) if (k !== recipe.stick) test({ stick: k, stick_length: undefined }, `"stick": "${k}"`);
    if (recipe.height) test({ height: undefined }, 'no "height", so that twirlpoint picks it');
    for (const size of [120, 140, LIMITS.size[1]]) if (size > recipe.size && !tries.some((t) => t.includes("size"))) test({ size }, `"size": ${size}`);
    problems.push(`${Number.isFinite(w.need) ? `It has to turn ${Math.round(w.need / 10) * 10} times a minute to stay up, and we guess that fingers reach about ${Math.round(w.good / 10) * 10}.` : "It would wobble and fall at every speed that fingers can reach, even if the hole is only 1 mm off."} ${tries.length ? `This would work: ${tries.join(", or ")}.` : "Make the shape rounder and wider."}`);
  }
  if (t.uneven > 5) notes.push("long");
  return { ...base, works: !problems.length, flat, at, area: flat.area, top: t, rpm: w, level, coin: t.coin && { ...t.coin, name: recipe.coin }, height: t.mm, balance: shape.from(at).map((v) => Math.round(v * 100) / 100) };
}
// The same answer without the long lists of points, for people, scripts and agents.
export const brief = (r) => (r.top ? { name: r.name, works: r.works, problems: r.problems, balance: r.balance, balance_mm: r.at.map((v) => Math.round(v * 10) / 10), size_mm: [r.shape.wide, r.shape.high].map(Math.round), card_height_mm: r.height, slowest_rpm: Number.isFinite(r.rpm.need) ? Math.round(r.rpm.need) : null, finger_rpm_estimate: [r.rpm.easy, r.rpm.good].map((v) => Math.round(v / 10) * 10), ...(r.coin && { coin: { name: r.coin.name, at: r.shape.from(r.coin.at).map((v) => Math.round(v * 10) / 10) } }) } : { name: r.name, works: r.works, problems: r.problems });
